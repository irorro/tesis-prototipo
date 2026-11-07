import { useCallback, useEffect, useState } from "react";
import { guardarDocumento, revisarDocumento, urlDocumento } from "../api.js";
import {
  ESTADO_CONTRATO,
  ESTADO_MODIFICACION,
  INCONSISTENCIA,
  TIPO_AUTORIZACION,
  TIPO_MODIFICACION,
  aCentimos,
  aFecha,
  aSoles,
  abreviar,
  contrato,
  enviar,
} from "../cadena.js";
import { Campo, Mensaje, useAccion } from "./Accion.jsx";

/** Vista de una obra para el representante, el residente o el supervisor. */
export function PanelObra({ obra, cuenta, rol }) {
  const [datos, setDatos] = useState(null);

  const cargar = useCallback(async () => {
    const notarizacion = await contrato("NotarizacionObra", obra.notarizacion);
    const verificacion = await contrato("VerificacionObra", obra.verificacion);
    const estado = Number(await notarizacion.estado());
    const firmantes = await Promise.all(
      obra.actores.map(async (actor) => ({
        ...actor,
        firmo: await notarizacion.haFirmado(actor.cuenta),
      })),
    );
    let registro = null;
    let modificaciones = [];
    let vigentes = null;
    if (estado !== 0) {
      registro = await notarizacion.obtenerContrato();
    }
    if (estado === 2) {
      const total = Number(await verificacion.totalModificaciones());
      modificaciones = await Promise.all(
        Array.from({ length: total }, async (_, indice) => {
          const id = indice + 1;
          const modificacion = await verificacion.obtenerModificacion(id);
          const autorizaciones = await Promise.all(
            [0, 1, 2].map((tipo) => verificacion.hashAutorizacion(id, tipo)),
          );
          return { id, modificacion, autorizaciones };
        }),
      );
      vigentes = {
        monto: await verificacion.montoVigente(),
        plazo: await verificacion.plazoVigente(),
        liquidada: await verificacion.obraLiquidada(),
        liquidacionPendiente: await verificacion.liquidacionPendiente(),
      };
    }
    setDatos({
      estado,
      registro,
      firmantes,
      totalFirmas: Number(await notarizacion.totalFirmas()),
      yaFirmo: await notarizacion.haFirmado(cuenta),
      modificaciones,
      vigentes,
    });
  }, [obra, cuenta]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const [ejecutar, estadoAccion] = useAccion(cargar);

  if (datos === null) {
    return <p>Cargando la obra…</p>;
  }

  const firmaConRevision = (hash, accion) => async () => {
    const revision = await revisarDocumento(hash);
    if (!revision.coincide) {
      throw new Error(
        "El documento del repositorio no coincide con el hash registrado: no se firma.",
      );
    }
    await accion(revision.hashCalculado);
  };

  return (
    <section className="tarjeta">
      <h2>
        {obra.codigo} <span className="etiqueta">{rol}</span>
        {obra.ficticio && <span className="etiqueta etiqueta-aviso">Datos ficticios</span>}
      </h2>
      <p className="detalle">
        {obra.descripcion} · {obra.contratista}
      </p>

      <h3>Contrato</h3>
      <dl className="datos">
        <dt>Estado</dt>
        <dd>{ESTADO_CONTRATO[datos.estado]}</dd>
        {datos.registro && (
          <>
            <dt>Monto original</dt>
            <dd>{aSoles(datos.registro.montoOriginal)}</dd>
            <dt>Plazo original</dt>
            <dd>{String(datos.registro.plazoOriginal)} días</dd>
            <dt>Documento</dt>
            <dd>
              <a href={urlDocumento(datos.registro.hashDocumento)}>
                {abreviar(datos.registro.hashDocumento)}
              </a>
            </dd>
          </>
        )}
        <dt>Firmas</dt>
        <dd>
          {datos.firmantes.map((firmante) => (
            <span key={firmante.cuenta} className={firmante.firmo ? "firma firma-hecha" : "firma"}>
              {firmante.rol}: {firmante.firmo ? "firmó" : "pendiente"}
            </span>
          ))}
        </dd>
      </dl>

      {rol === "Residente" && datos.estado === 0 && (
        <FormularioContrato
          alEnviar={(archivo, monto, plazo) =>
            ejecutar("Registrando el contrato", async () => {
              const hash = await guardarDocumento(archivo, obra.codigo, "contrato");
              const notarizacion = await contrato("NotarizacionObra", obra.notarizacion, cuenta);
              await enviar(notarizacion.registrarContrato(hash, aCentimos(monto), BigInt(plazo)));
            })
          }
          ocupado={estadoAccion.ocupado}
        />
      )}

      {datos.estado === 1 && (
        <div className="acciones">
          {!datos.yaFirmo && (
            <button
              disabled={estadoAccion.ocupado}
              onClick={() =>
                ejecutar(
                  "Revisando el documento y firmando",
                  firmaConRevision(datos.registro.hashDocumento, async (hash) => {
                    const notarizacion = await contrato("NotarizacionObra", obra.notarizacion, cuenta);
                    await enviar(notarizacion.firmarContrato(hash));
                  }),
                )
              }
            >
              Revisar y firmar el contrato
            </button>
          )}
          {rol === "Residente" && datos.totalFirmas === 0 && (
            <button
              className="secundario"
              disabled={estadoAccion.ocupado}
              onClick={() =>
                ejecutar("Anulando el registro", async () => {
                  const notarizacion = await contrato("NotarizacionObra", obra.notarizacion, cuenta);
                  await enviar(notarizacion.anularRegistroPendiente());
                })
              }
            >
              Anular el registro (sin firmas)
            </button>
          )}
        </div>
      )}

      {datos.estado === 2 && (
        <>
          <h3>Modificaciones</h3>
          <dl className="datos">
            <dt>Monto vigente</dt>
            <dd>{aSoles(datos.vigentes.monto)}</dd>
            <dt>Plazo vigente</dt>
            <dd>{String(datos.vigentes.plazo)} días</dd>
            <dt>Liquidación</dt>
            <dd>
              {datos.vigentes.liquidada
                ? "Registrada: la obra está liquidada"
                : datos.vigentes.liquidacionPendiente
                  ? "Presentada, a la espera del supervisor"
                  : "Aún no presentada"}
            </dd>
          </dl>
          <TablaModificaciones
            modificaciones={datos.modificaciones}
            rol={rol}
            ocupado={estadoAccion.ocupado}
            alValidar={(id, hash) =>
              ejecutar(
                `Revisando y validando la modificación ${id}`,
                firmaConRevision(hash, async (hashRevisado) => {
                  const verificacion = await contrato("VerificacionObra", obra.verificacion, cuenta);
                  await enviar(verificacion.validarModificacion(id, hashRevisado));
                }),
              )
            }
            alAutorizar={(id, tipo, archivo) =>
              ejecutar(`Registrando la autorización del adicional ${id}`, async () => {
                const hash = await guardarDocumento(archivo, obra.codigo, "autorizacion");
                const verificacion = await contrato("VerificacionObra", obra.verificacion, cuenta);
                await enviar(verificacion.registrarAutorizacion(id, tipo, hash));
              })
            }
          />
          {rol === "Residente" && !datos.vigentes.liquidada && (
            <FormularioModificacion
              ocupado={estadoAccion.ocupado}
              alEnviar={(tipo, archivo, valores) =>
                ejecutar(`Presentando: ${TIPO_MODIFICACION[tipo]}`, async () => {
                  const nombres = ["adicional", "deductivo", "ampliacion", "liquidacion"];
                  const hash = await guardarDocumento(archivo, obra.codigo, nombres[tipo]);
                  const verificacion = await contrato("VerificacionObra", obra.verificacion, cuenta);
                  if (tipo === 0) {
                    await enviar(verificacion.presentarAdicional(hash, aCentimos(valores.monto)));
                  } else if (tipo === 1) {
                    await enviar(
                      verificacion.presentarDeductivo(
                        hash,
                        aCentimos(valores.monto),
                        BigInt(valores.idAdicional),
                      ),
                    );
                  } else if (tipo === 2) {
                    await enviar(
                      verificacion.presentarAmpliacion(
                        hash,
                        BigInt(valores.dias),
                        BigInt(valores.plazoTotal),
                      ),
                    );
                  } else {
                    await enviar(verificacion.presentarLiquidacion(hash, aCentimos(valores.monto)));
                  }
                })
              }
            />
          )}
        </>
      )}
      <Mensaje estado={estadoAccion} />
    </section>
  );
}

function FormularioContrato({ alEnviar, ocupado }) {
  const [archivo, setArchivo] = useState(null);
  const [monto, setMonto] = useState("");
  const [plazo, setPlazo] = useState("");
  return (
    <form
      className="formulario"
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(archivo, monto, plazo);
      }}
    >
      <h3>Registrar el contrato firmado</h3>
      <Campo etiqueta="Documento del contrato">
        <input type="file" required onChange={(e) => setArchivo(e.target.files[0])} />
      </Campo>
      <Campo etiqueta="Monto contratado (S/)">
        <input required inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} />
      </Campo>
      <Campo etiqueta="Plazo (días)">
        <input required type="number" min="1" value={plazo} onChange={(e) => setPlazo(e.target.value)} />
      </Campo>
      <button disabled={ocupado}>Calcular el hash y registrar</button>
    </form>
  );
}

function FormularioModificacion({ alEnviar, ocupado }) {
  const [tipo, setTipo] = useState(0);
  const [archivo, setArchivo] = useState(null);
  const [valores, setValores] = useState({ monto: "", idAdicional: "", dias: "", plazoTotal: "" });
  const cambiar = (campo) => (e) => setValores({ ...valores, [campo]: e.target.value });
  return (
    <form
      className="formulario"
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(tipo, archivo, valores);
      }}
    >
      <h3>Presentar una modificación</h3>
      <Campo etiqueta="Tipo">
        <select value={tipo} onChange={(e) => setTipo(Number(e.target.value))}>
          {TIPO_MODIFICACION.map((nombre, indice) => (
            <option key={nombre} value={indice}>
              {nombre}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Documento de sustento">
        <input type="file" required onChange={(e) => setArchivo(e.target.files[0])} />
      </Campo>
      {tipo !== 2 && (
        <Campo etiqueta="Monto (S/)">
          <input required inputMode="decimal" value={valores.monto} onChange={cambiar("monto")} />
        </Campo>
      )}
      {tipo === 1 && (
        <Campo etiqueta="N.° del adicional que reduce">
          <input required type="number" min="1" value={valores.idAdicional} onChange={cambiar("idAdicional")} />
        </Campo>
      )}
      {tipo === 2 && (
        <>
          <Campo etiqueta="Días de ampliación">
            <input required type="number" min="1" value={valores.dias} onChange={cambiar("dias")} />
          </Campo>
          <Campo etiqueta="Nuevo plazo total (días)">
            <input required type="number" min="1" value={valores.plazoTotal} onChange={cambiar("plazoTotal")} />
          </Campo>
        </>
      )}
      <button disabled={ocupado}>Calcular el hash y presentar</button>
    </form>
  );
}

function TablaModificaciones({ modificaciones, rol, ocupado, alValidar, alAutorizar }) {
  if (modificaciones.length === 0) {
    return <p className="detalle">Todavía no hay modificaciones.</p>;
  }
  return (
    <div className="tabla-contenedor">
      <table>
        <thead>
          <tr>
            <th>N.°</th>
            <th>Tipo</th>
            <th>Monto o plazo</th>
            <th>Estado</th>
            <th>Autorizaciones</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
          {modificaciones.map(({ id, modificacion, autorizaciones }) => {
            const tipo = Number(modificacion.tipo);
            const estado = Number(modificacion.estado);
            const pendiente = estado === 0;
            return (
              <tr key={id}>
                <td>{id}</td>
                <td>
                  {TIPO_MODIFICACION[tipo]}
                  {tipo === 1 && ` del N.° ${modificacion.idAdicional}`}
                </td>
                <td>
                  {tipo === 2
                    ? `${modificacion.dias} días → ${modificacion.plazoDeclarado} días`
                    : aSoles(modificacion.monto)}
                  {tipo === 0 && !pendiente && (
                    <span className="detalle"> · acumulado {Number(modificacion.porcentajeAcumuladoBps) / 100} %</span>
                  )}
                </td>
                <td className={estado === 2 ? "inconsistente" : estado === 1 ? "valida" : ""}>
                  {ESTADO_MODIFICACION[estado]}
                  {estado === 2 && <div>{INCONSISTENCIA[Number(modificacion.inconsistencia)]}</div>}
                  {!pendiente && <div className="detalle">{aFecha(modificacion.fechaEvaluacion)}</div>}
                </td>
                <td>
                  {tipo === 0
                    ? autorizaciones
                        .map((hash, indice) => (hash !== "0x" + "0".repeat(64) ? TIPO_AUTORIZACION[indice].split(" (")[0] : null))
                        .filter(Boolean)
                        .join(", ") || "Ninguna"
                    : "—"}
                </td>
                <td>
                  {pendiente && rol === "Supervisor" && (
                    <button disabled={ocupado} onClick={() => alValidar(id, modificacion.hashDocumento)}>
                      Revisar y validar
                    </button>
                  )}
                  {pendiente && rol === "Representante" && tipo === 0 && (
                    <FormularioAutorizacion id={id} ocupado={ocupado} alEnviar={alAutorizar} />
                  )}
                  <a className="enlace-documento" href={urlDocumento(modificacion.hashDocumento)}>
                    Documento
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function FormularioAutorizacion({ id, ocupado, alEnviar }) {
  const [tipo, setTipo] = useState(0);
  const [archivo, setArchivo] = useState(null);
  return (
    <form
      className="formulario-linea"
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(id, tipo, archivo);
      }}
    >
      <select value={tipo} onChange={(e) => setTipo(Number(e.target.value))} aria-label="Tipo de autorización">
        {TIPO_AUTORIZACION.map((nombre, indice) => (
          <option key={nombre} value={indice}>
            {nombre}
          </option>
        ))}
      </select>
      <input type="file" required aria-label="Documento de la autorización" onChange={(e) => setArchivo(e.target.files[0])} />
      <button disabled={ocupado}>Registrar autorización</button>
    </form>
  );
}
