// Vista de una obra para el representante, el residente o el supervisor.
import { useCallback, useEffect, useState } from "react";
import { registrarConDocumento, revisarDocumento, urlDocumento } from "../api.js";
import { leerConstancias } from "../consultas.js";
import {
  SIN_AUTORIZACION,
  aCentimos,
  aFecha,
  aSoles,
  contrato,
  enviar,
} from "../cadena.js";
import {
  ESTADO_CONTRATO,
  ESTADO_MODIFICACION,
  INCONSISTENCIA,
  PERFILES,
  TIPO_AUTORIZACION,
  TIPO_MODIFICACION,
} from "../textos.js";
import {
  Campo,
  CampoArchivo,
  Constancia,
  Dato,
  DetalleTecnico,
  Glosario,
  Insignia,
  Mensaje,
  useAccion,
} from "./ui.jsx";

async function cargarObra(obra, cuenta) {
  const notarizacion = await contrato("NotarizacionObra", obra.notarizacion);
  const verificacion = await contrato("VerificacionObra", obra.verificacion);
  const estado = Number(await notarizacion.estado());
  const firmantes = await Promise.all(
    ["Residente", "Supervisor", "Representante"].map(async (rol) => {
      const actor = obra.actores.find((item) => item.rol === rol);
      const fecha = await notarizacion.fechaFirma(actor.cuenta);
      return { ...actor, fecha };
    }),
  );
  const datos = {
    estado,
    registro: estado === 0 ? null : await notarizacion.obtenerContrato(),
    firmantes,
    yaFirmo: (await notarizacion.fechaFirma(cuenta)) !== 0n,
    modificaciones: [],
    vigentes: null,
    constancias: estado === 0 ? null : await leerConstancias(obra),
  };
  if (estado === 2) {
    const total = Number(await verificacion.totalModificaciones());
    datos.modificaciones = await Promise.all(
      Array.from({ length: total }, async (_, indice) => {
        const id = indice + 1;
        return {
          id,
          modificacion: await verificacion.obtenerModificacion(id),
          autorizaciones: await Promise.all(
            [0, 1, 2].map((tipo) => verificacion.hashAutorizacion(id, tipo)),
          ),
        };
      }),
    );
    datos.vigentes = {
      monto: await verificacion.montoVigente(),
      plazo: await verificacion.plazoVigente(),
      adicionales: await verificacion.totalAdicionalesValidos(),
      deductivos: await verificacion.totalDeductivosValidos(),
      liquidada: await verificacion.obraLiquidada(),
      liquidacionPendiente: await verificacion.liquidacionPendiente(),
    };
  }
  return datos;
}

/** Lo que le toca hacer ahora a la persona, según su papel y el estado de la obra. */
function tareasPendientes(datos, rol) {
  const tareas = [];
  const enRevision = datos.modificaciones.filter(({ modificacion }) => modificacion.estado === 0n);
  if (rol === "Residente" && datos.estado === 0) {
    tareas.push({ texto: "Registre el contrato firmado de la obra.", destino: "#registrar-contrato" });
  }
  if (datos.estado === 1 && !datos.yaFirmo) {
    tareas.push({ texto: "Revise y firme el contrato registrado.", destino: "#contrato" });
  }
  if (rol === "Supervisor" && enRevision.length > 0) {
    tareas.push({
      texto: `${enRevision.length === 1 ? "Hay 1 modificación" : `Hay ${enRevision.length} modificaciones`} esperando su validación.`,
      destino: "#modificaciones",
    });
  }
  if (rol === "Representante") {
    const adicionales = enRevision.filter(({ modificacion }) => modificacion.tipo === 0n);
    if (adicionales.length > 0) {
      tareas.push({
        texto: `${adicionales.length === 1 ? "Hay 1 adicional" : `Hay ${adicionales.length} adicionales`} en revisión que pueden necesitar su autorización.`,
        destino: "#modificaciones",
      });
    }
  }
  if (rol === "Residente" && datos.estado === 2 && !datos.vigentes.liquidada) {
    tareas.push({
      texto: "Puede presentar adicionales, deductivos, ampliaciones de plazo o la liquidación final.",
      destino: "#presentar",
    });
  }
  return tareas;
}

export function PanelObra({ obra, cuenta, rol }) {
  const [datos, setDatos] = useState(null);
  const cargar = useCallback(async () => setDatos(await cargarObra(obra, cuenta)), [obra, cuenta]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const [ejecutar, estadoAccion] = useAccion(cargar);
  const [zona, setZona] = useState("contrato");
  // El resultado se muestra junto a la sección donde se hizo la acción.
  const enContrato = (...argumentos) => {
    setZona("contrato");
    ejecutar(...argumentos);
  };
  const enModificaciones = (...argumentos) => {
    setZona("modificaciones");
    ejecutar(...argumentos);
  };

  if (datos === null) {
    return <p role="status">Cargando la obra…</p>;
  }

  /** Antes de firmar o validar, revisa que el archivo del repositorio sea el registrado. */
  const conRevision = (hash, accion) => async () => {
    const revision = await revisarDocumento(hash);
    if (!revision.coincide) {
      throw new Error(
        "El documento guardado no coincide con el que se registró: pudo ser alterado. No se firmó.",
      );
    }
    await accion(revision.hashCalculado);
  };

  const tareas = tareasPendientes(datos, rol);

  return (
    <>
      <section className="tarjeta" aria-labelledby="titulo-obra">
        <div className="tarjeta-encabezado">
          <div>
            <h2 id="titulo-obra">{obra.descripcion}</h2>
            <p className="subtitulo">
              Obra {obra.codigo} · {obra.entidad} · Contratista: {obra.contratista}
            </p>
          </div>
          <div className="acciones">
            <Insignia tipo="obra">{PERFILES[rol].nombre}</Insignia>
            {obra.ficticio && <Insignia>Datos de ejemplo</Insignia>}
          </div>
        </div>
        <Etapas datos={datos} />
      </section>

      <section className="tareas" aria-labelledby="titulo-tareas">
        <h2 id="titulo-tareas">Lo que le toca hacer</h2>
        {tareas.length === 0 ? (
          <p>No tiene tareas pendientes en esta obra por ahora.</p>
        ) : (
          <ul>
            {tareas.map((tarea) => (
              <li key={tarea.texto}>
                <span>{tarea.texto}</span>
                <a className="boton boton-secundario" href={tarea.destino}>
                  Ir
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="tarjeta" id="contrato" aria-labelledby="titulo-contrato">
        <div className="tarjeta-encabezado">
          <h2 id="titulo-contrato">Contrato de la obra</h2>
          <Insignia tipo={["neutra", "info", "exito"][datos.estado]}>
            {ESTADO_CONTRATO[datos.estado]}
          </Insignia>
        </div>
        {datos.registro ? (
          <dl className="rejilla-datos">
            <Dato etiqueta="Monto contratado" destacado>
              {aSoles(datos.registro.montoOriginal)}
            </Dato>
            <Dato etiqueta="Plazo contratado" destacado>
              {String(datos.registro.plazoOriginal)} días
            </Dato>
            <Dato etiqueta="Registrado el">{aFecha(datos.registro.fechaRegistro)}</Dato>
            <Dato etiqueta="Vigente desde">
              {datos.estado === 2 ? aFecha(datos.registro.fechaVigencia) : "Aún sin las tres firmas"}
            </Dato>
          </dl>
        ) : (
          <p className="subtitulo">El residente todavía no ha registrado el contrato firmado.</p>
        )}
        <div>
          <h3>Firmas</h3>
          <p className="subtitulo">El contrato queda vigente cuando firman las tres personas.</p>
        </div>
        <ul className="firmas">
          {datos.firmantes.map((firmante) => (
            <li className="firma" key={firmante.cuenta}>
              <strong>{firmante.nombre}</strong>
              <span className="subtitulo">{PERFILES[firmante.rol].nombre}</span>
              {firmante.fecha !== 0n ? (
                <Insignia tipo="exito">Firmó el {aFecha(firmante.fecha)}</Insignia>
              ) : (
                <Insignia>Firma pendiente</Insignia>
              )}
              {firmante.fecha !== 0n && datos.constancias?.firmas[firmante.cuenta] && (
                <span className="firma-sello">
                  Firma sellada en el bloque N.° {datos.constancias.firmas[firmante.cuenta].bloque}
                </span>
              )}
            </li>
          ))}
        </ul>
        {datos.registro && (
          <div className="acciones">
            <a className="boton boton-secundario" href={urlDocumento(datos.registro.hashDocumento)}>
              Descargar el contrato
            </a>
            {datos.estado === 1 && !datos.yaFirmo && (
              <button
                className="boton"
                disabled={estadoAccion.ocupado}
                onClick={() =>
                  enContrato(
                    "Revisando el documento y firmando",
                    "Firmó el contrato. El documento revisado coincide con el registrado.",
                    conRevision(datos.registro.hashDocumento, async (hash) => {
                      const notarizacion = await contrato("NotarizacionObra", obra.notarizacion, cuenta);
                      await enviar(notarizacion.firmarContrato(hash));
                    }),
                  )
                }
              >
                Revisar y firmar el contrato
              </button>
            )}
            {rol === "Residente" && datos.estado === 1 && datos.firmantes.every((f) => f.fecha === 0n) && (
              <button
                className="boton boton-peligro"
                disabled={estadoAccion.ocupado}
                onClick={() => {
                  if (window.confirm("¿Anular el registro del contrato? Podrá registrarlo de nuevo con el documento correcto.")) {
                    enContrato("Anulando el registro", "Registro anulado. Ya puede registrar el contrato correcto.", async () => {
                      const notarizacion = await contrato("NotarizacionObra", obra.notarizacion, cuenta);
                      await enviar(notarizacion.anularRegistroPendiente());
                    });
                  }
                }}
              >
                Anular el registro
              </button>
            )}
          </div>
        )}
        {datos.registro && (
          <Constancia
            titulo="Contrato sellado en la cadena"
            sello={datos.constancias?.documentos[datos.registro.hashDocumento]}
          />
        )}
        {datos.registro && (
          <DetalleTecnico etiqueta="Ver la huella digital del contrato" valor={datos.registro.hashDocumento} />
        )}
        {rol === "Residente" && datos.estado === 0 && (
          <FormularioContrato
            ocupado={estadoAccion.ocupado}
            alEnviar={(archivo, monto, plazo) =>
              enContrato(
                "Registrando el contrato",
                "Contrato registrado. Ahora deben firmarlo usted, el supervisor y el representante.",
                async () => {
                  const montoCentimos = aCentimos(monto);
                  const notarizacion = await contrato("NotarizacionObra", obra.notarizacion, cuenta);
                  await registrarConDocumento(archivo, obra.codigo, "contrato", notarizacion.registrarContrato, (hash) => [
                    hash,
                    montoCentimos,
                    BigInt(plazo),
                  ]);
                },
              )
            }
          />
        )}
        {zona === "contrato" && <Mensaje estado={estadoAccion} />}
      </section>

      {datos.estado === 2 && (
        <section className="tarjeta" id="modificaciones" aria-labelledby="titulo-modificaciones">
          <div className="tarjeta-encabezado">
            <h2 id="titulo-modificaciones">Modificaciones del contrato</h2>
            <Insignia tipo={datos.vigentes.liquidada ? "exito" : "neutra"}>
              {datos.vigentes.liquidada
                ? "Obra liquidada"
                : datos.vigentes.liquidacionPendiente
                  ? "Liquidación en revisión"
                  : "Obra en ejecución"}
            </Insignia>
          </div>
          <dl className="rejilla-datos">
            <Dato etiqueta="Monto vigente" destacado>
              {aSoles(datos.vigentes.monto)}
            </Dato>
            <Dato etiqueta="Plazo vigente" destacado>
              {String(datos.vigentes.plazo)} días
            </Dato>
          </dl>
          <Medidor
            montoOriginal={datos.registro.montoOriginal}
            adicionales={datos.vigentes.adicionales}
            deductivos={datos.vigentes.deductivos}
          />
          <ListaModificaciones
            modificaciones={datos.modificaciones}
            constancias={datos.constancias}
            rol={rol}
            ocupado={estadoAccion.ocupado}
            alValidar={(id, hash) =>
              enModificaciones(
                `Revisando el documento de la modificación N.° ${id}`,
                `Modificación N.° ${id} evaluada. Su resultado aparece en la lista.`,
                conRevision(hash, async (hashRevisado) => {
                  const verificacion = await contrato("VerificacionObra", obra.verificacion, cuenta);
                  await enviar(verificacion.validarModificacion(id, hashRevisado));
                }),
              )
            }
            alAutorizar={(id, tipo, archivo) =>
              enModificaciones(
                `Registrando la autorización del adicional N.° ${id}`,
                `Autorización registrada para el adicional N.° ${id}.`,
                async () => {
                  const verificacion = await contrato("VerificacionObra", obra.verificacion, cuenta);
                  await registrarConDocumento(archivo, obra.codigo, "autorizacion", verificacion.registrarAutorizacion, (hash) => [
                    id,
                    tipo,
                    hash,
                  ]);
                },
              )
            }
          />
          {rol === "Residente" && !datos.vigentes.liquidada && (
            <FormularioModificacion
              montoVigente={datos.vigentes.monto}
              plazoVigente={datos.vigentes.plazo}
              adicionalesAprobados={datos.modificaciones.filter(
                ({ modificacion }) => modificacion.tipo === 0n && modificacion.estado === 1n,
              )}
              ocupado={estadoAccion.ocupado}
              alEnviar={(tipo, archivo, valores) =>
                enModificaciones(
                  `Presentando: ${TIPO_MODIFICACION[tipo].nombre.toLowerCase()}`,
                  "Presentada. Queda en revisión hasta que el supervisor la valide.",
                  async () => {
                    const montos = tipo === 2 ? null : aCentimos(valores.monto);
                    const nombres = ["adicional", "deductivo", "ampliacion", "liquidacion"];
                    const verificacion = await contrato("VerificacionObra", obra.verificacion, cuenta);
                    const [funcion, argumentos] = [
                      [verificacion.presentarAdicional, (hash) => [hash, montos]],
                      [verificacion.presentarDeductivo, (hash) => [hash, montos, BigInt(valores.idAdicional)]],
                      [
                        verificacion.presentarAmpliacion,
                        (hash) => [hash, BigInt(valores.dias), BigInt(valores.plazoTotal)],
                      ],
                      [verificacion.presentarLiquidacion, (hash) => [hash, montos]],
                    ][tipo];
                    await registrarConDocumento(archivo, obra.codigo, nombres[tipo], funcion, argumentos);
                  },
                )
              }
            />
          )}
          {zona === "modificaciones" && <Mensaje estado={estadoAccion} />}
        </section>
      )}
      <Glosario />
    </>
  );
}

function Etapas({ datos }) {
  const firmas = datos.firmantes.filter((firmante) => firmante.fecha !== 0n).length;
  const etapas = [
    { nombre: "Registro del contrato", detalle: datos.estado > 0 ? "Hecho" : "Pendiente", hecha: datos.estado > 0 },
    { nombre: "Firmas", detalle: `${firmas} de 3`, hecha: datos.estado === 2 },
    {
      nombre: "Ejecución y modificaciones",
      detalle: datos.estado === 2 ? `${datos.modificaciones.length} registradas` : "Requiere las 3 firmas",
      hecha: Boolean(datos.vigentes?.liquidada),
    },
    {
      nombre: "Liquidación",
      detalle: datos.vigentes?.liquidada ? "Registrada" : "Pendiente",
      hecha: Boolean(datos.vigentes?.liquidada),
    },
  ];
  const actual = etapas.findIndex((etapa) => !etapa.hecha);
  return (
    <ol className="etapas" aria-label="Etapas del contrato">
      {etapas.map((etapa, indice) => (
        <li
          key={etapa.nombre}
          className={`etapa${etapa.hecha ? " etapa-hecha" : ""}${indice === actual ? " etapa-actual" : ""}`}
          aria-current={indice === actual ? "step" : undefined}
        >
          <strong>
            {indice + 1}. {etapa.nombre}
          </strong>
          <span>{etapa.hecha ? `✓ ${etapa.detalle}` : etapa.detalle}</span>
        </li>
      ))}
    </ol>
  );
}

/** Porcentaje de adicionales aprobados frente a los tramos de la Ley N.° 32069. */
function Medidor({ montoOriginal, adicionales, deductivos }) {
  const puntosBasicos = Number(((adicionales - deductivos) * 10_000n) / montoOriginal);
  const porcentaje = puntosBasicos / 100;
  const escala = 60;
  const posicion = (valor) => `${(Math.min(valor, escala) / escala) * 100}%`;
  return (
    <div className="medidor">
      <div className="tarjeta-encabezado">
        <h3>Adicionales aprobados frente a los límites legales</h3>
        <strong>{porcentaje.toLocaleString("es-PE")} % del monto original</strong>
      </div>
      <div
        className="medidor-barra"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={50}
        aria-valuenow={porcentaje}
        aria-label="Porcentaje de adicionales aprobados"
      >
        <div
          className={`medidor-relleno${porcentaje > 50 ? " medidor-relleno-alerta" : ""}`}
          style={{ width: posicion(porcentaje) }}
        />
        {[15, 30, 50].map((limite) => (
          <span key={limite} className="medidor-marca" style={{ left: posicion(limite) }} />
        ))}
      </div>
      <div className="medidor-escala" aria-hidden="true">
        <span style={{ left: "0%", transform: "none" }}>0 %</span>
        <span style={{ left: posicion(15) }}>15 %</span>
        <span style={{ left: posicion(30) }}>30 %</span>
        <span style={{ left: posicion(50) }}>50 % límite</span>
      </div>
      <p className="subtitulo">
        Hasta el 15 % autoriza la gestión administrativa; hasta el 30 %, el titular de la entidad; hasta el 50 %,
        además la Contraloría. Más del 50 % no está permitido.
      </p>
    </div>
  );
}

function ListaModificaciones({ modificaciones, constancias, rol, ocupado, alValidar, alAutorizar }) {
  if (modificaciones.length === 0) {
    return <p className="subtitulo">Todavía no se ha presentado ninguna modificación.</p>;
  }
  const clases = ["modificacion-revision", "modificacion-aprobada", "modificacion-observada"];
  return (
    <ul className="modificaciones" aria-label="Lista de modificaciones">
      {modificaciones.map(({ id, modificacion, autorizaciones }) => {
        const tipo = Number(modificacion.tipo);
        const estado = Number(modificacion.estado);
        const motivo = INCONSISTENCIA[Number(modificacion.inconsistencia)];
        const autorizadas = autorizaciones
          .map((hash, indice) => (hash !== SIN_AUTORIZACION ? TIPO_AUTORIZACION[indice].nombre : null))
          .filter(Boolean);
        return (
          <li key={id} className={`modificacion ${clases[estado]}`}>
            <div className="modificacion-cabecera">
              <h3>
                N.° {id} · {TIPO_MODIFICACION[tipo].nombre}
                {tipo === 1 && ` del adicional N.° ${modificacion.idAdicional}`}
              </h3>
              <Insignia tipo={["info", "exito", "error"][estado]}>{ESTADO_MODIFICACION[estado]}</Insignia>
            </div>
            <div className="modificacion-datos">
              <span>
                {tipo === 2
                  ? `${modificacion.dias} días más; plazo total declarado: ${modificacion.plazoDeclarado} días`
                  : `Monto: ${aSoles(modificacion.monto)}`}
              </span>
              {tipo === 0 && estado !== 0 && (
                <span>Acumulado: {Number(modificacion.porcentajeAcumuladoBps) / 100} %</span>
              )}
              {tipo === 0 && <span>Autorizaciones: {autorizadas.join(", ") || "ninguna"}</span>}
              <span>Presentada: {aFecha(modificacion.fechaPresentacion)}</span>
              {estado !== 0 && <span>Evaluada: {aFecha(modificacion.fechaEvaluacion)}</span>}
            </div>
            <div className="constancias">
              <Constancia titulo="Presentación sellada" sello={constancias?.presentadas[id]} />
              <Constancia
                titulo={estado === 2 ? "Inconsistencia sellada" : "Aprobación sellada"}
                sello={constancias?.evaluadas[id]}
              />
            </div>
            {estado === 2 && motivo && (
              <p className="explicacion">
                <strong>{motivo.titulo}.</strong> {motivo.explicacion}
              </p>
            )}
            <div className="acciones">
              <a className="boton boton-secundario boton-pequeno" href={urlDocumento(modificacion.hashDocumento)}>
                Descargar documento
              </a>
              {estado === 0 && rol === "Supervisor" && (
                <button className="boton" disabled={ocupado} onClick={() => alValidar(id, modificacion.hashDocumento)}>
                  Revisar y validar
                </button>
              )}
            </div>
            {estado === 0 && rol === "Representante" && tipo === 0 && (
              <FormularioAutorizacion id={id} ocupado={ocupado} alEnviar={alAutorizar} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function FormularioContrato({ alEnviar, ocupado }) {
  const [archivo, setArchivo] = useState(null);
  const [monto, setMonto] = useState("");
  const [plazo, setPlazo] = useState("");
  return (
    <form
      className="formulario"
      id="registrar-contrato"
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(archivo, monto, plazo);
      }}
    >
      <h3>Registrar el contrato firmado</h3>
      <p className="subtitulo">
        El documento se guarda aparte; en el registro solo queda su huella digital, junto con el monto y el plazo.
      </p>
      <CampoArchivo etiqueta="Documento del contrato" archivo={archivo} alElegir={setArchivo} ayuda="PDF u otro formato." />
      <div className="campos">
        <Campo etiqueta="Monto contratado (S/)" ayuda="En soles. Por ejemplo: 2500000.00">
          <input required inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} />
        </Campo>
        <Campo etiqueta="Plazo de ejecución (días)">
          <input required type="number" min="1" value={plazo} onChange={(e) => setPlazo(e.target.value)} />
        </Campo>
      </div>
      <div className="acciones">
        <button className="boton" disabled={ocupado}>
          Registrar el contrato
        </button>
      </div>
    </form>
  );
}

function FormularioModificacion({ montoVigente, plazoVigente, adicionalesAprobados, ocupado, alEnviar }) {
  const [tipo, setTipo] = useState(0);
  const [archivo, setArchivo] = useState(null);
  const [valores, setValores] = useState({ monto: "", idAdicional: "", dias: "", plazoTotal: "" });
  const cambiar = (campo) => (e) => setValores({ ...valores, [campo]: e.target.value });
  const plazoSugerido = valores.dias ? Number(plazoVigente) + Number(valores.dias) : null;

  return (
    <form
      className="formulario"
      id="presentar"
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(tipo, archivo, valores);
      }}
    >
      <h3>Presentar una modificación</h3>
      <Campo etiqueta="¿Qué desea presentar?" ayuda={TIPO_MODIFICACION[tipo].ayuda}>
        <select value={tipo} onChange={(e) => setTipo(Number(e.target.value))}>
          {TIPO_MODIFICACION.map(({ nombre }, indice) => (
            <option key={nombre} value={indice}>
              {nombre}
            </option>
          ))}
        </select>
      </Campo>
      <CampoArchivo etiqueta="Documento que lo sustenta" archivo={archivo} alElegir={setArchivo} />
      <div className="campos">
        {tipo !== 2 && (
          <Campo
            etiqueta="Monto (S/)"
            ayuda={tipo === 3 ? `Debe coincidir con el monto vigente: ${aSoles(montoVigente)}.` : "En soles."}
          >
            <input required inputMode="decimal" value={valores.monto} onChange={cambiar("monto")} />
          </Campo>
        )}
        {tipo === 1 && (
          <Campo etiqueta="Adicional que reduce" ayuda="Solo se pueden reducir adicionales aprobados.">
            <select required value={valores.idAdicional} onChange={cambiar("idAdicional")}>
              <option value="">Elegir adicional</option>
              {adicionalesAprobados.map(({ id, modificacion }) => (
                <option key={id} value={id}>
                  N.° {id} · {aSoles(modificacion.monto)}
                </option>
              ))}
            </select>
          </Campo>
        )}
        {tipo === 2 && (
          <>
            <Campo etiqueta="Días de ampliación">
              <input required type="number" min="1" value={valores.dias} onChange={cambiar("dias")} />
            </Campo>
            <Campo
              etiqueta="Nuevo plazo total (días)"
              ayuda={`Plazo vigente: ${plazoVigente} días.${plazoSugerido ? ` Con esta ampliación: ${plazoSugerido} días.` : ""}`}
            >
              <input required type="number" min="1" value={valores.plazoTotal} onChange={cambiar("plazoTotal")} />
            </Campo>
          </>
        )}
      </div>
      <div className="acciones">
        <button className="boton" disabled={ocupado}>
          Presentar
        </button>
      </div>
    </form>
  );
}

function FormularioAutorizacion({ id, ocupado, alEnviar }) {
  const [tipo, setTipo] = useState(0);
  const [archivo, setArchivo] = useState(null);
  return (
    <form
      className="formulario"
      onSubmit={(evento) => {
        evento.preventDefault();
        alEnviar(id, tipo, archivo);
      }}
    >
      <h3>Registrar una autorización para este adicional</h3>
      <Campo etiqueta="Tipo de autorización" ayuda={`Corresponde a adicionales que suman ${TIPO_AUTORIZACION[tipo].tramo}.`}>
        <select value={tipo} onChange={(e) => setTipo(Number(e.target.value))}>
          {TIPO_AUTORIZACION.map(({ nombre }, indice) => (
            <option key={nombre} value={indice}>
              {nombre}
            </option>
          ))}
        </select>
      </Campo>
      <CampoArchivo etiqueta="Resolución de autorización" archivo={archivo} alElegir={setArchivo} />
      <div className="acciones">
        <button className="boton" disabled={ocupado}>
          Registrar la autorización
        </button>
      </div>
    </form>
  );
}
