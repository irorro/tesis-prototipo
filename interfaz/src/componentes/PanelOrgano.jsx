import { useEffect, useState } from "react";
import { obtenerObra } from "../api.js";
import {
  ESTADO_CONTRATO,
  INCONSISTENCIA,
  TIPO_AUTORIZACION,
  TIPO_MODIFICACION,
  aFecha,
  aSoles,
  abreviar,
  calcularHash,
  contrato,
  despliegue,
} from "../cadena.js";
import { Campo, Mensaje, useAccion } from "./Accion.jsx";

/** RF10 y RF11: el órgano de control consulta el historial de cualquier obra y verifica documentos. */
export function PanelOrgano({ obras }) {
  const [codigo, setCodigo] = useState(obras[0]?.codigo ?? "");
  const [obra, setObra] = useState(null);

  useEffect(() => {
    if (codigo) {
      obtenerObra(codigo).then(setObra);
    }
  }, [codigo]);

  return (
    <section className="tarjeta">
      <h2>
        Órgano de control <span className="etiqueta">Consulta y verificación</span>
      </h2>
      <Campo etiqueta="Obra">
        <select value={codigo} onChange={(e) => setCodigo(e.target.value)}>
          {obras.map((item) => (
            <option key={item.codigo} value={item.codigo}>
              {item.codigo} · {item.descripcion}
            </option>
          ))}
        </select>
      </Campo>
      {obra && (
        <>
          <VerificarDocumento obra={obra} />
          <Historial obra={obra} />
        </>
      )}
    </section>
  );
}

function VerificarDocumento({ obra }) {
  const [archivo, setArchivo] = useState(null);
  const [ejecutar, estado] = useAccion();
  return (
    <form
      className="formulario"
      onSubmit={(evento) => {
        evento.preventDefault();
        ejecutar("Verificando el documento", async () => {
          const hash = await calcularHash(await archivo.arrayBuffer());
          const notarizacion = await contrato("NotarizacionObra", obra.notarizacion);
          if (await notarizacion.verificarDocumento(hash)) {
            return `Coincide con el contrato notarizado (hash ${abreviar(hash)}).`;
          }
          const verificacion = await contrato("VerificacionObra", obra.verificacion);
          const total = Number(await verificacion.totalModificaciones());
          for (let id = 1; id <= total; id++) {
            if (await verificacion.verificarDocumento(id, hash)) {
              const tipo = Number((await verificacion.obtenerModificacion(id)).tipo);
              return `Coincide con la modificación N.° ${id} (${TIPO_MODIFICACION[tipo]}).`;
            }
          }
          throw new Error(
            `No coincide con ningún documento notarizado de la obra: el archivo fue alterado o no corresponde (hash ${abreviar(hash)}).`,
          );
        });
      }}
    >
      <h3>Verificar un documento</h3>
      <p className="detalle">El hash se calcula en este navegador; el archivo no se envía a ningún lado.</p>
      <Campo etiqueta="Documento">
        <input type="file" required onChange={(e) => setArchivo(e.target.files[0])} />
      </Campo>
      <button disabled={estado.ocupado}>Verificar</button>
      <Mensaje estado={estado} />
    </form>
  );
}

function describirEvento(evento) {
  const a = evento.args;
  switch (evento.eventName) {
    case "ObraRegistrada":
      return `Obra registrada con el código ${a.codigo}`;
    case "NotarizacionVinculada":
      return "Contrato de notarización vinculado";
    case "VerificacionVinculada":
      return "Contrato de verificación vinculado";
    case "ContratoRegistrado":
      return `Contrato registrado: ${aSoles(a.montoOriginal)}, ${a.plazoOriginal} días`;
    case "ContratoAnulado":
      return "Registro pendiente anulado";
    case "ContratoFirmado":
      return `Contrato firmado por el ${["", "representante", "residente", "supervisor"][Number(a.rol)]}`;
    case "ContratoVigente":
      return `El contrato quedó ${ESTADO_CONTRATO[2].toLowerCase()} con las tres firmas`;
    case "ModificacionPresentada":
      return `Modificación N.° ${a.idModificacion} presentada: ${TIPO_MODIFICACION[Number(a.tipo)]}`;
    case "AutorizacionRegistrada":
      return `Autorización de ${TIPO_AUTORIZACION[Number(a.tipo)].split(" (")[0]} para la modificación N.° ${a.idModificacion}`;
    case "ModificacionValida":
      return `Modificación N.° ${a.idModificacion} válida`;
    case "InconsistenciaRegistrada":
      return `Inconsistencia en la modificación N.° ${a.idModificacion}: ${INCONSISTENCIA[Number(a.motivo)]}`;
    default:
      return evento.eventName;
  }
}

function Historial({ obra }) {
  const [eventos, setEventos] = useState(null);

  useEffect(() => {
    (async () => {
      const controlAcceso = await contrato("ControlAcceso", despliegue.controlAcceso);
      const notarizacion = await contrato("NotarizacionObra", obra.notarizacion);
      const verificacion = await contrato("VerificacionObra", obra.verificacion);
      const deControl = await Promise.all(
        ["ObraRegistrada", "NotarizacionVinculada", "VerificacionVinculada"].map((nombre) =>
          controlAcceso.queryFilter(controlAcceso.filters[nombre](obra.idObra), 0),
        ),
      );
      const todos = [
        ...deControl.flat(),
        ...(await notarizacion.queryFilter("*", 0)),
        ...(await verificacion.queryFilter("*", 0)),
      ];
      todos.sort((a, b) => a.blockNumber - b.blockNumber || a.index - b.index);
      setEventos(todos);
    })();
  }, [obra]);

  const nombres = Object.fromEntries([
    [despliegue.administrador.toLowerCase(), "Administrador"],
    ...obra.actores.map((actor) => [actor.cuenta, `${actor.nombre} (${actor.rol})`]),
  ]);

  return (
    <>
      <h3>Historial de la obra</h3>
      <p className="detalle">
        Eventos de la cadena. Los nombres vienen del repositorio documental; en la cadena solo están las cuentas.
      </p>
      {eventos === null ? (
        <p>Cargando…</p>
      ) : (
        <ol className="historial">
          {eventos.map((evento) => (
            <li key={`${evento.transactionHash}-${evento.index}`}>
              <span className="detalle">{aFecha(evento.args.fecha)}</span>
              <strong>{describirEvento(evento)}</strong>
              <span className="detalle">
                {nombres[evento.args.autor.toLowerCase()] ?? abreviar(evento.args.autor)} · bloque {evento.blockNumber}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
