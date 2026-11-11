import { useCallback, useEffect, useState } from "react";
import { listarActores, listarObras, obtenerObra } from "./api.js";
import { ROL, contrato, despliegue, proveedor } from "./cadena.js";
import { MonitorRed } from "./componentes/MonitorRed.jsx";
import { PanelAdministrador } from "./componentes/PanelAdministrador.jsx";
import { PanelObra } from "./componentes/PanelObra.jsx";
import { PanelOrgano } from "./componentes/PanelOrgano.jsx";
import { SelectorPerfil } from "./componentes/SelectorPerfil.jsx";
import { PERFILES } from "./textos.js";

const CLAVE_CUENTA = "tesis-prototipo:cuenta";

function leerCuentaGuardada() {
  try {
    return localStorage.getItem(CLAVE_CUENTA) ?? "";
  } catch {
    return "";
  }
}

function guardarCuenta(cuenta) {
  try {
    localStorage.setItem(CLAVE_CUENTA, cuenta);
  } catch {
    // Recordar el perfil es opcional.
  }
}

export default function App() {
  const [cuentas, setCuentas] = useState([]);
  const [actores, setActores] = useState([]);
  const [obras, setObras] = useState([]);
  const [cuenta, setCuenta] = useState(leerCuentaGuardada);
  const [vista, setVista] = useState(null);
  const [pagina, setPagina] = useState("trabajo");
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
    } catch {
      setError(
        "No se pudo conectar con el sistema. Verifique que el nodo y el repositorio de documentos estén en funcionamiento.",
      );
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // El papel de la persona se consulta en el registro compartido: la interfaz no decide los permisos.
  useEffect(() => {
    if (!cuenta || cuentas.length === 0) {
      setVista(null);
      return;
    }
    guardarCuenta(cuenta);
    (async () => {
      const controlAcceso = await contrato("ControlAcceso", despliegue.controlAcceso);
      if (cuenta === despliegue.administrador.toLowerCase()) {
        return setVista({ tipo: "administrador", rol: "Administrador" });
      }
      if (await controlAcceso.esOrganoControl(cuenta)) {
        return setVista({ tipo: "organo", rol: "OrganoControl" });
      }
      const conRol = [];
      for (const obra of obras) {
        const rol = Number(await controlAcceso.rolEnObra(obra.idObra, cuenta));
        if (rol !== 0) {
          conRol.push({ obra: await obtenerObra(obra.codigo), rol: ROL[rol] });
        }
      }
      setVista({ tipo: "actor", obras: conRol, rol: conRol[0]?.rol ?? "SinRol" });
    })();
  }, [cuenta, cuentas, obras]);

  const persona = actores.find((actor) => actor.cuenta === cuenta);
  const cambiarPerfil = () => {
    guardarCuenta("");
    setVista(null);
    setCuenta("");
  };

  return (
    <>
      <header className="cabecera">
        <div className="cabecera-contenido">
          <div className="marca">
            <span className="marca-simbolo" aria-hidden="true">
              GC
            </span>
            <div>
              <h1>Registro verificable de contratos de obra</h1>
              <p className="marca-detalle">Gobierno Regional de Cusco · Prototipo de tesis</p>
            </div>
          </div>
          {cuenta && vista && (
            <div className="perfil-actual">
              <div>
                <p className="marca-detalle">Perfil actual</p>
                <p>
                  <strong>
                    {vista.rol === "Administrador" ? "Administración del sistema" : (persona?.nombre ?? "Sin nombre registrado")}
                  </strong>{" "}
                  · {PERFILES[vista.rol].nombre}
                </p>
              </div>
              <button className="boton boton-secundario" onClick={cambiarPerfil}>
                Cambiar de perfil
              </button>
            </div>
          )}
        </div>
        <nav className="navegacion" aria-label="Secciones">
          <button aria-current={pagina === "trabajo" ? "page" : undefined} onClick={() => setPagina("trabajo")}>
            Mi trabajo
          </button>
          <button aria-current={pagina === "red" ? "page" : undefined} onClick={() => setPagina("red")}>
            Red en vivo
          </button>
        </nav>
      </header>
      <main className="contenido">
        <p className="aviso-prototipo">
          <strong>Entorno de demostración.</strong> Los datos son de ejemplo y no hay dinero real. Cualquier persona
          puede elegir un perfil; en un uso real, cada persona entraría con su propia firma digital.
        </p>
        {error && (
          <div className="mensaje mensaje-error" role="alert">
            {error}
          </div>
        )}
        {pagina === "red" && <MonitorRed actores={actores} />}
        {pagina === "trabajo" && (
          <>
            {!cuenta && cuentas.length > 0 && (
              <SelectorPerfil cuentas={cuentas} actores={actores} obras={obras} alElegir={setCuenta} />
            )}
            {cuenta && !vista && <p role="status">Cargando su perfil…</p>}
            {vista?.tipo === "administrador" && (
              <PanelAdministrador cuenta={cuenta} cuentas={cuentas} obras={obras} actores={actores} alCambiar={cargar} />
            )}
            {vista?.tipo === "organo" && <PanelOrgano obras={obras} />}
            {vista?.tipo === "actor" &&
              (vista.obras.length === 0 ? (
                <section className="tarjeta">
                  <h2>Este perfil no tiene obras asignadas</h2>
                  <p>
                    El sistema no le permite registrar ni firmar nada, porque no tiene un papel en ninguna obra. Así se
                    comprueba que solo actúan las personas autorizadas.
                  </p>
                  <div className="acciones">
                    <button className="boton" onClick={cambiarPerfil}>
                      Elegir otro perfil
                    </button>
                  </div>
                </section>
              ) : (
                vista.obras.map(({ obra, rol }) => (
                  <PanelObra key={`${obra.codigo}-${cuenta}`} obra={obra} cuenta={cuenta} rol={rol} />
                ))
              ))}
          </>
        )}
      </main>
    </>
  );
}
