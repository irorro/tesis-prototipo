// RF01: el administrador registra obras con sus responsables y las cuentas del órgano de control.
import { useState } from "react";
import { registrarActor, registrarObra } from "../api.js";
import { aCentimos, aSoles, contrato, despliegue, enviar, fabrica } from "../cadena.js";
import { PERFILES } from "../textos.js";
import { Campo, Insignia, Mensaje, useAccion } from "./ui.jsx";

const ROLES = ["representante", "residente", "supervisor"];
const NOMBRE_ROL = { representante: "Representante", residente: "Residente", supervisor: "Supervisor" };

export function PanelAdministrador({ cuenta, cuentas, obras, actores, alCambiar }) {
  const [ejecutar, estado] = useAccion(alCambiar);
  const disponibles = cuentas.filter((item) => item !== cuenta);
  const etiqueta = (item) => {
    const indice = cuentas.indexOf(item);
    const conocido = actores.find((actor) => actor.cuenta === item);
    return conocido ? `Cuenta ${indice} · ${conocido.nombre}` : `Cuenta ${indice} · libre`;
  };

  return (
    <>
      <section className="tarjeta" aria-labelledby="titulo-obras">
        <div className="tarjeta-encabezado">
          <div>
            <h2 id="titulo-obras">Obras registradas</h2>
            <p className="subtitulo">Cada obra tiene su propio registro de contrato y de modificaciones.</p>
          </div>
          <Insignia tipo="obra">{PERFILES.Administrador.nombre}</Insignia>
        </div>
        {obras.length === 0 ? (
          <p className="subtitulo">Todavía no hay obras registradas.</p>
        ) : (
          <ul className="modificaciones">
            {obras.map((obra) => (
              <li key={obra.codigo} className="modificacion modificacion-aprobada">
                <div className="modificacion-cabecera">
                  <h3>{obra.descripcion}</h3>
                  {obra.ficticio && <Insignia>Datos de ejemplo</Insignia>}
                </div>
                <div className="modificacion-datos">
                  <span>Código: {obra.codigo}</span>
                  <span>Monto: {aSoles(obra.montoContratado)}</span>
                  <span>Plazo: {obra.plazoDias} días</span>
                  <span>Contratista: {obra.contratista}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Mensaje estado={estado} />
      </section>

      <section className="tarjeta" aria-labelledby="titulo-nueva-obra">
        <FormularioObra
          cuentas={disponibles}
          etiqueta={etiqueta}
          ocupado={estado.ocupado}
          alEnviar={(datos) =>
            ejecutar(
              `Registrando la obra ${datos.codigo}`,
              `Obra ${datos.codigo} registrada. Sus responsables ya pueden entrar con su perfil.`,
              async () => {
                const montoCentimos = aCentimos(datos.monto);
                const controlAcceso = await contrato("ControlAcceso", despliegue.controlAcceso, cuenta);
                await enviar(
                  controlAcceso.registrarObra(
                    datos.codigo,
                    datos.actores.representante.cuenta,
                    datos.actores.residente.cuenta,
                    datos.actores.supervisor.cuenta,
                  ),
                );
                const idObra = await controlAcceso.totalObras();
                const notarizacion = await (await fabrica("NotarizacionObra", cuenta)).deploy(
                  despliegue.controlAcceso,
                  idObra,
                );
                await notarizacion.waitForDeployment();
                await enviar(controlAcceso.vincularNotarizacion(idObra, await notarizacion.getAddress()));
                const verificacion = await (await fabrica("VerificacionObra", cuenta)).deploy(
                  despliegue.controlAcceso,
                  await notarizacion.getAddress(),
                );
                await verificacion.waitForDeployment();
                await enviar(controlAcceso.vincularVerificacion(idObra, await verificacion.getAddress()));
                await registrarObra(
                  {
                    codigo: datos.codigo,
                    descripcion: datos.descripcion,
                    entidad: datos.entidad,
                    contratista: datos.contratista,
                    montoContratado: Number(montoCentimos),
                    plazoDias: Number(datos.plazo),
                    fechaSuscripcion: datos.fecha,
                    ficticio: datos.ficticio,
                    idObra: Number(idObra),
                    controlAcceso: despliegue.controlAcceso,
                    notarizacion: await notarizacion.getAddress(),
                    verificacion: await verificacion.getAddress(),
                  },
                  ROLES.map((rol) => ({ ...datos.actores[rol], rol: NOMBRE_ROL[rol] })),
                );
              },
            )
          }
        />
      </section>

      <section className="tarjeta" aria-labelledby="titulo-organo">
        <FormularioOrgano
          cuentas={disponibles}
          etiqueta={etiqueta}
          ocupado={estado.ocupado}
          alEnviar={(organo) =>
            ejecutar(
              "Registrando al órgano de control",
              `${organo.nombre} ya puede consultar todas las obras.`,
              async () => {
                const controlAcceso = await contrato("ControlAcceso", despliegue.controlAcceso, cuenta);
                await enviar(controlAcceso.registrarOrganoControl(organo.cuenta));
                await registrarActor({ ...organo, codigoObra: "*", rol: "OrganoControl" });
              },
            )
          }
        />
      </section>
    </>
  );
}

function SelectorCuenta({ cuentas, etiqueta, valor, alCambiar }) {
  return (
    <Campo etiqueta="Cuenta asignada">
      <select required value={valor} onChange={(e) => alCambiar(e.target.value)}>
        <option value="">Elegir una cuenta</option>
        {cuentas.map((item) => (
          <option key={item} value={item}>
            {etiqueta(item)}
          </option>
        ))}
      </select>
    </Campo>
  );
}

function FormularioObra({ cuentas, etiqueta, ocupado, alEnviar }) {
  const [datos, setDatos] = useState({
    codigo: "",
    descripcion: "",
    entidad: "Gobierno Regional Cusco",
    contratista: "",
    monto: "",
    plazo: "",
    fecha: "",
    ficticio: true,
    actores: Object.fromEntries(ROLES.map((rol) => [rol, { cuenta: "", nombre: "", cargo: PERFILES[NOMBRE_ROL[rol]].nombre }])),
  });
  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value });
  const cambiarActor = (rol, campo, valor) =>
    setDatos({ ...datos, actores: { ...datos.actores, [rol]: { ...datos.actores[rol], [campo]: valor } } });

  return (
    <form
      className="formulario"
      style={{ borderTop: "none", paddingTop: 0 }}
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(datos);
      }}
    >
      <div>
        <h2 id="titulo-nueva-obra">Registrar una obra</h2>
        <p className="subtitulo">
          Los datos públicos y los nombres se guardan en el repositorio de documentos. En el registro compartido solo
          quedan el código de la obra y las cuentas.
        </p>
      </div>
      <fieldset>
        <legend>Datos públicos de la obra (SEACE)</legend>
        <div className="campos">
          <Campo etiqueta="Código de la obra">
            <input required value={datos.codigo} onChange={cambiar("codigo")} />
          </Campo>
          <Campo etiqueta="Descripción">
            <input required value={datos.descripcion} onChange={cambiar("descripcion")} />
          </Campo>
          <Campo etiqueta="Entidad">
            <input required value={datos.entidad} onChange={cambiar("entidad")} />
          </Campo>
          <Campo etiqueta="Contratista">
            <input required value={datos.contratista} onChange={cambiar("contratista")} />
          </Campo>
          <Campo etiqueta="Monto contratado (S/)" ayuda="En soles. Por ejemplo: 2500000.00">
            <input required inputMode="decimal" value={datos.monto} onChange={cambiar("monto")} />
          </Campo>
          <Campo etiqueta="Plazo (días)">
            <input required type="number" min="1" value={datos.plazo} onChange={cambiar("plazo")} />
          </Campo>
          <Campo etiqueta="Fecha de suscripción">
            <input required type="date" value={datos.fecha} onChange={cambiar("fecha")} />
          </Campo>
        </div>
        <label className="casilla" style={{ marginTop: 12 }}>
          <input type="checkbox" checked={datos.ficticio} onChange={(e) => setDatos({ ...datos, ficticio: e.target.checked })} />
          <span>Son datos de ejemplo, no de un contrato real</span>
        </label>
      </fieldset>
      {ROLES.map((rol) => (
        <fieldset key={rol}>
          <legend>{PERFILES[NOMBRE_ROL[rol]].nombre}</legend>
          <div className="campos">
            <SelectorCuenta
              cuentas={cuentas}
              etiqueta={etiqueta}
              valor={datos.actores[rol].cuenta}
              alCambiar={(valor) => cambiarActor(rol, "cuenta", valor)}
            />
            <Campo etiqueta="Nombre completo">
              <input required value={datos.actores[rol].nombre} onChange={(e) => cambiarActor(rol, "nombre", e.target.value)} />
            </Campo>
            <Campo etiqueta="Cargo">
              <input required value={datos.actores[rol].cargo} onChange={(e) => cambiarActor(rol, "cargo", e.target.value)} />
            </Campo>
          </div>
        </fieldset>
      ))}
      <div className="acciones">
        <button className="boton" disabled={ocupado}>
          Registrar la obra
        </button>
      </div>
    </form>
  );
}

function FormularioOrgano({ cuentas, etiqueta, ocupado, alEnviar }) {
  const [organo, setOrgano] = useState({ cuenta: "", nombre: "", cargo: "Auditor del órgano de control institucional" });
  return (
    <form
      className="formulario"
      style={{ borderTop: "none", paddingTop: 0 }}
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(organo);
      }}
    >
      <div>
        <h2 id="titulo-organo">Agregar a una persona del órgano de control</h2>
        <p className="subtitulo">Podrá consultar la historia de todas las obras y verificar documentos.</p>
      </div>
      <div className="campos">
        <SelectorCuenta
          cuentas={cuentas}
          etiqueta={etiqueta}
          valor={organo.cuenta}
          alCambiar={(cuenta) => setOrgano({ ...organo, cuenta })}
        />
        <Campo etiqueta="Nombre completo">
          <input required value={organo.nombre} onChange={(e) => setOrgano({ ...organo, nombre: e.target.value })} />
        </Campo>
        <Campo etiqueta="Cargo">
          <input required value={organo.cargo} onChange={(e) => setOrgano({ ...organo, cargo: e.target.value })} />
        </Campo>
      </div>
      <div className="acciones">
        <button className="boton" disabled={ocupado}>
          Agregar
        </button>
      </div>
    </form>
  );
}
