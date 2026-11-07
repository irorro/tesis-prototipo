// SPDX-License-Identifier: MIT
pragma solidity ^0.8.34;

/// @notice Datos que todo contrato por obra expone para vincularse con la capa de supervisión.
interface IContratoPorObra {
    function controlAcceso() external view returns (address);

    function idObra() external view returns (uint256);
}

/// @notice Dato adicional que expone el contrato de verificación de una obra.
interface IVerificacionPorObra {
    function notarizacion() external view returns (address);
}

/// @title Capa de supervisión: registro de obras y roles por obra
/// @notice Los contratos por obra consultan aquí si una cuenta tiene el rol requerido.
/// @dev RNF03: ninguna función edita ni borra un registro ya hecho. RNF04: las obras se
/// identifican por un código público y las cuentas por su dirección, sin datos personales.
contract ControlAcceso {
    enum Rol {
        Ninguno,
        Representante,
        Residente,
        Supervisor
    }

    struct Obra {
        string codigo;
        address representante;
        address residente;
        address supervisor;
        uint256 fechaRegistro;
    }

    /// @notice Cuenta que desplegó el contrato: la única que registra obras y órganos de control.
    address public immutable administrador;

    /// @notice Cantidad de obras registradas. Los identificadores empiezan en 1.
    uint256 public totalObras;

    mapping(uint256 idObra => Obra) private obras;
    mapping(uint256 idObra => mapping(address cuenta => Rol)) private roles;
    mapping(bytes32 hashCodigo => bool) private codigosRegistrados;
    mapping(address cuenta => bool) private organosControl;
    mapping(uint256 idObra => address) private notarizaciones;
    mapping(uint256 idObra => address) private verificaciones;

    /// @notice RF01, RNF05: se registró una obra con las cuentas de sus actores.
    event ObraRegistrada(
        uint256 indexed idObra,
        string codigo,
        address representante,
        address residente,
        address supervisor,
        address indexed autor,
        uint256 fecha
    );

    /// @notice RNF05: se registró una cuenta del órgano de control.
    event OrganoControlRegistrado(
        address indexed cuenta,
        address indexed autor,
        uint256 fecha
    );

    /// @notice RNF05: se vinculó a una obra su contrato de notarización.
    event NotarizacionVinculada(
        uint256 indexed idObra,
        address notarizacion,
        address indexed autor,
        uint256 fecha
    );

    /// @notice RNF05: se vinculó a una obra su contrato de verificación.
    event VerificacionVinculada(
        uint256 indexed idObra,
        address verificacion,
        address indexed autor,
        uint256 fecha
    );

    error NoEsAdministrador(address cuenta);
    error CodigoObraVacio();
    error ObraYaRegistrada(string codigo);
    error ObraInexistente(uint256 idObra);
    error CuentaInvalida(address cuenta);
    error CuentasRepetidas();
    error OrganoControlYaRegistrado(address cuenta);
    error NotarizacionYaVinculada(uint256 idObra);
    error ContratoPorObraInvalido(address contrato);
    error VerificacionYaVinculada(uint256 idObra);
    error NotarizacionNoVinculada(uint256 idObra);

    modifier soloAdministrador() {
        if (msg.sender != administrador) {
            revert NoEsAdministrador(msg.sender);
        }
        _;
    }

    constructor() {
        administrador = msg.sender;
    }

    /// @notice RF01: registra una obra y asigna, en la misma operación, las cuentas de sus actores.
    /// @dev Cada actor debe ser una cuenta distinta para que las tres firmas de SLA-01 sean
    /// de personas diferentes, y el administrador no puede actuar en una obra.
    /// @param codigo Código público de la obra.
    /// @return idObra Identificador asignado a la obra.
    function registrarObra(
        string calldata codigo,
        address representante,
        address residente,
        address supervisor
    ) external soloAdministrador returns (uint256 idObra) {
        if (bytes(codigo).length == 0) {
            revert CodigoObraVacio();
        }

        bytes32 hashCodigo = keccak256(bytes(codigo));
        if (codigosRegistrados[hashCodigo]) {
            revert ObraYaRegistrada(codigo);
        }

        _validarActor(representante);
        _validarActor(residente);
        _validarActor(supervisor);
        if (
            representante == residente ||
            representante == supervisor ||
            residente == supervisor
        ) {
            revert CuentasRepetidas();
        }

        codigosRegistrados[hashCodigo] = true;
        idObra = ++totalObras;
        obras[idObra] = Obra({
            codigo: codigo,
            representante: representante,
            residente: residente,
            supervisor: supervisor,
            fechaRegistro: block.timestamp
        });
        roles[idObra][representante] = Rol.Representante;
        roles[idObra][residente] = Rol.Residente;
        roles[idObra][supervisor] = Rol.Supervisor;

        emit ObraRegistrada(
            idObra,
            codigo,
            representante,
            residente,
            supervisor,
            msg.sender,
            block.timestamp
        );
    }

    /// @notice Registra una cuenta del órgano de control, que consulta cualquier obra.
    function registrarOrganoControl(address cuenta) external soloAdministrador {
        _validarActor(cuenta);
        if (organosControl[cuenta]) {
            revert OrganoControlYaRegistrado(cuenta);
        }

        organosControl[cuenta] = true;

        emit OrganoControlRegistrado(cuenta, msg.sender, block.timestamp);
    }

    /// @notice Vincula a una obra su contrato de notarización. El vínculo no puede cambiarse (RNF03).
    /// @dev Exige que el contrato declare esta capa de supervisión y esta obra.
    function vincularNotarizacion(
        uint256 idObra,
        address notarizacion
    ) external soloAdministrador {
        _exigirObra(idObra);
        if (notarizaciones[idObra] != address(0)) {
            revert NotarizacionYaVinculada(idObra);
        }
        _validarContratoPorObra(idObra, notarizacion);

        notarizaciones[idObra] = notarizacion;

        emit NotarizacionVinculada(
            idObra,
            notarizacion,
            msg.sender,
            block.timestamp
        );
    }

    /// @notice Vincula a una obra su contrato de verificación. El vínculo no puede cambiarse (RNF03).
    /// @dev Exige que la obra ya tenga su notarización y que la verificación apunte a ella.
    function vincularVerificacion(
        uint256 idObra,
        address verificacion
    ) external soloAdministrador {
        _exigirObra(idObra);
        if (verificaciones[idObra] != address(0)) {
            revert VerificacionYaVinculada(idObra);
        }
        address notarizacion = notarizaciones[idObra];
        if (notarizacion == address(0)) {
            revert NotarizacionNoVinculada(idObra);
        }
        _validarContratoPorObra(idObra, verificacion);
        if (IVerificacionPorObra(verificacion).notarizacion() != notarizacion) {
            revert ContratoPorObraInvalido(verificacion);
        }

        verificaciones[idObra] = verificacion;

        emit VerificacionVinculada(
            idObra,
            verificacion,
            msg.sender,
            block.timestamp
        );
    }

    /// @notice Indica si una cuenta tiene un rol en una obra. Es la consulta de los contratos por obra.
    /// @dev Devuelve false si la obra no existe o si se consulta Rol.Ninguno.
    function tieneRol(
        uint256 idObra,
        address cuenta,
        Rol rol
    ) external view returns (bool) {
        return rol != Rol.Ninguno && roles[idObra][cuenta] == rol;
    }

    /// @notice Devuelve el rol de una cuenta en una obra, o Rol.Ninguno si no tiene.
    function rolEnObra(
        uint256 idObra,
        address cuenta
    ) external view returns (Rol) {
        return roles[idObra][cuenta];
    }

    /// @notice Indica si una cuenta pertenece al órgano de control.
    function esOrganoControl(address cuenta) external view returns (bool) {
        return organosControl[cuenta];
    }

    /// @notice Devuelve los datos de una obra registrada.
    function obtenerObra(uint256 idObra) external view returns (Obra memory) {
        _exigirObra(idObra);
        return obras[idObra];
    }

    /// @notice Devuelve el contrato de notarización de una obra, o la dirección cero si no tiene.
    function notarizacionDeObra(
        uint256 idObra
    ) external view returns (address) {
        return notarizaciones[idObra];
    }

    /// @notice Devuelve el contrato de verificación de una obra, o la dirección cero si no tiene.
    function verificacionDeObra(
        uint256 idObra
    ) external view returns (address) {
        return verificaciones[idObra];
    }

    function _validarContratoPorObra(
        uint256 idObra,
        address contrato
    ) private view {
        if (
            contrato.code.length == 0 ||
            IContratoPorObra(contrato).controlAcceso() != address(this) ||
            IContratoPorObra(contrato).idObra() != idObra
        ) {
            revert ContratoPorObraInvalido(contrato);
        }
    }

    function _exigirObra(uint256 idObra) private view {
        if (idObra == 0 || idObra > totalObras) {
            revert ObraInexistente(idObra);
        }
    }

    function _validarActor(address cuenta) private view {
        if (cuenta == address(0) || cuenta == administrador) {
            revert CuentaInvalida(cuenta);
        }
    }
}
