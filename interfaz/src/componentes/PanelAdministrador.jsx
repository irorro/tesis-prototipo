import { useState } from "react";
import { registrarActor, registrarObra } from "../api.js";
import { aCentimos, aSoles, contrato, despliegue, enviar, fabrica } from "../cadena.js";
import { Campo, Mensaje, useAccion } from "./Accion.jsx";

const ROLES = ["representante", "residente", "supervisor"];
const NOMBRE_ROL = { representante: "Representante", residente: "Residente", supervisor: "Supervisor" };

/** RF01: el administrador registra obras con sus actores y las cuentas del órgano de control. */
export function PanelAdministrador({ cuenta, cuentas, obras, alCambiar }) {
  const [ejecutar, estado] = useAccion(alCambiar);
  const libres = cuentas.filter((item) => item !== cuenta);

  return (
    <section className="tarjeta">
      <h2>
        Administrador <span className="etiqueta">Capa de supervisión</span>
      </h2>
      <h3>Obras registradas</h3>
      <ul className="lista">
        {obras.map((obra) => (
          <li key={obra.codigo}>
            <strong>{obra.codigo}</strong> · {obra.descripcion} · {aSoles(obra.montoContratado)}
            {obra.ficticio && <span className="etiqueta etiqueta-aviso">Datos ficticios</span>}
          </li>
        ))}
      </ul>
      <FormularioObra
        cuentas={libres}
        ocupado={estado.ocupado}
        alEnviar={(datos) =>
          ejecutar(`Registrando la obra ${datos.codigo}`, async () => {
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
                montoContratado: Number(aCentimos(datos.monto)),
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
            return `Obra ${datos.codigo} registrada con sus contratos de notarización y verificación.`;
          })
        }
      />
      <FormularioOrgano
        cuentas={libres}
        ocupado={estado.ocupado}
        alEnviar={(organo) =>
          ejecutar("Registrando el órgano de control", async () => {
            const controlAcceso = await contrato("ControlAcceso", despliegue.controlAcceso, cuenta);
            await enviar(controlAcceso.registrarOrganoControl(organo.cuenta));
            await registrarActor({ ...organo, codigoObra: "*", rol: "OrganoControl" });
          })
        }
      />
      <Mensaje estado={estado} />
    </section>
  );
}

function SelectorCuenta({ cuentas, valor, alCambiar, etiqueta }) {
  return (
    <Campo etiqueta={etiqueta}>
      <select required value={valor} onChange={(e) => alCambiar(e.target.value)}>
        <option value="">Elegir cuenta</option>
        {cuentas.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </Campo>
  );
}

function FormularioObra({ cuentas, ocupado, alEnviar }) {
  const [datos, setDatos] = useState({
    codigo: "",
    descripcion: "",
    entidad: "Gobierno Regional Cusco",
    contratista: "",
    monto: "",
    plazo: "",
    fecha: "",
    ficticio: true,
    actores: Object.fromEntries(ROLES.map((rol) => [rol, { cuenta: "", nombre: "", cargo: NOMBRE_ROL[rol] }])),
  });
  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value });
  const cambiarActor = (rol, campo, valor) =>
    setDatos({ ...datos, actores: { ...datos.actores, [rol]: { ...datos.actores[rol], [campo]: valor } } });

  return (
    <form
      className="formulario"
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(datos);
      }}
    >
      <h3>Registrar una obra</h3>
      <p className="detalle">
        Los campos públicos y los nombres se guardan en el repositorio documental; en la cadena solo quedan el código y
        las cuentas.
      </p>
      <div className="rejilla">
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
        <Campo etiqueta="Monto contratado (S/)">
          <input required inputMode="decimal" value={datos.monto} onChange={cambiar("monto")} />
        </Campo>
        <Campo etiqueta="Plazo (días)">
          <input required type="number" min="1" value={datos.plazo} onChange={cambiar("plazo")} />
        </Campo>
        <Campo etiqueta="Fecha de suscripción">
          <input required type="date" value={datos.fecha} onChange={cambiar("fecha")} />
        </Campo>
        <label className="campo campo-casilla">
          <input
            type="checkbox"
            checked={datos.ficticio}
            onChange={(e) => setDatos({ ...datos, ficticio: e.target.checked })}
          />
          <span>Datos ficticios de ejemplo</span>
        </label>
      </div>
      {ROLES.map((rol) => (
        <fieldset key={rol} className="rejilla">
          <legend>{NOMBRE_ROL[rol]}</legend>
          <SelectorCuenta
            etiqueta="Cuenta"
            cuentas={cuentas}
            valor={datos.actores[rol].cuenta}
            alCambiar={(valor) => cambiarActor(rol, "cuenta", valor)}
          />
          <Campo etiqueta="Nombre">
            <input required value={datos.actores[rol].nombre} onChange={(e) => cambiarActor(rol, "nombre", e.target.value)} />
          </Campo>
          <Campo etiqueta="Cargo">
            <input required value={datos.actores[rol].cargo} onChange={(e) => cambiarActor(rol, "cargo", e.target.value)} />
          </Campo>
        </fieldset>
      ))}
      <button disabled={ocupado}>Registrar la obra y desplegar sus contratos</button>
    </form>
  );
}

function FormularioOrgano({ cuentas, ocupado, alEnviar }) {
  const [organo, setOrgano] = useState({ cuenta: "", nombre: "", cargo: "Auditor" });
  return (
    <form
      className="formulario"
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(organo);
      }}
    >
      <h3>Registrar una cuenta del órgano de control</h3>
      <div className="rejilla">
        <SelectorCuenta
          etiqueta="Cuenta"
          cuentas={cuentas}
          valor={organo.cuenta}
          alCambiar={(cuenta) => setOrgano({ ...organo, cuenta })}
        />
        <Campo etiqueta="Nombre">
          <input required value={organo.nombre} onChange={(e) => setOrgano({ ...organo, nombre: e.target.value })} />
        </Campo>
        <Campo etiqueta="Cargo">
          <input required value={organo.cargo} onChange={(e) => setOrgano({ ...organo, cargo: e.target.value })} />
        </Campo>
      </div>
      <button disabled={ocupado}>Registrar</button>
    </form>
  );
}
