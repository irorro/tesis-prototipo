// RF10 y RF11: el órgano de control revisa todas las obras, verifica documentos y consulta su historia.
import { useEffect, useState } from "react";
import { obtenerObra } from "../api.js";
import { aFecha, aSoles, abreviar, calcularHash, contrato, despliegue } from "../cadena.js";
import { alertasDeObra, comprobarEnlace, leerConstancias, nivelDeObra, resumirObra } from "../consultas.js";
import {
  ESTADO_CONTRATO,
  ESTADO_MODIFICACION,
  INCONSISTENCIA,
  PERFILES,
  TIPO_AUTORIZACION,
  TIPO_MODIFICACION,
} from "../textos.js";
import { CampoArchivo, Copiar, Glosario, Insignia, Mensaje, useAccion } from "./ui.jsx";

const NIVEL = {
  alta: { nombre: "Alerta", insignia: "error" },
  media: { nombre: "Revisar", insignia: "advertencia" },
  info: { nombre: "Informativo", insignia: "info" },
  ok: { nombre: "Sin alertas", insignia: "exito" },
};

export function PanelOrgano({ obras }) {
  const [resumenes, setResumenes] = useState(null);
  const [codigo, setCodigo] = useState(obras[0]?.codigo ?? "");
  const [obra, setObra] = useState(null);

  useEffect(() => {
    Promise.all(obras.map(resumirObra)).then(setResumenes);
  }, [obras]);

  useEffect(() => {
    if (codigo) {
      setObra(null);
      obtenerObra(codigo).then(setObra);
    }
  }, [codigo]);

  const seleccionado = resumenes?.find((resumen) => resumen.obra.codigo === codigo);

  return (
    <>
      <Tablero resumenes={resumenes} codigo={codigo} alElegir={setCodigo} />
      {obra && seleccionado && (
        <>
          <section className="tarjeta" aria-labelledby="titulo-obra-elegida">
            <div className="tarjeta-encabezado">
              <div>
                <p className="antetitulo">Obra {obra.codigo}</p>
                <h2 id="titulo-obra-elegida">{obra.descripcion}</h2>
                <p className="subtitulo">
                  {obra.entidad} · Contratista: {obra.contratista}
                </p>
              </div>
              <Insignia tipo={NIVEL[nivelDeObra(alertasDeObra(seleccionado))].insignia}>
                {NIVEL[nivelDeObra(alertasDeObra(seleccionado))].nombre}
              </Insignia>
            </div>
            <Alertas alertas={alertasDeObra(seleccionado)} />
          </section>
          <VerificarDocumento obra={obra} />
          <Historial obra={obra} />
        </>
      )}
      <Glosario />
    </>
  );
}

/** Tablero de fiscalización: todas las obras en una tabla, con su nivel de alerta. */
function Tablero({ resumenes, codigo, alElegir }) {
  const totales = resumenes && {
    obras: resumenes.length,
    vigentes: resumenes.filter((r) => r.estado === 2).length,
    observaciones: resumenes.reduce((suma, r) => suma + r.modificaciones.filter((m) => m.estado === 2n).length, 0),
    conAlerta: resumenes.filter((r) => nivelDeObra(alertasDeObra(r)) === "alta").length,
  };
  return (
    <section className="tarjeta" aria-labelledby="titulo-tablero">
      <div className="tarjeta-encabezado">
        <div>
          <p className="antetitulo">{PERFILES.OrganoControl.nombre}</p>
          <h2 id="titulo-tablero">Tablero de fiscalización</h2>
          <p className="subtitulo">
            Estado de todas las obras registradas, leído directamente de la cadena. Elija una para revisarla.
          </p>
        </div>
      </div>
      {totales === null ? (
        <p role="status">Leyendo las obras…</p>
      ) : (
        <>
          <dl className="indicadores">
            <div className="indicador">
              <dt>Obras registradas</dt>
              <dd>{totales.obras}</dd>
            </div>
            <div className="indicador">
              <dt>Contratos vigentes</dt>
              <dd>{totales.vigentes}</dd>
            </div>
            <div className={`indicador${totales.observaciones > 0 ? " indicador-alerta" : ""}`}>
              <dt>Inconsistencias registradas</dt>
              <dd>{totales.observaciones}</dd>
            </div>
            <div className={`indicador${totales.conAlerta > 0 ? " indicador-alerta" : ""}`}>
              <dt>Obras con alerta</dt>
              <dd>{totales.conAlerta}</dd>
            </div>
          </dl>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Obra</th>
                  <th scope="col">Contrato</th>
                  <th scope="col" className="numero">
                    Monto vigente
                  </th>
                  <th scope="col">Adicionales</th>
                  <th scope="col" className="numero">
                    Plazo vigente
                  </th>
                  <th scope="col">Nivel</th>
                </tr>
              </thead>
              <tbody>
                {resumenes.map((resumen) => {
                  const nivel = NIVEL[nivelDeObra(alertasDeObra(resumen))];
                  const elegida = resumen.obra.codigo === codigo;
                  return (
                    <tr
                      key={resumen.obra.codigo}
                      className={elegida ? "fila-elegida" : ""}
                      onClick={() => alElegir(resumen.obra.codigo)}
                    >
                      <th scope="row">
                        <button
                          type="button"
                          className="boton-texto"
                          aria-pressed={elegida}
                          onClick={() => alElegir(resumen.obra.codigo)}
                        >
                          {resumen.obra.codigo}
                        </button>
                        <span className="tabla-detalle">{resumen.obra.descripcion}</span>
                      </th>
                      <td>{ESTADO_CONTRATO[resumen.estado]}</td>
                      <td className="numero">{resumen.montoVigente !== undefined ? aSoles(resumen.montoVigente) : "—"}</td>
                      <td>
                        {resumen.porcentajeAdicionales !== undefined ? (
                          <MiniTramo porcentaje={resumen.porcentajeAdicionales} />
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="numero">
                        {resumen.plazoVigente !== undefined ? `${resumen.plazoVigente} días` : "—"}
                      </td>
                      <td>
                        <Insignia tipo={nivel.insignia}>{nivel.nombre}</Insignia>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

/** Barra corta con el porcentaje de adicionales y las marcas de los tramos legales. */
function MiniTramo({ porcentaje }) {
  const escala = 60;
  const posicion = (valor) => `${(Math.min(valor, escala) / escala) * 100}%`;
  const clase = porcentaje > 50 ? " mini-tramo-alerta" : porcentaje > 15 ? " mini-tramo-medio" : "";
  return (
    <span className="mini-tramo">
      <span className="mini-tramo-barra" aria-hidden="true">
        <span className={`mini-tramo-relleno${clase}`} style={{ width: posicion(porcentaje) }} />
        {[15, 30, 50].map((limite) => (
          <span key={limite} className="mini-tramo-marca" style={{ left: posicion(limite) }} />
        ))}
      </span>
      <span>{porcentaje.toLocaleString("es-PE")} %</span>
    </span>
  );
}

function Alertas({ alertas }) {
  return (
    <div className="alertas">
      <h3>Indicadores de alerta</h3>
      <p className="subtitulo">
        Se calculan con las reglas SLA a partir de lo registrado. Orientan la revisión; no la reemplazan.
      </p>
      <ul>
        {alertas.length === 0 && (
          <li className="alerta alerta-ok">
            <span className="alerta-regla">—</span>
            <span>No se detectó ninguna situación que revisar.</span>
          </li>
        )}
        {alertas.map((alerta) => (
          <li key={alerta.texto} className={`alerta alerta-${alerta.nivel}`}>
            <span className="alerta-regla">{alerta.regla}</span>
            <span>
              {alerta.texto}
              {alerta.ids && <span className="subtitulo"> Modificación N.° {alerta.ids.join(", N.° ")}.</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Verificación por pasos, como los verificadores de credenciales en cadena: cada comprobación se
 * muestra con su resultado, para que se vea por qué un documento es auténtico o no.
 */
function VerificarDocumento({ obra }) {
  const [archivo, setArchivo] = useState(null);
  const [pasos, setPasos] = useState(null);
  const [veredicto, setVeredicto] = useState(null);
  const [ejecutar, estado] = useAccion();

  async function verificar() {
    setVeredicto(null);
    const lista = [];
    const avanzar = (paso) => {
      lista.push(paso);
      setPasos([...lista]);
    };

    const hash = await calcularHash(await archivo.arrayBuffer());
    avanzar({
      titulo: "Huella digital calculada en este equipo",
      detalle: <code>{hash}</code>,
      resultado: "ok",
    });

    const notarizacion = await contrato("NotarizacionObra", obra.notarizacion);
    const verificacion = await contrato("VerificacionObra", obra.verificacion);
    let encontrado = null;
    if (await notarizacion.verificarDocumento(hash)) {
      encontrado = { tipo: "contrato", descripcion: "el contrato de la obra" };
    } else {
      const total = Number(await verificacion.totalModificaciones());
      for (let id = 1; id <= total && !encontrado; id++) {
        if (await verificacion.verificarDocumento(id, hash)) {
          const modificacion = await verificacion.obtenerModificacion(id);
          encontrado = {
            tipo: "modificacion",
            id,
            modificacion,
            descripcion: `la modificación N.° ${id} (${TIPO_MODIFICACION[Number(modificacion.tipo)].nombre.toLowerCase()})`,
          };
        }
      }
    }
    if (!encontrado) {
      avanzar({
        titulo: "Búsqueda en el registro de la obra",
        detalle: "Ninguna huella registrada de esta obra es igual a la del documento.",
        resultado: "fallo",
      });
      setVeredicto({
        valido: false,
        texto:
          "El documento no coincide con ninguno registrado. Pudo ser modificado después de registrarse o no pertenece a esta obra.",
      });
      return "Verificación terminada.";
    }
    avanzar({
      titulo: "Búsqueda en el registro de la obra",
      detalle: `La huella es idéntica a la de ${encontrado.descripcion}.`,
      resultado: "ok",
    });

    const constancias = await leerConstancias(obra);
    const sello = constancias.documentos[hash];
    avanzar({
      titulo: "Sello en la cadena",
      detalle: sello ? (
        <>
          Registrado el {aFecha(sello.fecha)} en el bloque N.° {sello.bloque}, transacción{" "}
          <code title={sello.transaccion}>{abreviar(sello.transaccion)}</code> <Copiar valor={sello.transaccion} />
        </>
      ) : (
        "No se encontró el evento de registro."
      ),
      resultado: sello ? "ok" : "fallo",
    });

    if (encontrado.tipo === "contrato") {
      const firmas = Number(await notarizacion.totalFirmas());
      avanzar({
        titulo: "Firmas de los responsables",
        detalle: `${firmas} de 3 firmas: residente, supervisor y representante.`,
        resultado: firmas === 3 ? "ok" : "advertencia",
      });
    } else {
      const estadoModificacion = Number(encontrado.modificacion.estado);
      const motivo = INCONSISTENCIA[Number(encontrado.modificacion.inconsistencia)];
      avanzar({
        titulo: "Validación de la modificación",
        detalle:
          estadoModificacion === 2
            ? `Observada: ${motivo.titulo.toLowerCase()}.`
            : `${ESTADO_MODIFICACION[estadoModificacion]}.`,
        resultado: ["advertencia", "ok", "advertencia"][estadoModificacion],
      });
    }

    if (sello) {
      const enlace = await comprobarEnlace(sello.bloque);
      avanzar({
        titulo: "Integridad del bloque",
        detalle: enlace.enlazado
          ? `El bloque sigue enlazado con el siguiente. Se han agregado ${enlace.confirmaciones} bloques después de él.`
          : "El bloque siguiente no guarda la huella de este bloque: la cadena fue alterada.",
        resultado: enlace.enlazado ? "ok" : "fallo",
      });
    }

    const nota =
      encontrado.tipo === "modificacion" && encontrado.modificacion.estado === 2n
        ? " El documento no fue alterado, pero la modificación quedó observada por una regla SLA."
        : "";
    setVeredicto({ valido: true, texto: `Es idéntico a ${encontrado.descripcion}, tal como se registró.${nota}` });
    return "Verificación terminada.";
  }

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
          setPasos([]);
          ejecutar("Comparando el documento", "", verificar);
        }}
      >
        <CampoArchivo etiqueta="Documento a verificar" archivo={archivo} alElegir={setArchivo} />
        <div className="acciones">
          <button className="boton" disabled={estado.ocupado}>
            Verificar el documento
          </button>
        </div>
      </form>
      {pasos && pasos.length > 0 && (
        <ol className="pasos" aria-label="Comprobaciones realizadas">
          {pasos.map((paso) => (
            <li key={paso.titulo} className={`paso paso-${paso.resultado}`}>
              <span className="paso-icono" aria-hidden="true">
                {{ ok: "✓", fallo: "✕", advertencia: "!" }[paso.resultado]}
              </span>
              <div>
                <strong>{paso.titulo}</strong>
                <p className="paso-detalle">{paso.detalle}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {veredicto ? (
        <div
          className={`resultado-verificacion${veredicto.valido ? "" : " resultado-verificacion-error"}`}
          role="status"
        >
          <Insignia tipo={veredicto.valido ? "exito" : "error"}>
            {veredicto.valido ? "Documento auténtico" : "Documento no válido"}
          </Insignia>
          <p>{veredicto.texto}</p>
        </div>
      ) : (
        estado.tipo === "error" && <Mensaje estado={estado} />
      )}
    </section>
  );
}

const CATEGORIAS = [
  { clave: "todo", nombre: "Todo" },
  { clave: "contrato", nombre: "Contrato y firmas" },
  { clave: "modificacion", nombre: "Modificaciones" },
  { clave: "observacion", nombre: "Inconsistencias" },
];

function describirEvento(evento) {
  const a = evento.args;
  const n = a.idModificacion !== undefined ? `N.° ${a.idModificacion}` : "";
  switch (evento.eventName) {
    case "ObraRegistrada":
      return { texto: `Se registró la obra ${a.codigo} con sus responsables`, categoria: "contrato" };
    case "NotarizacionVinculada":
      return { texto: "Se habilitó el registro del contrato de la obra", categoria: "contrato" };
    case "VerificacionVinculada":
      return { texto: "Se habilitó el registro de las modificaciones de la obra", categoria: "contrato" };
    case "ContratoRegistrado":
      return {
        texto: `Se registró el contrato por ${aSoles(a.montoOriginal)} y ${a.plazoOriginal} días`,
        categoria: "contrato",
      };
    case "ContratoAnulado":
      return { texto: "Se anuló un registro de contrato que aún no tenía firmas", categoria: "contrato" };
    case "ContratoFirmado":
      return {
        texto: `Firmó el contrato el ${PERFILES[["", "Representante", "Residente", "Supervisor"][Number(a.rol)]].nombre.toLowerCase()}`,
        categoria: "contrato",
        tono: "firma",
      };
    case "ContratoVigente":
      return { texto: "El contrato quedó vigente con las tres firmas", categoria: "contrato", tono: "exito" };
    case "ModificacionPresentada":
      return {
        texto: `Se presentó la modificación ${n}: ${TIPO_MODIFICACION[Number(a.tipo)].nombre.toLowerCase()}`,
        categoria: "modificacion",
      };
    case "AutorizacionRegistrada":
      return {
        texto: `Se registró la autorización de ${TIPO_AUTORIZACION[Number(a.tipo)].nombre.toLowerCase()} para la modificación ${n}`,
        categoria: "modificacion",
      };
    case "ModificacionValida":
      return { texto: `La modificación ${n} fue aprobada`, categoria: "modificacion", tono: "exito" };
    case "InconsistenciaRegistrada":
      return {
        texto: `La modificación ${n} quedó observada: ${INCONSISTENCIA[Number(a.motivo)].titulo.toLowerCase()}`,
        categoria: "observacion",
        tono: "alerta",
      };
    default:
      return { texto: evento.eventName, categoria: "contrato" };
  }
}

/** Valor de una celda CSV, entre comillas si hace falta. */
function celda(valor) {
  const texto = String(valor);
  return /[",\n;]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

/** Bitácora de auditoría: cada evento con su fecha, su autor y su constancia en la cadena. */
function Historial({ obra }) {
  const [eventos, setEventos] = useState(null);
  const [filtro, setFiltro] = useState("todo");

  useEffect(() => {
    setEventos(null);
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
  const quien = (evento) => nombres[evento.args.autor.toLowerCase()] ?? "cuenta sin nombre registrado";
  const descritos = (eventos ?? []).map((evento) => ({ evento, ...describirEvento(evento) }));
  const visibles = descritos.filter(({ categoria }) => filtro === "todo" || categoria === filtro);
  const observadas = descritos.filter(({ categoria }) => categoria === "observacion").length;

  function exportar() {
    const filas = [
      ["fecha", "bloque", "transaccion", "evento", "descripcion", "autor", "cuenta"],
      ...descritos.map(({ evento, texto }) => [
        new Date(Number(evento.args.fecha) * 1000).toISOString(),
        evento.blockNumber,
        evento.transactionHash,
        evento.eventName,
        texto,
        quien(evento),
        evento.args.autor,
      ]),
    ];
    const contenido = "﻿" + filas.map((fila) => fila.map(celda).join(",")).join("\r\n");
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob([contenido], { type: "text/csv;charset=utf-8" }));
    enlace.download = `historial-${obra.codigo}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-historial">
      <div className="tarjeta-encabezado">
        <div>
          <h2 id="titulo-historial">Historia de la obra</h2>
          <p className="subtitulo">
            Todo lo que se registró, en orden, con el bloque donde quedó sellado. Nada de esta lista puede borrarse ni
            modificarse.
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
        <>
          <div className="barra-herramientas">
            <div className="filtros" role="group" aria-label="Filtrar la historia">
              {CATEGORIAS.map((categoria) => (
                <button
                  key={categoria.clave}
                  type="button"
                  className={`filtro${filtro === categoria.clave ? " filtro-activo" : ""}`}
                  aria-pressed={filtro === categoria.clave}
                  onClick={() => setFiltro(categoria.clave)}
                >
                  {categoria.nombre}
                  <span className="filtro-cuenta">
                    {categoria.clave === "todo"
                      ? descritos.length
                      : descritos.filter((d) => d.categoria === categoria.clave).length}
                  </span>
                </button>
              ))}
            </div>
            <button type="button" className="boton boton-secundario boton-pequeno" onClick={exportar}>
              Exportar a CSV
            </button>
          </div>
          {visibles.length === 0 ? (
            <p className="subtitulo">No hay registros de este tipo.</p>
          ) : (
            <ol className="linea-tiempo">
              {visibles.map(({ evento, texto, tono }) => (
                <li
                  key={`${evento.transactionHash}-${evento.index}`}
                  className={`hito${tono ? ` hito-${tono}` : ""}`}
                >
                  <span className="hito-punto" aria-hidden="true" />
                  <div className="hito-cuerpo">
                    <span className="hito-fecha">{aFecha(evento.args.fecha)}</span>
                    <p>{tono === "alerta" ? <strong>{texto}</strong> : texto}</p>
                    <span className="hito-quien">Por: {quien(evento)}</span>
                    <span className="hito-sello">
                      Bloque N.° {evento.blockNumber} · <code title={evento.transactionHash}>{abreviar(evento.transactionHash)}</code>{" "}
                      <Copiar valor={evento.transactionHash} />
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
