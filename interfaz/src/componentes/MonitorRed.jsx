// Página "Red en vivo": muestra cómo fluye cada operación hacia la cadena de bloques, en tiempo real.
import { useEffect, useMemo, useState } from "react";
import { listarObras } from "../api.js";
import { abreviar, despliegue, proveedor } from "../cadena.js";
import {
  CAPAS,
  CON_DOCUMENTO,
  NOMBRE_CONTRATO,
  REVISA_DOCUMENTO,
  contratosConocidos,
  leerBloque,
} from "../monitor.js";
import { PERFILES } from "../textos.js";
import { Insignia } from "./ui.jsx";

/** Cantidad de bloques recientes que se conservan en pantalla. */
const VENTANA = 40;
const INTERVALO_MS = 1000;

function hora(segundos) {
  return new Date(Number(segundos) * 1000).toLocaleTimeString("es-PE");
}

function formatoGas(valor) {
  return Number(valor).toLocaleString("es-PE");
}

/** Lee los bloques recientes y sigue la red: cada segundo agrega los bloques nuevos. */
function useCadena() {
  const [bloques, setBloques] = useState([]);
  const [obras, setObras] = useState([]);
  const [ultimoEnVivo, setUltimoEnVivo] = useState(null);
  const [lectura, setLectura] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    let ultimo = -1;
    let ocupado = false;

    async function actualizar() {
      if (ocupado) {
        return;
      }
      ocupado = true;
      try {
        const actual = await proveedor.getBlockNumber();
        if (actual > ultimo) {
          const listaObras = await listarObras();
          const conocidos = contratosConocidos(listaObras);
          const leidos = [];
          for (let numero = Math.max(ultimo + 1, actual - VENTANA + 1, 0); numero <= actual; numero++) {
            leidos.push(await leerBloque(numero, conocidos));
          }
          if (!activo) {
            return;
          }
          const enVivo = ultimo >= 0;
          ultimo = actual;
          setObras(listaObras);
          setBloques((previos) => [...previos, ...leidos].slice(-VENTANA));
          if (enVivo) {
            setUltimoEnVivo(actual);
          }
        }
        if (activo) {
          setLectura(new Date());
          setError("");
        }
      } catch {
        if (activo) {
          setError("No se pudo leer la red. Verifique que el nodo esté en funcionamiento.");
        }
      } finally {
        ocupado = false;
      }
    }

    actualizar();
    const intervalo = setInterval(actualizar, INTERVALO_MS);
    return () => {
      activo = false;
      clearInterval(intervalo);
    };
  }, []);

  return { bloques, obras, ultimoEnVivo, lectura, error };
}

export function MonitorRed({ actores }) {
  const { bloques, obras, ultimoEnVivo, lectura, error } = useCadena();
  const [seleccion, setSeleccion] = useState(null);

  const nombres = useMemo(
    () =>
      new Map([
        [despliegue.administrador.toLowerCase(), "Administración del sistema"],
        ...actores.map((actor) => [actor.cuenta, actor.nombre]),
      ]),
    [actores],
  );
  const nombreDe = (cuenta) => nombres.get(cuenta) ?? `Cuenta ${abreviar(cuenta)}`;

  const operaciones = bloques.flatMap((bloque) => bloque.operaciones.map((operacion) => ({ ...operacion, bloque })));
  const ultima = operaciones.at(-1);
  const enlacesRotos = bloques.filter((bloque, indice) => indice > 0 && bloque.anterior !== bloques[indice - 1].hash);
  const aprobadas = operaciones.filter((operacion) => operacion.resultado === "Aprobada").length;
  const observadas = operaciones.filter((operacion) => operacion.resultado === "Observada").length;
  const bloqueVisto = bloques.find((bloque) => bloque.numero === seleccion) ?? bloques.at(-1);

  return (
    <>
      <section className="tarjeta" aria-labelledby="titulo-red">
        <div className="tarjeta-encabezado">
          <div>
            <h2 id="titulo-red">Red en vivo</h2>
            <p className="subtitulo">
              Cómo cada operación del prototipo pasa por sus capas y queda guardada en la cadena de bloques. Se actualiza
              sola cada segundo.
            </p>
          </div>
          <span className={`en-vivo${error ? " en-vivo-detenido" : ""}`} role="status">
            <span className="en-vivo-punto" aria-hidden="true" />
            {error ? "Sin conexión" : `En vivo · ${lectura ? lectura.toLocaleTimeString("es-PE") : "conectando"}`}
          </span>
        </div>
        {error && (
          <div className="mensaje mensaje-error" role="alert">
            {error}
          </div>
        )}
        <dl className="indicadores">
          <Indicador etiqueta="Altura de la cadena" valor={bloques.at(-1)?.numero ?? "—"} detalle="bloques registrados" />
          <Indicador etiqueta="Operaciones" valor={operaciones.length} detalle={`en los últimos ${bloques.length} bloques`} />
          <Indicador etiqueta="Obras registradas" valor={obras.length} detalle="cada una con su par de contratos" />
          <Indicador etiqueta="Modificaciones aprobadas" valor={aprobadas} detalle="en los bloques mostrados" tono="exito" />
          <Indicador etiqueta="Observadas" valor={observadas} detalle="quedan para el órgano de control" tono={observadas ? "error" : ""} />
          <Indicador
            etiqueta="Integridad de la cadena"
            valor={enlacesRotos.length === 0 ? "Íntegra" : "Alterada"}
            detalle={`${Math.max(bloques.length - 1, 0)} enlaces comprobados`}
            tono={enlacesRotos.length === 0 ? "exito" : "error"}
          />
        </dl>
      </section>

      <section className="tarjeta" aria-labelledby="titulo-cadena">
        <div>
          <h2 id="titulo-cadena">La cadena de bloques</h2>
          <p className="subtitulo">
            Cada bloque guarda la huella del bloque anterior. Si alguien cambiara un bloque, su huella cambiaría y el
            enlace con el siguiente se rompería. Elija un bloque para ver su contenido.
          </p>
        </div>
        <ol className="cadena" aria-label="Últimos bloques">
          {bloques.slice(-5).map((bloque, indice, visibles) => (
            <li key={bloque.numero} className="cadena-eslabon">
              {indice > 0 && (
                <span
                  className={`cadena-enlace${bloque.anterior === visibles[indice - 1].hash ? "" : " cadena-enlace-roto"}`}
                  aria-hidden="true"
                >
                  →
                </span>
              )}
              <button
                type="button"
                className={`bloque${bloque.numero === bloqueVisto?.numero ? " bloque-elegido" : ""}${bloque.numero === ultimoEnVivo ? " bloque-nuevo" : ""}`}
                onClick={() => setSeleccion(bloque.numero)}
                aria-pressed={bloque.numero === bloqueVisto?.numero}
              >
                <span className="bloque-numero">Bloque {bloque.numero}</span>
                <span className="bloque-dato">{hora(bloque.fecha)}</span>
                <span className="bloque-dato">
                  {bloque.operaciones.length} {bloque.operaciones.length === 1 ? "operación" : "operaciones"}
                </span>
                <span className="bloque-huella">
                  Huella <code>{abreviar(bloque.hash)}</code>
                </span>
                <span className="bloque-huella bloque-anterior">
                  Anterior <code>{abreviar(bloque.anterior)}</code>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      {ultima && <FlujoOperacion operacion={ultima} persona={nombreDe(ultima.de)} />}

      <section className="tarjeta" aria-labelledby="titulo-actividad">
        <div className="tarjeta-encabezado">
          <h2 id="titulo-actividad">Actividad</h2>
          <span className="subtitulo">Operaciones por bloque</span>
        </div>
        <Grafico bloques={bloques} alElegir={setSeleccion} elegido={bloqueVisto?.numero} />
        <div className="tabla-contenedor">
          <table className="tabla-actividad">
            <caption className="visualmente-oculto">Últimas operaciones registradas en la cadena</caption>
            <thead>
              <tr>
                <th scope="col">Hora</th>
                <th scope="col">Bloque</th>
                <th scope="col">Quién</th>
                <th scope="col">Operación</th>
                <th scope="col">Capa</th>
                <th scope="col">Resultado</th>
                <th scope="col">Gas</th>
              </tr>
            </thead>
            <tbody>
              {operaciones
                .slice(-25)
                .reverse()
                .map((operacion) => (
                  <tr key={operacion.hash} className={operacion.bloque.numero === ultimoEnVivo ? "fila-nueva" : ""}>
                    <td>{hora(operacion.bloque.fecha)}</td>
                    <td>
                      <button type="button" className="enlace" onClick={() => setSeleccion(operacion.bloque.numero)}>
                        {operacion.bloque.numero}
                      </button>
                    </td>
                    <td>{nombreDe(operacion.de)}</td>
                    <td>{operacion.eventos.at(-1)?.texto ?? operacion.texto}</td>
                    <td>
                      {operacion.contrato ? (
                        <span className={`capa capa-${CAPAS[operacion.contrato].clase}`}>{CAPAS[operacion.contrato].nombre}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {operacion.resultado ? (
                        <Insignia tipo={operacion.resultado === "Observada" ? "error" : "exito"}>{operacion.resultado}</Insignia>
                      ) : (
                        <span className="subtitulo">Registrada</span>
                      )}
                    </td>
                    <td className="numero">{formatoGas(operacion.gas)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <p className="subtitulo">
          Las operaciones que un contrato rechaza no llegan a la cadena: no aparecen aquí. El gas mide el trabajo de
          cómputo de cada operación; en esta red local no tiene costo.
        </p>
      </section>

      {bloqueVisto && <DetalleBloque bloque={bloqueVisto} anterior={bloques.find((b) => b.numero === bloqueVisto.numero - 1)} nombreDe={nombreDe} />}
    </>
  );
}

function Indicador({ etiqueta, valor, detalle, tono = "" }) {
  return (
    <div className={`indicador${tono ? ` indicador-${tono}` : ""}`}>
      <dt>{etiqueta}</dt>
      <dd>
        <strong>{valor}</strong>
        <span>{detalle}</span>
      </dd>
    </div>
  );
}

/** Recorrido de la última operación por las capas del prototipo (apartado 3.2.5 de la tesis). */
function FlujoOperacion({ operacion, persona }) {
  const conDocumento = CON_DOCUMENTO.has(operacion.funcion);
  const revisa = REVISA_DOCUMENTO.has(operacion.funcion);
  const supervision = operacion.contrato === "ControlAcceso";
  const resultado = operacion.eventos.at(-1)?.texto ?? operacion.texto;
  const pasos = [
    {
      capa: "neutra",
      titulo: "Interfaz web",
      texto: conDocumento
        ? "Calcula la huella del documento en el navegador"
        : revisa
          ? "Recalcula la huella del documento antes de firmar"
          : "Prepara la operación",
      activo: true,
    },
    {
      capa: "fuera",
      titulo: "Repositorio de documentos",
      texto: conDocumento ? "Guarda el archivo fuera de la cadena" : revisa ? "Entrega el archivo para revisarlo" : "No interviene",
      activo: conDocumento || revisa,
    },
    {
      capa: "supervision",
      titulo: "Control de acceso",
      texto: supervision ? "Comprueba que actúa el administrador" : `Comprueba el papel de ${persona} en la obra`,
      activo: Boolean(operacion.contrato),
    },
    {
      capa: operacion.resultado === "Observada" ? "alerta" : supervision ? "supervision" : "obra",
      titulo: operacion.contrato ? NOMBRE_CONTRATO[operacion.contrato] : "Contrato",
      texto: resultado,
      activo: true,
    },
    {
      capa: "cadena",
      titulo: `Bloque ${operacion.bloque.numero}`,
      texto: "Queda registrado y enlazado con el bloque anterior",
      activo: true,
    },
  ];

  return (
    <section className="tarjeta" aria-labelledby="titulo-flujo">
      <div className="tarjeta-encabezado">
        <div>
          <h2 id="titulo-flujo">Flujo de la última operación</h2>
          <p className="subtitulo">
            {persona} · {operacion.texto} · {hora(operacion.bloque.fecha)}
          </p>
        </div>
        {operacion.resultado && (
          <Insignia tipo={operacion.resultado === "Observada" ? "error" : "exito"}>{operacion.resultado}</Insignia>
        )}
      </div>
      <ol className="flujo" key={operacion.hash}>
        {pasos.map((paso, indice) => (
          <li
            key={paso.titulo}
            className={`flujo-paso flujo-${paso.capa}${paso.activo ? "" : " flujo-inactivo"}`}
            style={{ animationDelay: `${indice * 180}ms` }}
          >
            <span className="flujo-numero">{indice + 1}</span>
            <strong>{paso.titulo}</strong>
            <span>{paso.texto}</span>
          </li>
        ))}
      </ol>
      <div className="leyenda" aria-label="Leyenda de capas">
        <span className="capa capa-fuera">Fuera de la cadena</span>
        <span className="capa capa-supervision">Capa de supervisión</span>
        <span className="capa capa-obra">Capa por obra</span>
        <span className="capa capa-cadena">Cadena de bloques</span>
      </div>
    </section>
  );
}

/** Barras con la cantidad de operaciones de cada bloque, como un gráfico de actividad. */
function Grafico({ bloques, alElegir, elegido }) {
  const ancho = 680;
  const alto = 120;
  const maximo = Math.max(1, ...bloques.map((bloque) => bloque.operaciones.length));
  const paso = ancho / Math.max(bloques.length, 1);
  return (
    <svg className="grafico" viewBox={`0 0 ${ancho} ${alto + 20}`} role="img" aria-label="Operaciones por bloque en los últimos bloques">
      <line x1="0" y1={alto} x2={ancho} y2={alto} className="grafico-eje" />
      {bloques.map((bloque, indice) => {
        const altura = (bloque.operaciones.length / maximo) * (alto - 10);
        const observada = bloque.operaciones.some((operacion) => operacion.resultado === "Observada");
        return (
          <g key={bloque.numero} onClick={() => alElegir(bloque.numero)} className="grafico-barra-grupo">
            <title>{`Bloque ${bloque.numero}: ${bloque.operaciones.length} operaciones`}</title>
            <rect x={indice * paso} y="0" width={paso} height={alto} className="grafico-zona" />
            <rect
              x={indice * paso + paso * 0.2}
              y={alto - altura}
              width={paso * 0.6}
              height={altura}
              className={`grafico-barra${observada ? " grafico-barra-alerta" : ""}${bloque.numero === elegido ? " grafico-barra-elegida" : ""}`}
            />
          </g>
        );
      })}
      {bloques.length > 0 && (
        <>
          <text x="0" y={alto + 16} className="grafico-texto">
            Bloque {bloques[0].numero}
          </text>
          <text x={ancho} y={alto + 16} textAnchor="end" className="grafico-texto">
            Bloque {bloques.at(-1).numero}
          </text>
        </>
      )}
    </svg>
  );
}

function DetalleBloque({ bloque, anterior, nombreDe }) {
  return (
    <section className="tarjeta" aria-labelledby="titulo-detalle">
      <div className="tarjeta-encabezado">
        <h2 id="titulo-detalle">Contenido del bloque {bloque.numero}</h2>
        {anterior && (
          <Insignia tipo={bloque.anterior === anterior.hash ? "exito" : "error"}>
            {bloque.anterior === anterior.hash ? "Enlazado con el bloque anterior" : "Enlace roto"}
          </Insignia>
        )}
      </div>
      <dl className="rejilla-datos">
        <div className="dato">
          <dt>Fecha</dt>
          <dd>{new Date(Number(bloque.fecha) * 1000).toLocaleString("es-PE")}</dd>
        </div>
        <div className="dato">
          <dt>Operaciones</dt>
          <dd>{bloque.operaciones.length}</dd>
        </div>
        <div className="dato">
          <dt>Gas usado</dt>
          <dd>{formatoGas(bloque.gas)}</dd>
        </div>
      </dl>
      <dl className="rejilla-datos">
        <div className="dato">
          <dt>Huella de este bloque</dt>
          <dd>
            <code>{bloque.hash}</code>
          </dd>
        </div>
        <div className="dato">
          <dt>Huella del bloque anterior que guarda</dt>
          <dd>
            <code>{bloque.anterior}</code>
          </dd>
        </div>
      </dl>
      {bloque.operaciones.length === 0 ? (
        <p className="subtitulo">El bloque inicial de la red no contiene operaciones.</p>
      ) : (
        <ul className="modificaciones">
          {bloque.operaciones.map((operacion) => (
            <li key={operacion.hash} className={`modificacion ${operacion.resultado === "Observada" ? "modificacion-observada" : "modificacion-aprobada"}`}>
              <div className="modificacion-cabecera">
                <h3>{operacion.texto}</h3>
                {operacion.contrato && (
                  <span className={`capa capa-${CAPAS[operacion.contrato].clase}`}>{NOMBRE_CONTRATO[operacion.contrato]}</span>
                )}
              </div>
              <div className="modificacion-datos">
                <span>Por: {nombreDe(operacion.de)}</span>
                <span>Gas: {formatoGas(operacion.gas)}</span>
                <span>
                  Transacción <code>{abreviar(operacion.hash)}</code>
                </span>
              </div>
              {operacion.eventos.length > 0 && (
                <ul className="eventos">
                  {operacion.eventos.map((evento, indice) => (
                    <li key={indice} className={evento.alerta ? "evento-alerta" : ""}>
                      {evento.texto}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="subtitulo">
        Esta misma información respalda la historia de cada obra que consulta el {PERFILES.OrganoControl.nombre.toLowerCase()}.
      </p>
    </section>
  );
}
