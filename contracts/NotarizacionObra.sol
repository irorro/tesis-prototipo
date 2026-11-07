// SPDX-License-Identifier: MIT
pragma solidity ^0.8.34;

import {ControlAcceso} from "./ControlAcceso.sol";

/// @title Capa por obra: notarización del contrato de una obra con multi-firma
/// @notice El residente registra el contrato y este queda vigente con las tres firmas (SLA-01).
/// @dev RNF03: ninguna función edita ni borra un registro firmado; solo puede anularse uno pendiente
/// que aún no tenga firmas, porque todavía no es válido. RNF04: el documento queda fuera de
/// la cadena y aquí solo se guarda su hash SHA-256, calculado antes de enviar la transacción.
contract NotarizacionObra {
    enum EstadoContrato {
        SinRegistrar,
        Pendiente,
        Vigente
    }

    struct ContratoObra {
        bytes32 hashDocumento;
        uint256 montoOriginal;
        uint256 plazoOriginal;
        address registradoPor;
        uint256 fechaRegistro;
        uint256 fechaVigencia;
    }

    uint8 public constant FIRMAS_REQUERIDAS = 3;

    /// @notice Capa de supervisión a la que se consultan los roles.
    ControlAcceso public immutable controlAcceso;

    /// @notice Obra a la que pertenece este contrato.
    uint256 public immutable idObra;

    /// @notice SLA-01: un contrato pendiente aún no admite modificaciones.
    EstadoContrato public estado;

    /// @notice Cantidad de firmas reunidas.
    uint8 public totalFirmas;

    /// @notice Fecha en que cada cuenta firmó el contrato, o cero si no ha firmado.
    mapping(address cuenta => uint256) public fechaFirma;

    ContratoObra private contrato;

    /// @notice RF02, RNF05: se registró el contrato y queda pendiente de firmas.
    event ContratoRegistrado(
        uint256 indexed idObra,
        bytes32 hashDocumento,
        uint256 montoOriginal,
        uint256 plazoOriginal,
        address indexed autor,
        uint256 fecha
    );

    /// @notice RF03, RNF02, RNF05: una cuenta firmó el contrato con su rol en la obra.
    event ContratoFirmado(
        uint256 indexed idObra,
        bytes32 hashDocumento,
        ControlAcceso.Rol rol,
        address indexed autor,
        uint256 fecha
    );

    /// @notice SLA-01, RNF05: el contrato reunió las tres firmas y quedó vigente.
    event ContratoVigente(
        uint256 indexed idObra,
        bytes32 hashDocumento,
        address indexed autor,
        uint256 fecha
    );

    /// @notice RNF05: el residente anuló un registro pendiente que aún no tenía firmas.
    event ContratoAnulado(
        uint256 indexed idObra,
        bytes32 hashDocumento,
        address indexed autor,
        uint256 fecha
    );

    error NoEsAdministrador(address cuenta);
    error NoEsResidente(address cuenta);
    error NoEsFirmante(address cuenta);
    error HashInvalido();
    error MontoInvalido();
    error PlazoInvalido();
    error ContratoYaRegistrado();
    error ContratoNoRegistrado();
    error HashNoCoincide(bytes32 hashEnviado);
    error FirmaYaRegistrada(address cuenta);
    error ContratoConFirmas(uint8 firmas);

    /// @dev Solo el administrador despliega el contrato de una obra existente (apartado 3.2.5).
    constructor(ControlAcceso direccionControlAcceso, uint256 obra) {
        if (msg.sender != direccionControlAcceso.administrador()) {
            revert NoEsAdministrador(msg.sender);
        }
        direccionControlAcceso.obtenerObra(obra);

        controlAcceso = direccionControlAcceso;
        idObra = obra;
    }

    /// @notice RF02: el residente registra el hash, el monto en céntimos y el plazo en días.
    /// @dev Registrar no equivale a firmar: el residente también firma con firmarContrato.
    function registrarContrato(
        bytes32 hashDocumento,
        uint256 montoOriginal,
        uint256 plazoOriginal
    ) external {
        if (
            !controlAcceso.tieneRol(
                idObra,
                msg.sender,
                ControlAcceso.Rol.Residente
            )
        ) {
            revert NoEsResidente(msg.sender);
        }
        if (estado != EstadoContrato.SinRegistrar) {
            revert ContratoYaRegistrado();
        }
        if (hashDocumento == bytes32(0)) {
            revert HashInvalido();
        }
        if (montoOriginal == 0) {
            revert MontoInvalido();
        }
        if (plazoOriginal == 0) {
            revert PlazoInvalido();
        }

        estado = EstadoContrato.Pendiente;
        contrato = ContratoObra({
            hashDocumento: hashDocumento,
            montoOriginal: montoOriginal,
            plazoOriginal: plazoOriginal,
            registradoPor: msg.sender,
            fechaRegistro: block.timestamp,
            fechaVigencia: 0
        });

        emit ContratoRegistrado(
            idObra,
            hashDocumento,
            montoOriginal,
            plazoOriginal,
            msg.sender,
            block.timestamp
        );
    }

    /// @notice El residente anula un registro con errores antes de que nadie lo firme.
    /// @dev Después puede registrar el contrato correcto. La anulación queda en un evento.
    function anularRegistroPendiente() external {
        if (
            !controlAcceso.tieneRol(
                idObra,
                msg.sender,
                ControlAcceso.Rol.Residente
            )
        ) {
            revert NoEsResidente(msg.sender);
        }
        if (estado == EstadoContrato.SinRegistrar) {
            revert ContratoNoRegistrado();
        }
        if (totalFirmas != 0) {
            revert ContratoConFirmas(totalFirmas);
        }

        bytes32 hashAnulado = contrato.hashDocumento;
        delete contrato;
        estado = EstadoContrato.SinRegistrar;

        emit ContratoAnulado(idObra, hashAnulado, msg.sender, block.timestamp);
    }

    /// @notice RF03: el residente, el supervisor o el representante firman el contrato.
    /// @param hashDocumento Hash del documento que la cuenta revisó; debe ser el registrado.
    function firmarContrato(bytes32 hashDocumento) external {
        if (estado == EstadoContrato.SinRegistrar) {
            revert ContratoNoRegistrado();
        }

        ControlAcceso.Rol rol = controlAcceso.rolEnObra(idObra, msg.sender);
        if (rol == ControlAcceso.Rol.Ninguno) {
            revert NoEsFirmante(msg.sender);
        }
        if (hashDocumento != contrato.hashDocumento) {
            revert HashNoCoincide(hashDocumento);
        }
        if (fechaFirma[msg.sender] != 0) {
            revert FirmaYaRegistrada(msg.sender);
        }

        fechaFirma[msg.sender] = block.timestamp;
        totalFirmas += 1;

        emit ContratoFirmado(
            idObra,
            hashDocumento,
            rol,
            msg.sender,
            block.timestamp
        );

        if (totalFirmas == FIRMAS_REQUERIDAS) {
            estado = EstadoContrato.Vigente;
            contrato.fechaVigencia = block.timestamp;

            emit ContratoVigente(
                idObra,
                hashDocumento,
                msg.sender,
                block.timestamp
            );
        }
    }

    /// @notice RF10: indica si un documento coincide con la versión notarizada.
    /// @dev Devuelve false mientras el contrato no esté vigente, porque aún no está notarizado.
    function verificarDocumento(
        bytes32 hashDocumento
    ) external view returns (bool) {
        return
            estado == EstadoContrato.Vigente &&
            hashDocumento == contrato.hashDocumento;
    }

    /// @notice Indica si una cuenta ya firmó el contrato.
    function haFirmado(address cuenta) external view returns (bool) {
        return fechaFirma[cuenta] != 0;
    }

    /// @notice Devuelve los datos del contrato registrado.
    function obtenerContrato() external view returns (ContratoObra memory) {
        if (estado == EstadoContrato.SinRegistrar) {
            revert ContratoNoRegistrado();
        }
        return contrato;
    }
}
