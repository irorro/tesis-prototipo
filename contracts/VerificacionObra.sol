// SPDX-License-Identifier: MIT
pragma solidity ^0.8.34;

import {ControlAcceso} from "./ControlAcceso.sol";
import {NotarizacionObra} from "./NotarizacionObra.sol";

/// @title Capa por obra: verificación de modificaciones y liquidación frente a las reglas SLA
/// @notice El residente presenta cada modificación, el representante registra las autorizaciones
/// de los adicionales y el supervisor la valida; en ese momento se evalúan las reglas SLA.
/// @dev RNF03: ninguna función edita ni borra una modificación evaluada. RF08: una inconsistencia
/// queda registrada de forma permanente con su motivo. Montos en céntimos y plazos en días.
contract VerificacionObra {
    enum TipoModificacion {
        Adicional,
        Deductivo,
        Ampliacion,
        Liquidacion
    }

    enum EstadoModificacion {
        Presentada,
        Valida,
        Inconsistente
    }

    enum TipoAutorizacion {
        GestionAdministrativa,
        Titular,
        Contraloria
    }

    enum Inconsistencia {
        Ninguna,
        FaltaAutorizacionGestion,
        FaltaAutorizacionTitular,
        FaltaAutorizacionContraloria,
        ExcedeTopeLegal,
        DeductivoExcedeAdicional,
        PlazoNoSustentado,
        MontoLiquidacionDistinto
    }

    struct Modificacion {
        TipoModificacion tipo;
        EstadoModificacion estado;
        Inconsistencia inconsistencia;
        bytes32 hashDocumento;
        uint256 monto;
        uint256 dias;
        uint256 plazoDeclarado;
        uint256 idAdicional;
        uint256 porcentajeAcumuladoBps;
        address presentadoPor;
        uint256 fechaPresentacion;
        address validadoPor;
        uint256 fechaEvaluacion;
    }

    /// @notice Tramos de la Ley N.° 32069, art. 64, en puntos básicos sobre el monto original.
    uint256 public constant BASE_BPS = 10_000;
    uint256 public constant TRAMO_GESTION_BPS = 1_500;
    uint256 public constant TRAMO_TITULAR_BPS = 3_000;
    uint256 public constant TOPE_LEGAL_BPS = 5_000;

    ControlAcceso public immutable controlAcceso;
    NotarizacionObra public immutable notarizacion;
    uint256 public immutable idObra;

    /// @notice Cantidad de modificaciones presentadas. Los identificadores empiezan en 1.
    uint256 public totalModificaciones;

    /// @notice Modificaciones presentadas que aún no valida el supervisor.
    uint256 public modificacionesPendientes;

    uint256 public totalAdicionalesValidos;
    uint256 public totalDeductivosValidos;
    uint256 public totalDiasAprobados;

    /// @notice Hay una liquidación presentada a la espera del supervisor.
    bool public liquidacionPendiente;

    /// @notice La liquidación quedó registrada como válida: la obra no admite más modificaciones.
    bool public obraLiquidada;

    /// @notice Suma de los deductivos válidos vinculados a cada adicional.
    mapping(uint256 idAdicional => uint256) public deductivosDeAdicional;

    mapping(uint256 idModificacion => Modificacion) private modificaciones;
    mapping(uint256 idModificacion => mapping(TipoAutorizacion => bytes32))
        private autorizaciones;

    /// @notice RF04, RF06, RF09, RNF05: el residente presentó una modificación.
    event ModificacionPresentada(
        uint256 indexed idObra,
        uint256 indexed idModificacion,
        TipoModificacion tipo,
        bytes32 hashDocumento,
        uint256 monto,
        uint256 dias,
        address indexed autor,
        uint256 fecha
    );

    /// @notice RF04, RNF05: el representante registró la autorización de un adicional.
    event AutorizacionRegistrada(
        uint256 indexed idObra,
        uint256 indexed idModificacion,
        TipoAutorizacion tipo,
        bytes32 hashDocumento,
        address indexed autor,
        uint256 fecha
    );

    /// @notice SLA-02 a SLA-08: la modificación cumplió las reglas y quedó registrada como válida.
    event ModificacionValida(
        uint256 indexed idObra,
        uint256 indexed idModificacion,
        TipoModificacion tipo,
        address indexed autor,
        uint256 fecha
    );

    /// @notice RF08: la modificación no cumplió una regla y queda como inconsistencia.
    event InconsistenciaRegistrada(
        uint256 indexed idObra,
        uint256 indexed idModificacion,
        TipoModificacion tipo,
        Inconsistencia motivo,
        address indexed autor,
        uint256 fecha
    );

    error NoEsAdministrador(address cuenta);
    error NotarizacionInvalida(address notarizacion);
    error NoEsResidente(address cuenta);
    error NoEsSupervisor(address cuenta);
    error NoEsRepresentante(address cuenta);
    error ContratoNoVigente();
    error ObraYaLiquidada();
    error LiquidacionEnCurso();
    error ModificacionesPendientes(uint256 cantidad);
    error HashInvalido();
    error MontoInvalido();
    error DiasInvalidos();
    error AdicionalNoValido(uint256 idAdicional);
    error ModificacionInexistente(uint256 idModificacion);
    error ModificacionYaEvaluada(uint256 idModificacion);
    error HashNoCoincide(bytes32 hashEnviado);
    error AutorizacionNoAplicable(uint256 idModificacion);
    error AutorizacionYaRegistrada(
        uint256 idModificacion,
        TipoAutorizacion tipo
    );

    modifier soloRol(ControlAcceso.Rol rol) {
        if (!controlAcceso.tieneRol(idObra, msg.sender, rol)) {
            if (rol == ControlAcceso.Rol.Residente) {
                revert NoEsResidente(msg.sender);
            }
            if (rol == ControlAcceso.Rol.Supervisor) {
                revert NoEsSupervisor(msg.sender);
            }
            revert NoEsRepresentante(msg.sender);
        }
        _;
    }

    /// @dev Solo el administrador despliega la verificación, unida a la notarización de su obra.
    constructor(
        ControlAcceso direccionControlAcceso,
        NotarizacionObra direccionNotarizacion
    ) {
        if (msg.sender != direccionControlAcceso.administrador()) {
            revert NoEsAdministrador(msg.sender);
        }
        if (
            address(direccionNotarizacion.controlAcceso()) !=
            address(direccionControlAcceso)
        ) {
            revert NotarizacionInvalida(address(direccionNotarizacion));
        }

        controlAcceso = direccionControlAcceso;
        notarizacion = direccionNotarizacion;
        idObra = direccionNotarizacion.idObra();
    }

    /// @notice RF04: el residente presenta un adicional con su documento de sustento.
    function presentarAdicional(
        bytes32 hashDocumento,
        uint256 monto
    ) external returns (uint256 idModificacion) {
        if (monto == 0) {
            revert MontoInvalido();
        }
        idModificacion = _presentar(
            TipoModificacion.Adicional,
            hashDocumento,
            monto,
            0,
            0,
            0
        );
    }

    /// @notice El residente presenta un deductivo vinculado a un adicional válido.
    function presentarDeductivo(
        bytes32 hashDocumento,
        uint256 monto,
        uint256 idAdicional
    ) external returns (uint256 idModificacion) {
        if (monto == 0) {
            revert MontoInvalido();
        }
        Modificacion storage adicional = modificaciones[idAdicional];
        if (
            idAdicional == 0 ||
            idAdicional > totalModificaciones ||
            adicional.tipo != TipoModificacion.Adicional ||
            adicional.estado != EstadoModificacion.Valida
        ) {
            revert AdicionalNoValido(idAdicional);
        }
        idModificacion = _presentar(
            TipoModificacion.Deductivo,
            hashDocumento,
            monto,
            0,
            0,
            idAdicional
        );
    }

    /// @notice RF06: el residente presenta una ampliación con los días y el nuevo plazo total.
    function presentarAmpliacion(
        bytes32 hashDocumento,
        uint256 dias,
        uint256 plazoTotalDeclarado
    ) external returns (uint256 idModificacion) {
        if (dias == 0) {
            revert DiasInvalidos();
        }
        idModificacion = _presentar(
            TipoModificacion.Ampliacion,
            hashDocumento,
            0,
            dias,
            plazoTotalDeclarado,
            0
        );
    }

    /// @notice RF09: el residente presenta la liquidación final con su monto.
    /// @dev Exige que no queden modificaciones pendientes, para contrastarla con un monto estable.
    function presentarLiquidacion(
        bytes32 hashDocumento,
        uint256 monto
    ) external returns (uint256 idModificacion) {
        if (monto == 0) {
            revert MontoInvalido();
        }
        if (modificacionesPendientes != 0) {
            revert ModificacionesPendientes(modificacionesPendientes);
        }
        idModificacion = _presentar(
            TipoModificacion.Liquidacion,
            hashDocumento,
            monto,
            0,
            0,
            0
        );
        liquidacionPendiente = true;
    }

    /// @notice RF04: el representante registra una autorización de un adicional aún no validado.
    function registrarAutorizacion(
        uint256 idModificacion,
        TipoAutorizacion tipo,
        bytes32 hashDocumento
    ) external soloRol(ControlAcceso.Rol.Representante) {
        Modificacion storage modificacion = _exigirModificacion(
            idModificacion
        );
        if (modificacion.tipo != TipoModificacion.Adicional) {
            revert AutorizacionNoAplicable(idModificacion);
        }
        if (modificacion.estado != EstadoModificacion.Presentada) {
            revert ModificacionYaEvaluada(idModificacion);
        }
        if (hashDocumento == bytes32(0)) {
            revert HashInvalido();
        }
        if (autorizaciones[idModificacion][tipo] != bytes32(0)) {
            revert AutorizacionYaRegistrada(idModificacion, tipo);
        }

        autorizaciones[idModificacion][tipo] = hashDocumento;

        emit AutorizacionRegistrada(
            idObra,
            idModificacion,
            tipo,
            hashDocumento,
            msg.sender,
            block.timestamp
        );
    }

    /// @notice RF07, SLA-02: el supervisor valida la modificación y se evalúan sus reglas SLA.
    /// @param hashDocumento Hash del documento que el supervisor revisó; debe ser el presentado.
    function validarModificacion(
        uint256 idModificacion,
        bytes32 hashDocumento
    ) external soloRol(ControlAcceso.Rol.Supervisor) {
        Modificacion storage modificacion = _exigirModificacion(
            idModificacion
        );
        if (modificacion.estado != EstadoModificacion.Presentada) {
            revert ModificacionYaEvaluada(idModificacion);
        }
        if (hashDocumento != modificacion.hashDocumento) {
            revert HashNoCoincide(hashDocumento);
        }

        modificacion.validadoPor = msg.sender;
        modificacion.fechaEvaluacion = block.timestamp;
        modificacionesPendientes -= 1;

        Inconsistencia motivo;
        if (modificacion.tipo == TipoModificacion.Adicional) {
            motivo = _evaluarAdicional(idModificacion, modificacion);
        } else if (modificacion.tipo == TipoModificacion.Deductivo) {
            motivo = _evaluarDeductivo(modificacion);
        } else if (modificacion.tipo == TipoModificacion.Ampliacion) {
            motivo = _evaluarAmpliacion(modificacion);
        } else {
            motivo = _evaluarLiquidacion(modificacion);
        }

        if (motivo == Inconsistencia.Ninguna) {
            modificacion.estado = EstadoModificacion.Valida;
            emit ModificacionValida(
                idObra,
                idModificacion,
                modificacion.tipo,
                msg.sender,
                block.timestamp
            );
        } else {
            modificacion.estado = EstadoModificacion.Inconsistente;
            modificacion.inconsistencia = motivo;
            emit InconsistenciaRegistrada(
                idObra,
                idModificacion,
                modificacion.tipo,
                motivo,
                msg.sender,
                block.timestamp
            );
        }
    }

    /// @notice SLA-08: monto vigente = original + adicionales válidos − deductivos válidos.
    function montoVigente() public view returns (uint256) {
        return
            notarizacion.obtenerContrato().montoOriginal +
            totalAdicionalesValidos -
            totalDeductivosValidos;
    }

    /// @notice SLA-07: plazo vigente = plazo original + ampliaciones aprobadas.
    function plazoVigente() public view returns (uint256) {
        return notarizacion.obtenerContrato().plazoOriginal + totalDiasAprobados;
    }

    /// @notice RF10: indica si un documento coincide con el de una modificación ya evaluada.
    function verificarDocumento(
        uint256 idModificacion,
        bytes32 hashDocumento
    ) external view returns (bool) {
        if (idModificacion == 0 || idModificacion > totalModificaciones) {
            return false;
        }
        Modificacion storage modificacion = modificaciones[idModificacion];
        return
            modificacion.estado != EstadoModificacion.Presentada &&
            modificacion.hashDocumento == hashDocumento;
    }

    /// @notice RF11: devuelve una modificación con su estado y, si la hay, su inconsistencia.
    function obtenerModificacion(
        uint256 idModificacion
    ) external view returns (Modificacion memory) {
        return _exigirModificacion(idModificacion);
    }

    /// @notice Devuelve el hash de una autorización de un adicional, o cero si no se registró.
    function hashAutorizacion(
        uint256 idModificacion,
        TipoAutorizacion tipo
    ) external view returns (bytes32) {
        return autorizaciones[idModificacion][tipo];
    }

    function _presentar(
        TipoModificacion tipo,
        bytes32 hashDocumento,
        uint256 monto,
        uint256 dias,
        uint256 plazoDeclarado,
        uint256 idAdicional
    ) private returns (uint256 idModificacion) {
        if (
            !controlAcceso.tieneRol(
                idObra,
                msg.sender,
                ControlAcceso.Rol.Residente
            )
        ) {
            revert NoEsResidente(msg.sender);
        }
        if (
            notarizacion.estado() != NotarizacionObra.EstadoContrato.Vigente
        ) {
            revert ContratoNoVigente();
        }
        if (obraLiquidada) {
            revert ObraYaLiquidada();
        }
        if (liquidacionPendiente) {
            revert LiquidacionEnCurso();
        }
        if (hashDocumento == bytes32(0)) {
            revert HashInvalido();
        }

        idModificacion = ++totalModificaciones;
        modificacionesPendientes += 1;

        Modificacion storage modificacion = modificaciones[idModificacion];
        modificacion.tipo = tipo;
        modificacion.hashDocumento = hashDocumento;
        modificacion.monto = monto;
        modificacion.dias = dias;
        modificacion.plazoDeclarado = plazoDeclarado;
        modificacion.idAdicional = idAdicional;
        modificacion.presentadoPor = msg.sender;
        modificacion.fechaPresentacion = block.timestamp;

        emit ModificacionPresentada(
            idObra,
            idModificacion,
            tipo,
            hashDocumento,
            monto,
            dias,
            msg.sender,
            block.timestamp
        );
    }

    /// @dev SLA-03 a SLA-06: tramo del monto acumulado neto, contando este adicional.
    function _evaluarAdicional(
        uint256 idModificacion,
        Modificacion storage modificacion
    ) private returns (Inconsistencia) {
        uint256 montoOriginal = notarizacion.obtenerContrato().montoOriginal;
        uint256 acumulado = totalAdicionalesValidos +
            modificacion.monto -
            totalDeductivosValidos;
        uint256 acumuladoBps = acumulado * BASE_BPS;
        modificacion.porcentajeAcumuladoBps = acumuladoBps / montoOriginal;

        Inconsistencia motivo;
        if (acumuladoBps > montoOriginal * TOPE_LEGAL_BPS) {
            motivo = Inconsistencia.ExcedeTopeLegal;
        } else if (acumuladoBps > montoOriginal * TRAMO_TITULAR_BPS) {
            if (!_tieneAutorizacion(idModificacion, TipoAutorizacion.Titular)) {
                motivo = Inconsistencia.FaltaAutorizacionTitular;
            } else if (
                !_tieneAutorizacion(idModificacion, TipoAutorizacion.Contraloria)
            ) {
                motivo = Inconsistencia.FaltaAutorizacionContraloria;
            }
        } else if (acumuladoBps > montoOriginal * TRAMO_GESTION_BPS) {
            if (!_tieneAutorizacion(idModificacion, TipoAutorizacion.Titular)) {
                motivo = Inconsistencia.FaltaAutorizacionTitular;
            }
        } else if (
            !_tieneAutorizacion(
                idModificacion,
                TipoAutorizacion.GestionAdministrativa
            )
        ) {
            motivo = Inconsistencia.FaltaAutorizacionGestion;
        }

        if (motivo == Inconsistencia.Ninguna) {
            totalAdicionalesValidos += modificacion.monto;
        }
        return motivo;
    }

    /// @dev Los deductivos vinculados a un adicional no pueden superar su monto.
    function _evaluarDeductivo(
        Modificacion storage modificacion
    ) private returns (Inconsistencia) {
        uint256 idAdicional = modificacion.idAdicional;
        uint256 nuevoTotal = deductivosDeAdicional[idAdicional] +
            modificacion.monto;
        if (nuevoTotal > modificaciones[idAdicional].monto) {
            return Inconsistencia.DeductivoExcedeAdicional;
        }

        deductivosDeAdicional[idAdicional] = nuevoTotal;
        totalDeductivosValidos += modificacion.monto;
        return Inconsistencia.Ninguna;
    }

    /// @dev SLA-07: el plazo total declarado debe ser el vigente más los días de esta ampliación.
    function _evaluarAmpliacion(
        Modificacion storage modificacion
    ) private returns (Inconsistencia) {
        if (modificacion.plazoDeclarado != plazoVigente() + modificacion.dias) {
            return Inconsistencia.PlazoNoSustentado;
        }

        totalDiasAprobados += modificacion.dias;
        return Inconsistencia.Ninguna;
    }

    /// @dev SLA-08: si el monto no coincide, se registra la inconsistencia y puede presentarse otra.
    function _evaluarLiquidacion(
        Modificacion storage modificacion
    ) private returns (Inconsistencia) {
        liquidacionPendiente = false;
        if (modificacion.monto != montoVigente()) {
            return Inconsistencia.MontoLiquidacionDistinto;
        }

        obraLiquidada = true;
        return Inconsistencia.Ninguna;
    }

    function _tieneAutorizacion(
        uint256 idModificacion,
        TipoAutorizacion tipo
    ) private view returns (bool) {
        return autorizaciones[idModificacion][tipo] != bytes32(0);
    }

    function _exigirModificacion(
        uint256 idModificacion
    ) private view returns (Modificacion storage) {
        if (idModificacion == 0 || idModificacion > totalModificaciones) {
            revert ModificacionInexistente(idModificacion);
        }
        return modificaciones[idModificacion];
    }
}
