// RF10 y RF11: el órgano de control consulta la historia de cualquier obra y verifica documentos.
import { useEffect, useState } from "react";
import { obtenerObra } from "../api.js";
import { aFecha, aSoles, calcularHash, contrato, despliegue } from "../cadena.js";
import { INCONSISTENCIA, PERFILES, TIPO_AUTORIZACION, TIPO_MODIFICACION } from "../textos.js";
import { Campo, CampoArchivo, Glosario, Insignia, Mensaje, useAccion } from "./ui.jsx";

export function PanelOrgano({ obras }) {
  const [codigo, setCodigo] = useState(obras[0]?.codigo ?? "");
  const [obra, setObra] = useState(null);

  useEffect(() => {
    if (codigo) {
      obtenerObra(codigo).then(setObra);
    }
  }, [codigo]);

  return (
    <>
      <section className="tarjeta" aria-labelledby="titulo-organo">
        <div className="tarjeta-encabezado">
          <div>
            <h2 id="titulo-organo">Consulta y verificación de obras</h2>
            <p className="subtitulo">Puede revisar cualquier obra registrada.</p>
          </div>
          <Insignia tipo="obra">{PERFILES.OrganoControl.nombre}</Insignia>
        </div>
        <Campo etiqueta="Obra">
          <select value={codigo} onChange={(e) => setCodigo(e.target.value)}>
            {obras.map((item) => (
              <option key={item.codigo} value={item.codigo}>
                {item.codigo} · {item.descripcion}
              </option>
            ))}
          </select>
        </Campo>
      </section>
      {obra && (
        <>
          <VerificarDocumento obra={obra} />
          <Historial obra={obra} />
        </>
      )}
      <Glosario />
    </>
  );
}

function VerificarDocumento({ obra }) {
  const [archivo, setArchivo] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [ejecutar, estado] = useAccion();

  return (
    <section className="tarjeta" aria-labelledby="titulo-verificar">
      <div>
        <h2 id="titulo-verificar">¿Este documento es el original?</h2>
        <p className="subtitulo">
          Elija un documento de la obra. El sistema calcula su huella digital en esta computadora y la compara con las
          registradas. El archivo no se envía a ningún lado.
        </p>
      </div>
      <form
        className="formulario"
        onSubmit={(evento) => {
          evento.preventDefault();
          setResultado(null);
          ejecutar("Comparando el documento", "", async () => {
            const hash = await calcularHash(await archivo.arrayBuffer());
            const notarizacion = await contrato("NotarizacionObra", obra.notarizacion);
            if (await notarizacion.verificarDocumento(hash)) {
              setResultado({ coincide: true, texto: "Es idéntico al contrato firmado de la obra." });
              return "Verificación terminada.";
            }
            const verificacion = await contrato("VerificacionObra", obra.verificacion);
            const total = Number(await verificacion.totalModificaciones());
            for (let id = 1; id <= total; id++) {
              if (await verificacion.verificarDocumento(id, hash)) {
                const tipo = Number((await verificacion.obtenerModificacion(id)).tipo);
                setResultado({
                  coincide: true,
                  texto: `Es idéntico al documento de la modificación N.° ${id} (${TIPO_MODIFICACION[tipo].nombre.toLowerCase()}).`,
                });
                return "Verificación terminada.";
              }
            }
            setResultado({
              coincide: false,
              texto:
                "No coincide con ningún documento registrado de esta obra. Pudo ser modificado después de registrarse o no pertenece a la obra.",
            });
            return "Verificación terminada.";
          });
        }}
      >
        <CampoArchivo etiqueta="Documento a verificar" archivo={archivo} alElegir={setArchivo} />
        <div className="acciones">
          <button className="boton" disabled={estado.ocupado}>
            Verificar el documento
          </button>
        </div>
      </form>
      {resultado ? (
        <div
          className={`resultado-verificacion${resultado.coincide ? "" : " resultado-verificacion-error"}`}
          role="status"
        >
          <Insignia tipo={resultado.coincide ? "exito" : "error"}>
            {resultado.coincide ? "Documento auténtico" : "Documento no válido"}
          </Insignia>
          <p>{resultado.texto}</p>
        </div>
      ) : (
        estado.tipo === "error" && <Mensaje estado={estado} />
      )}
    </section>
  );
}

function describirEvento(evento) {
  const a = evento.args;
  const n = a.idModificacion !== undefined ? `N.° ${a.idModificacion}` : "";
  switch (evento.eventName) {
    case "ObraRegistrada":
      return { texto: `Se registró la obra ${a.codigo} con sus responsables` };
    case "NotarizacionVinculada":
      return { texto: "Se habilitó el registro del contrato de la obra" };
    case "VerificacionVinculada":
      return { texto: "Se habilitó el registro de las modificaciones de la obra" };
    case "ContratoRegistrado":
      return { texto: `Se registró el contrato por ${aSoles(a.montoOriginal)} y ${a.plazoOriginal} días` };
    case "ContratoAnulado":
      return { texto: "Se anuló un registro de contrato que aún no tenía firmas" };
    case "ContratoFirmado":
      return { texto: `Firmó el contrato el ${PERFILES[["", "Representante", "Residente", "Supervisor"][Number(a.rol)]].nombre.toLowerCase()}` };
    case "ContratoVigente":
      return { texto: "El contrato quedó vigente con las tres firmas" };
    case "ModificacionPresentada":
      return { texto: `Se presentó la modificación ${n}: ${TIPO_MODIFICACION[Number(a.tipo)].nombre.toLowerCase()}` };
    case "AutorizacionRegistrada":
      return {
        texto: `Se registró la autorización de ${TIPO_AUTORIZACION[Number(a.tipo)].nombre.toLowerCase()} para la modificación ${n}`,
      };
    case "ModificacionValida":
      return { texto: `La modificación ${n} fue aprobada` };
    case "InconsistenciaRegistrada":
      return { texto: `La modificación ${n} quedó observada: ${INCONSISTENCIA[Number(a.motivo)].titulo.toLowerCase()}`, alerta: true };
    default:
      return { texto: evento.eventName };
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
    [despliegue.administrador.toLowerCase(), PERFILES.Administrador.nombre],
    ...obra.actores.map((actor) => [actor.cuenta, `${actor.nombre}, ${PERFILES[actor.rol].nombre.toLowerCase()}`]),
  ]);
  const observadas = eventos?.filter((evento) => evento.eventName === "InconsistenciaRegistrada").length ?? 0;

  return (
    <section className="tarjeta" aria-labelledby="titulo-historial">
      <div className="tarjeta-encabezado">
        <div>
          <h2 id="titulo-historial">Historia de la obra</h2>
          <p className="subtitulo">
            Todo lo que se registró, en orden. Nada de esta lista puede borrarse ni modificarse.
          </p>
        </div>
        {eventos && (
          <Insignia tipo={observadas > 0 ? "error" : "exito"}>
            {observadas === 0 ? "Sin observaciones" : `${observadas} ${observadas === 1 ? "observación" : "observaciones"}`}
          </Insignia>
        )}
      </div>
      {eventos === null ? (
        <p role="status">Cargando la historia…</p>
      ) : (
        <ol className="historial">
          {eventos.map((evento) => {
            const { texto, alerta } = describirEvento(evento);
            return (
              <li key={`${evento.transactionHash}-${evento.index}`} className={alerta ? "historial-alerta" : ""}>
                <span className="historial-fecha">{aFecha(evento.args.fecha)}</span>
                <p>{alerta ? <strong>{texto}</strong> : texto}</p>
                <span className="historial-quien">
                  Por: {nombres[evento.args.autor.toLowerCase()] ?? "cuenta sin nombre registrado"}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
