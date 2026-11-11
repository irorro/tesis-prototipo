import { useEffect, useMemo, useRef, useState } from "react";
import { GrafoFlujo, DURACION_PULSO } from "./componentes/GrafoFlujo.jsx";
import { Actividad, CadenaBloques, Cinta, DetalleBloque, Indicadores } from "./componentes/Paneles.jsx";
import { despliegue, useCadena, verificarEnlaces } from "./red.js";

const PAUSA_ENTRE_PULSOS = 260;

export default function App() {
  const { bloques, conectado, sincronizado, obras } = useCadena();
  const [modo, setModo] = useState("vivo");
  const [cursor, setCursor] = useState(0);
  const [velocidad, setVelocidad] = useState(1);
  const [pausado, setPausado] = useState(false);
  const [elegido, setElegido] = useState(null);
  const [pulsos, setPulsos] = useState([]);
  const [nuevos, setNuevos] = useState(new Set());
  const mostrados = useRef(null);

  const visibles = modo === "vivo" ? bloques : bloques.slice(0, cursor);
  const transacciones = useMemo(() => visibles.flatMap((b) => b.transacciones), [visibles]);
  const enlaces = useMemo(() => verificarEnlaces(visibles), [visibles]);

  // Reproducción: muestra la historia bloque a bloque, desde el bloque 0.
  useEffect(() => {
    if (modo !== "repro" || pausado) {
      return undefined;
    }
    if (cursor >= bloques.length) {
      setPausado(true);
      return undefined;
    }
    const espera = Math.max(250, (300 + visibles.at(-1)?.transacciones.length * 300 || 600) / velocidad);
    const temporizador = setTimeout(() => setCursor((c) => c + 1), espera);
    return () => clearTimeout(temporizador);
  }, [modo, pausado, cursor, bloques.length, velocidad, visibles]);

  // Cada bloque que aparece lanza un pulso por transacción. La carga inicial no se anima.
  useEffect(() => {
    if (!sincronizado) {
      return;
    }
    const anteriores = mostrados.current;
    mostrados.current = visibles.length;
    if (anteriores === null || visibles.length <= anteriores) {
      return;
    }
    const recien = visibles.slice(anteriores);
    const ahora = performance.now();
    const nuevosPulsos = recien
      .flatMap((b) => b.transacciones)
      .filter((tx) => tx.contrato)
      .map((tx, i) => ({
        id: `${tx.hash}-${ahora}`,
        actor: tx.actor,
        contrato: tx.contrato,
        resultado: tx.resultado,
        inicio: ahora + (i * PAUSA_ENTRE_PULSOS) / velocidad,
      }));
    setPulsos((actuales) => [...actuales.filter((p) => p.inicio + DURACION_PULSO > ahora), ...nuevosPulsos]);
    setNuevos(new Set([...recien.map((b) => b.hash), ...recien.flatMap((b) => b.transacciones.map((tx) => tx.hash))]));
    setElegido(recien.at(-1).numero);
  }, [visibles, sincronizado, velocidad]);

  // Si la red se reinicia, el monitor vuelve a empezar.
  useEffect(() => {
    if (bloques.length === 0) {
      mostrados.current = null;
      setPulsos([]);
    }
  }, [bloques.length]);

  const reproducir = () => {
    mostrados.current = 0;
    setPulsos([]);
    setCursor(0);
    setPausado(false);
    setModo("repro");
  };
  const enVivo = () => {
    mostrados.current = bloques.length;
    setModo("vivo");
    setPausado(false);
  };

  const cinta = visibles
    .flatMap((bloque) => bloque.transacciones.map((tx) => ({ tx, bloque })))
    .slice(-60)
    .reverse();
  const bloqueElegido = visibles.find((b) => b.numero === elegido) ?? visibles.at(-1);
  const anterior = bloqueElegido ? visibles.find((b) => b.numero === bloqueElegido.numero - 1) : undefined;

  return (
    <>
      <header className="cabecera">
        <div className="cabecera-titulo">
          <div>
            <h1>Monitor de la red</h1>
            <p className="cabecera-detalle">
              Registro verificable de contratos de obra · red local {despliegue.chainId} · solo lectura
            </p>
          </div>
        </div>
        <div className="controles">
          <span className="estado" role="status">
            <span className={`punto${conectado ? " punto-vivo" : ""}`} />
            {!conectado
              ? "Sin conexión con el nodo"
              : modo === "vivo"
                ? "En vivo"
                : `Reproducción: bloque ${Math.max(cursor - 1, 0)} de ${bloques.length - 1}`}
          </span>
          <button className={`boton${modo === "vivo" ? " boton-activo" : ""}`} onClick={enVivo}>
            En vivo
          </button>
          <button className={`boton${modo === "repro" ? " boton-activo" : ""}`} onClick={reproducir}>
            Reproducir desde el bloque 0
          </button>
          {modo === "repro" && (
            <>
              <button className="boton" onClick={() => setPausado((p) => !p)}>
                {pausado ? "Continuar" : "Pausa"}
              </button>
              <select
                className="boton"
                value={velocidad}
                onChange={(e) => setVelocidad(Number(e.target.value))}
                aria-label="Velocidad de reproducción"
              >
                <option value={0.5}>Lenta</option>
                <option value={1}>Normal</option>
                <option value={2}>Rápida</option>
                <option value={4}>Muy rápida</option>
              </select>
            </>
          )}
        </div>
      </header>

      <main className="tablero">
        <Indicadores bloques={visibles} transacciones={transacciones} obras={obras} enlaces={enlaces} />

        <section className="panel">
          <div className="panel-encabezado">
            <h2>Flujo de transacciones</h2>
            <span className="panel-nota">Cada pulso es una transacción real del nodo local</span>
          </div>
          <GrafoFlujo transacciones={transacciones} pulsos={pulsos} />
        </section>

        <section className="panel">
          <div className="panel-encabezado">
            <h2>Operaciones recientes</h2>
            <span className="panel-nota">{transacciones.length} en total</span>
          </div>
          <Cinta entradas={cinta} nuevas={nuevos} />
        </section>

        <section className="panel panel-ancho">
          <div className="panel-encabezado">
            <h2>Cadena de bloques</h2>
            <span className="panel-nota">
              Cada bloque guarda la huella del anterior: alterar uno rompería todos los enlaces siguientes
            </span>
          </div>
          <CadenaBloques bloques={visibles} elegido={bloqueElegido?.numero} alElegir={setElegido} nuevos={nuevos} />
        </section>

        <section className="panel">
          <div className="panel-encabezado">
            <h2>Gas por bloque</h2>
            <span className="panel-nota">Últimos 40 bloques, color según el resultado</span>
          </div>
          <Actividad bloques={visibles} />
        </section>

        <section className="panel">
          <div className="panel-encabezado">
            <h2>Contenido del bloque</h2>
          </div>
          <DetalleBloque bloque={bloqueElegido} anterior={anterior} />
        </section>
      </main>
    </>
  );
}
