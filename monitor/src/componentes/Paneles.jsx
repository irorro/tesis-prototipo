// Indicadores, cinta de operaciones, cadena de bloques, actividad por bloque y detalle de un bloque.
import { useEffect, useRef } from "react";
import { COLOR_RESULTADO, RESULTADOS, abreviar } from "../red.js";

const hora = (segundos) =>
  new Date(Number(segundos) * 1000).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const nombreResultado = Object.fromEntries(RESULTADOS.map((r) => [r.clave, r.nombre]));

export function Indicadores({ bloques, transacciones, obras, enlaces }) {
  const gas = transacciones.reduce((suma, tx) => suma + tx.gas, 0n);
  const observaciones = transacciones.filter((tx) => tx.resultado === "observacion").length;
  const aprobaciones = transacciones.filter((tx) => tx.resultado === "aprobacion").length;
  const ultimo = bloques.at(-1);
  const integra = enlaces.verificados === enlaces.total;
  const items = [
    { etiqueta: "Bloque actual", valor: ultimo ? `#${ultimo.numero}` : "—", detalle: ultimo ? `a las ${hora(ultimo.fecha)}` : "" },
    { etiqueta: "Transacciones", valor: transacciones.length, detalle: `en ${bloques.length} bloques` },
    { etiqueta: "Obras registradas", valor: obras, detalle: "con su par de contratos" },
    { etiqueta: "Aprobaciones", valor: aprobaciones, detalle: "contratos y modificaciones", color: "var(--exito)" },
    { etiqueta: "Observaciones", valor: observaciones, detalle: "inconsistencias inmutables", color: observaciones ? "var(--error)" : undefined },
    { etiqueta: "Gas consumido", valor: Number(gas).toLocaleString("es-PE"), detalle: "sin criptomoneda real" },
    {
      etiqueta: "Integridad de la cadena",
      valor: integra ? "Íntegra" : "Alterada",
      detalle: `${enlaces.verificados} de ${enlaces.total} enlaces verificados`,
      color: integra ? "var(--exito)" : "var(--error)",
    },
  ];
  return (
    <section className="indicadores" aria-label="Indicadores de la red">
      {items.map((item) => (
        <div className="indicador" key={item.etiqueta}>
          <span className="indicador-etiqueta">{item.etiqueta}</span>
          <span className="indicador-valor" style={{ color: item.color }}>
            {item.valor}
          </span>
          <span className="indicador-detalle">{item.detalle}</span>
        </div>
      ))}
    </section>
  );
}

export function Cinta({ entradas, nuevas }) {
  if (entradas.length === 0) {
    return <p className="vacio">Aún no hay transacciones.</p>;
  }
  return (
    <ol className="cinta" aria-label="Transacciones más recientes">
      {entradas.map(({ tx, bloque }) => (
        <li key={tx.hash} className={nuevas.has(tx.hash) ? "cinta-nueva" : ""}>
          <span className="cinta-barra" style={{ background: COLOR_RESULTADO[tx.resultado] }} />
          <div>
            <div className="cinta-linea">
              <span className="cinta-funcion">{tx.funcion}</span>
              <span className="mono cinta-detalle">#{bloque.numero} · {hora(bloque.fecha)}</span>
            </div>
            <div className="cinta-linea">
              <span className="cinta-detalle">
                {tx.persona}
                {tx.obra ? ` · ${tx.obra}` : ""}
              </span>
              <span className="cinta-detalle" style={{ color: COLOR_RESULTADO[tx.resultado] }}>
                {nombreResultado[tx.resultado]}
              </span>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function CadenaBloques({ bloques, elegido, alElegir, nuevos }) {
  const contenedor = useRef(null);

  useEffect(() => {
    const elemento = contenedor.current;
    if (elemento) {
      elemento.scrollLeft = elemento.scrollWidth;
    }
  }, [bloques.length]);

  return (
    <div className="cadena" ref={contenedor} role="list" aria-label="Cadena de bloques">
      {bloques.map((bloque, i) => {
        const anterior = bloques[i - 1];
        const enlazado = !anterior || bloque.padre === anterior.hash;
        const principal = bloque.transacciones[0]?.resultado;
        return (
          <div key={bloque.hash} style={{ display: "contents" }} role="listitem">
            {anterior && (
              <span className={`enlace${enlazado ? "" : " enlace-roto"}`} title="El bloque guarda la huella del anterior">
                {enlazado ? "✓" : "✕"}
              </span>
            )}
            <button
              type="button"
              className={`bloque${elegido === bloque.numero ? " bloque-elegido" : ""}${nuevos.has(bloque.hash) ? " bloque-nuevo" : ""}`}
              style={{ borderTopColor: principal ? COLOR_RESULTADO[principal] : undefined }}
              onClick={() => alElegir(bloque.numero)}
            >
              <span className="bloque-numero">Bloque #{bloque.numero}</span>
              <span className="mono">Huella {abreviar(bloque.hash, 8, 4)}</span>
              <span className="mono">Anterior {abreviar(bloque.padre, 8, 4)}</span>
              <span>
                {bloque.transacciones.length} tx · {hora(bloque.fecha)}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function Actividad({ bloques }) {
  const ultimos = bloques.slice(-40);
  const maximo = Math.max(1, ...ultimos.map((b) => Number(b.gas)));
  const ancho = 600;
  const alto = 170;
  const barra = ancho / Math.max(ultimos.length, 1);
  return (
    <div className="actividad">
      <svg viewBox={`0 0 ${ancho} ${alto + 22}`} role="img" aria-label="Gas consumido por bloque en los últimos bloques">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1="0" x2={ancho} y1={alto - alto * f} y2={alto - alto * f} stroke="#393939" strokeWidth="1" />
        ))}
        {ultimos.map((bloque, i) => {
          const h = (Number(bloque.gas) / maximo) * (alto - 6);
          const color = COLOR_RESULTADO[bloque.transacciones[0]?.resultado] ?? "#525252";
          return (
            <g key={bloque.hash}>
              <rect x={i * barra + 1} y={alto - h} width={Math.max(barra - 2, 1)} height={h} fill={color} opacity="0.85">
                <title>{`Bloque #${bloque.numero}: ${Number(bloque.gas).toLocaleString("es-PE")} de gas`}</title>
              </rect>
            </g>
          );
        })}
        {ultimos.length > 0 && (
          <>
            <text x="0" y={alto + 16} fill="#8d8d8d" fontSize="11" className="mono">
              #{ultimos[0].numero}
            </text>
            <text x={ancho} y={alto + 16} fill="#8d8d8d" fontSize="11" textAnchor="end" className="mono">
              #{ultimos.at(-1).numero}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

export function DetalleBloque({ bloque, anterior }) {
  if (!bloque) {
    return <p className="vacio">Elija un bloque de la cadena para ver su contenido.</p>;
  }
  const enlazado = !anterior || bloque.padre === anterior.hash;
  return (
    <div className="detalle">
      <dl>
        <dt>Bloque</dt>
        <dd>#{bloque.numero}</dd>
        <dt>Fecha</dt>
        <dd>{new Date(Number(bloque.fecha) * 1000).toLocaleString("es-PE")}</dd>
        <dt>Huella</dt>
        <dd className="mono">{bloque.hash}</dd>
        <dt>Huella anterior</dt>
        <dd className="mono">{bloque.padre}</dd>
        <dt>Enlace</dt>
        <dd style={{ color: enlazado ? "var(--exito)" : "var(--error)" }}>
          {anterior
            ? enlazado
              ? `✓ Coincide con la huella del bloque #${anterior.numero}`
              : `✕ No coincide con el bloque #${anterior.numero}`
            : "Bloque inicial de la red"}
        </dd>
        <dt>Gas</dt>
        <dd>{Number(bloque.gas).toLocaleString("es-PE")}</dd>
      </dl>
      {bloque.transacciones.length === 0 ? (
        <p className="vacio">Este bloque no tiene transacciones.</p>
      ) : (
        <ul>
          {bloque.transacciones.map((tx) => (
            <li key={tx.hash} style={{ borderLeftColor: COLOR_RESULTADO[tx.resultado] }}>
              <p>
                <strong>{tx.funcion}</strong> · {tx.persona}
              </p>
              {tx.eventos.map((evento, i) => (
                <p key={i}>{evento.texto}</p>
              ))}
              <p className="mono">Transacción {abreviar(tx.hash, 10, 6)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
