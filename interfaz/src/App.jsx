import { useCallback, useEffect, useState } from "react";
import { listarActores, listarObras, obtenerObra } from "./api.js";
import { ROL, contrato, despliegue, proveedor } from "./cadena.js";
import { PanelAdministrador } from "./componentes/PanelAdministrador.jsx";
import { PanelObra } from "./componentes/PanelObra.jsx";
import { PanelOrgano } from "./componentes/PanelOrgano.jsx";

const CLAVE_CUENTA = "tesis-prototipo:cuenta";

function leerCuentaGuardada() {
  try {
    return localStorage.getItem(CLAVE_CUENTA) ?? "";
  } catch {
    return "";
  }
}

export default function App() {
  const [cuentas, setCuentas] = useState([]);
  const [actores, setActores] = useState([]);
  const [obras, setObras] = useState([]);
  const [cuenta, setCuenta] = useState(leerCuentaGuardada);
  const [vista, setVista] = useState(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try {
      const [listaCuentas, listaActores, listaObras] = await Promise.all([
        proveedor.send("eth_accounts", []),
        listarActores(),
        listarObras(),
      ]);
      setCuentas(listaCuentas.map((item) => item.toLowerCase()));
      setActores(listaActores);
      setObras(listaObras);
      setError("");
    } catch (motivo) {
      setError(
        `No se pudo conectar con el nodo o el repositorio. ¿Están corriendo y se ejecutó el despliegue? (${motivo.message})`,
      );
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // El rol de la cuenta se consulta en la cadena: la interfaz no decide los permisos.
  useEffect(() => {
    if (!cuenta || cuentas.length === 0) {
      setVista(null);
      return;
    }
    try {
      localStorage.setItem(CLAVE_CUENTA, cuenta);
    } catch {
      // La preferencia es opcional.
    }
    (async () => {
      const controlAcceso = await contrato("ControlAcceso", despliegue.controlAcceso);
      if (cuenta === despliegue.administrador.toLowerCase()) {
        return setVista({ tipo: "administrador" });
      }
      if (await controlAcceso.esOrganoControl(cuenta)) {
        return setVista({ tipo: "organo" });
      }
      const conRol = [];
      for (const obra of obras) {
        const rol = Number(await controlAcceso.rolEnObra(obra.idObra, cuenta));
        if (rol !== 0) {
          conRol.push({ obra: await obtenerObra(obra.codigo), rol: ROL[rol] });
        }
      }
      setVista({ tipo: "actor", obras: conRol });
    })();
  }, [cuenta, cuentas, obras]);

  const etiquetaCuenta = (item, indice) => {
    const conocidos = actores.filter((actor) => actor.cuenta === item);
    if (item === despliegue.administrador.toLowerCase()) {
      return `Cuenta ${indice} · Administrador`;
    }
    if (conocidos.length === 0) {
      return `Cuenta ${indice} · sin rol asignado`;
    }
    return `Cuenta ${indice} · ${conocidos.map((actor) => `${actor.nombre} (${actor.rol})`).join(", ")}`;
  };

  return (
    <div className="pagina">
      <header className="cabecera">
        <div>
          <h1>Fiscalización de obras con blockchain</h1>
          <p className="detalle">
            Prototipo de tesis · red local {despliegue.chainId} · sin criptomoneda real
          </p>
        </div>
        <label className="campo">
          <span>Operar como</span>
          <select value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
            <option value="">Elegir una cuenta de prueba</option>
            {cuentas.map((item, indice) => (
              <option key={item} value={item}>
                {etiquetaCuenta(item, indice)}
              </option>
            ))}
          </select>
        </label>
      </header>
      <p className="aviso">
        Prototipo: la cuenta se elige aquí y el nodo local firma con ella. No hay autenticación de personas.
      </p>
      {error && <p className="mensaje mensaje-error">{error}</p>}
      <main>
        {!cuenta && <p>Elija una cuenta para operar con su rol.</p>}
        {vista?.tipo === "administrador" && (
          <PanelAdministrador cuenta={cuenta} cuentas={cuentas} obras={obras} alCambiar={cargar} />
        )}
        {vista?.tipo === "organo" && <PanelOrgano obras={obras} />}
        {vista?.tipo === "actor" &&
          (vista.obras.length === 0 ? (
            <p>Esta cuenta no tiene rol en ninguna obra: el control de acceso no le permite operar.</p>
          ) : (
            vista.obras.map(({ obra, rol }) => (
              <PanelObra key={`${obra.codigo}-${cuenta}`} obra={obra} cuenta={cuenta} rol={rol} />
            ))
          ))}
      </main>
    </div>
  );
}
