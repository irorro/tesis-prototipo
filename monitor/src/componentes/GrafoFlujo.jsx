// Grafo en capas: actores → contratos → resultados. El grosor de cada conexión depende de cuántas
// transacciones pasaron por ella, y cada transacción nueva viaja como un pulso por su recorrido.
import { useEffect, useState } from "react";
import { ACTORES, COLOR_RESULTADO, CONTRATOS, RESULTADOS } from "../red.js";

const ANCHO = 960;
const NODO = { ancho: 196, alto: 48 };
const COLUMNA = { actores: 16, contratos: 382, resultados: 748 };
const DURACION = 1700;

const filas = (cantidad, alto) => {
  const espacio = 66;
  const inicio = (alto - (cantidad - 1) * espacio - NODO.alto) / 2;
  return Array.from({ length: cantidad }, (_, i) => inicio + i * espacio);
};

const ALTO = 420;
const Y_ACTOR = filas(ACTORES.length, ALTO);
const Y_CONTRATO = filas(CONTRATOS.length, ALTO);
const Y_RESULTADO = filas(RESULTADOS.length, ALTO);

const posicion = {
  actor: (clave) => {
    const i = ACTORES.findIndex((a) => a.clave === clave);
    return { x: COLUMNA.actores + NODO.ancho, y: Y_ACTOR[i] + NODO.alto / 2 };
  },
  contratoEntrada: (clave) => {
    const i = CONTRATOS.findIndex((c) => c.clave === clave);
    return { x: COLUMNA.contratos, y: Y_CONTRATO[i] + NODO.alto / 2 };
  },
  contratoSalida: (clave) => {
    const i = CONTRATOS.findIndex((c) => c.clave === clave);
    return { x: COLUMNA.contratos + NODO.ancho, y: Y_CONTRATO[i] + NODO.alto / 2 };
  },
  resultado: (clave) => {
    const i = RESULTADOS.findIndex((r) => r.clave === clave);
    return { x: COLUMNA.resultados, y: Y_RESULTADO[i] + NODO.alto / 2 };
  },
};

const curva = (a, b) =>
  `M ${a.x} ${a.y} C ${a.x + 90} ${a.y}, ${b.x - 90} ${b.y}, ${b.x} ${b.y}`;

function puntoEnCurva(a, b, t) {
  const p1 = { x: a.x + 90, y: a.y };
  const p2 = { x: b.x - 90, y: b.y };
  const u = 1 - t;
  return {
    x: u ** 3 * a.x + 3 * u ** 2 * t * p1.x + 3 * u * t ** 2 * p2.x + t ** 3 * b.x,
    y: u ** 3 * a.y + 3 * u ** 2 * t * p1.y + 3 * u * t ** 2 * p2.y + t ** 3 * b.y,
  };
}

/** Posición de un pulso: primero de actor a contrato y luego de contrato a resultado. */
function puntoDelPulso(pulso, avance) {
  if (avance < 0.5) {
    return puntoEnCurva(posicion.actor(pulso.actor), posicion.contratoEntrada(pulso.contrato), avance * 2);
  }
  return puntoEnCurva(
    posicion.contratoSalida(pulso.contrato),
    posicion.resultado(pulso.resultado),
    (avance - 0.5) * 2,
  );
}

export function GrafoFlujo({ transacciones, pulsos }) {
  const [ahora, setAhora] = useState(() => performance.now());

  // Anima solo mientras haya pulsos en curso.
  useEffect(() => {
    if (pulsos.length === 0) {
      return undefined;
    }
    let cuadro;
    const avanzar = () => {
      setAhora(performance.now());
      cuadro = requestAnimationFrame(avanzar);
    };
    cuadro = requestAnimationFrame(avanzar);
    return () => cancelAnimationFrame(cuadro);
  }, [pulsos]);

  const validas = transacciones.filter((tx) => tx.contrato);
  const conteo = (filtro) => validas.filter(filtro).length;
  const conexionesEntrada = [];
  const conexionesSalida = [];
  for (const actor of ACTORES) {
    for (const contrato of CONTRATOS) {
      const n = conteo((tx) => tx.actor === actor.clave && tx.contrato === contrato.clave);
      if (n > 0) {
        conexionesEntrada.push({ actor: actor.clave, contrato: contrato.clave, n });
      }
    }
  }
  for (const contrato of CONTRATOS) {
    for (const resultado of RESULTADOS) {
      const n = conteo((tx) => tx.contrato === contrato.clave && tx.resultado === resultado.clave);
      if (n > 0) {
        conexionesSalida.push({ contrato: contrato.clave, resultado: resultado.clave, n });
      }
    }
  }
  const grosor = (n) => 1 + Math.log2(n + 1) * 1.6;

  const activos = pulsos
    .map((pulso) => ({ ...pulso, avance: (ahora - pulso.inicio) / DURACION }))
    .filter((pulso) => pulso.avance >= 0 && pulso.avance <= 1);
  const encendidos = new Set(
    activos.flatMap((p) => [
      p.avance < 0.5 ? `actor-${p.actor}` : null,
      p.avance > 0.35 && p.avance < 0.65 ? `contrato-${p.contrato}` : null,
      p.avance > 0.85 ? `resultado-${p.resultado}` : null,
    ]),
  );

  const nodo = (id, x, y, titulo, detalle, cantidad, color) => {
    const encendido = encendidos.has(id);
    return (
      <g key={id}>
        <rect
          x={x}
          y={y}
          width={NODO.ancho}
          height={NODO.alto}
          fill={encendido ? "#393939" : "#262626"}
          stroke={encendido ? color : "#525252"}
          strokeWidth={encendido ? 2 : 1}
        />
        <rect x={x} y={y} width={4} height={NODO.alto} fill={color} />
        <text x={x + 14} y={y + 20} fill="#f4f4f4" fontSize="13" fontWeight="600">
          {titulo}
        </text>
        <text x={x + 14} y={y + 37} fill="#8d8d8d" fontSize="11">
          {detalle}
        </text>
        <text x={x + NODO.ancho - 10} y={y + 29} fill="#c6c6c6" fontSize="13" textAnchor="end" className="mono">
          {cantidad}
        </text>
      </g>
    );
  };

  return (
    <div className="grafo">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label="Flujo de transacciones de los actores a los contratos y sus resultados">
        <text x={COLUMNA.actores} y={14} fill="#8d8d8d" fontSize="11" letterSpacing="0.06em">ACTORES (CUENTAS)</text>
        <text x={COLUMNA.contratos} y={14} fill="#8d8d8d" fontSize="11" letterSpacing="0.06em">CONTRATOS INTELIGENTES</text>
        <text x={COLUMNA.resultados} y={14} fill="#8d8d8d" fontSize="11" letterSpacing="0.06em">RESULTADO REGISTRADO</text>

        {conexionesEntrada.map(({ actor, contrato, n }) => (
          <path
            key={`e-${actor}-${contrato}`}
            d={curva(posicion.actor(actor), posicion.contratoEntrada(contrato))}
            fill="none"
            stroke="#4589ff"
            strokeOpacity="0.35"
            strokeWidth={grosor(n)}
          />
        ))}
        {conexionesSalida.map(({ contrato, resultado, n }) => (
          <path
            key={`s-${contrato}-${resultado}`}
            d={curva(posicion.contratoSalida(contrato), posicion.resultado(resultado))}
            fill="none"
            stroke={COLOR_RESULTADO[resultado]}
            strokeOpacity="0.35"
            strokeWidth={grosor(n)}
          />
        ))}

        {ACTORES.map((actor, i) =>
          nodo(
            `actor-${actor.clave}`,
            COLUMNA.actores,
            Y_ACTOR[i],
            actor.nombre,
            actor.clave === "OrganoControl" ? "Solo consulta: no transacciona" : "Firma con su cuenta",
            conteo((tx) => tx.actor === actor.clave),
            "#4589ff",
          ),
        )}
        {CONTRATOS.map((contrato, i) =>
          nodo(
            `contrato-${contrato.clave}`,
            COLUMNA.contratos,
            Y_CONTRATO[i],
            contrato.nombre,
            contrato.capa,
            conteo((tx) => tx.contrato === contrato.clave),
            contrato.clave === "ControlAcceso" ? "#4589ff" : "#08bdba",
          ),
        )}
        {RESULTADOS.map((resultado, i) =>
          nodo(
            `resultado-${resultado.clave}`,
            COLUMNA.resultados,
            Y_RESULTADO[i],
            resultado.nombre,
            "Evento en la cadena",
            conteo((tx) => tx.resultado === resultado.clave),
            resultado.color,
          ),
        )}

        {activos.map((pulso) => {
          const { x, y } = puntoDelPulso(pulso, pulso.avance);
          const color = COLOR_RESULTADO[pulso.resultado];
          return (
            <g key={pulso.id}>
              <circle cx={x} cy={y} r={11} fill={color} opacity="0.18" />
              <circle cx={x} cy={y} r={5} fill={color} />
            </g>
          );
        })}
      </svg>
      <div className="leyenda">
        {RESULTADOS.map((resultado) => (
          <span key={resultado.clave}>
            <i style={{ background: resultado.color }} />
            {resultado.nombre}
          </span>
        ))}
      </div>
    </div>
  );
}

export const DURACION_PULSO = DURACION;
