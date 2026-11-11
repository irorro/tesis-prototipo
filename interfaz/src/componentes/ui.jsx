// Piezas comunes de la interfaz: mensajes, campos, archivos, insignias y ayuda.
import { useEffect, useId, useRef, useState } from "react";
import { mensajeError } from "../cadena.js";
import { GLOSARIO } from "../textos.js";

/** Ejecuta una operación y muestra su resultado en lenguaje claro; al terminar bien, llama a alTerminar. */
export function useAccion(alTerminar) {
  const [estado, setEstado] = useState({ tipo: "", mensaje: "", detalle: "" });

  async function ejecutar(enProceso, exito, operacion) {
    setEstado({ tipo: "proceso", mensaje: `${enProceso}…`, detalle: "" });
    try {
      const resultado = await operacion();
      setEstado({
        tipo: "exito",
        mensaje: typeof resultado === "string" ? resultado : exito,
        detalle: "",
      });
      await alTerminar?.();
    } catch (error) {
      setEstado({ tipo: "error", ...mensajeError(error) });
    }
  }

  return [ejecutar, { ...estado, ocupado: estado.tipo === "proceso" }];
}

export function Mensaje({ estado }) {
  const referencia = useRef(null);

  // Lleva el mensaje a la vista para que la persona vea el resultado sin buscarlo.
  useEffect(() => {
    referencia.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [estado.mensaje]);

  if (!estado.mensaje) {
    return null;
  }
  const clase = { exito: "", proceso: " mensaje-proceso", error: " mensaje-error" }[estado.tipo];
  return (
    <div ref={referencia} className={`mensaje${clase}`} role={estado.tipo === "error" ? "alert" : "status"}>
      {estado.mensaje}
      {estado.detalle && (
        <details>
          <summary>Detalle técnico</summary>
          <code>{estado.detalle}</code>
        </details>
      )}
    </div>
  );
}

export function Campo({ etiqueta, ayuda, children }) {
  return (
    <label className="campo">
      <span className="campo-etiqueta">{etiqueta}</span>
      {children}
      {ayuda && <span className="campo-ayuda">{ayuda}</span>}
    </label>
  );
}

/** Campo para adjuntar un documento, con el nombre del archivo elegido a la vista. */
export function CampoArchivo({ etiqueta, ayuda, archivo, alElegir }) {
  const id = useId();
  return (
    <div className="campo">
      <span className="campo-etiqueta" id={`${id}-etiqueta`}>
        {etiqueta}
      </span>
      <div className="archivo">
        <input
          id={id}
          type="file"
          required
          aria-labelledby={`${id}-etiqueta`}
          onChange={(evento) => alElegir(evento.target.files[0] ?? null)}
        />
        <label htmlFor={id} className="boton boton-secundario">
          {archivo ? "Cambiar archivo" : "Elegir archivo"}
        </label>
        <span className="archivo-nombre">{archivo ? archivo.name : "Ningún archivo elegido"}</span>
      </div>
      {ayuda && <span className="campo-ayuda">{ayuda}</span>}
    </div>
  );
}

export function Insignia({ tipo = "neutra", children }) {
  const simbolo = { exito: "✓", error: "!", info: "•", neutra: "", obra: "" }[tipo];
  return (
    <span className={`insignia insignia-${tipo}`}>
      {simbolo && <span aria-hidden="true">{simbolo}</span>}
      {children}
    </span>
  );
}

export function Dato({ etiqueta, children, destacado }) {
  return (
    <div className={destacado ? "dato dato-destacado" : "dato"}>
      <dt>{etiqueta}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function Glosario() {
  return (
    <details className="ayuda">
      <summary>¿Qué significan estos términos?</summary>
      <dl>
        {GLOSARIO.map(({ termino, definicion }) => (
          <div key={termino}>
            <dt>{termino}</dt>
            <dd>{definicion}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/** Dato técnico (huella o cuenta) oculto por defecto para no abrumar a quien no lo necesita. */
export function DetalleTecnico({ etiqueta, valor }) {
  return (
    <details className="tecnico">
      <summary>{etiqueta}</summary>
      <code>{valor}</code>
    </details>
  );
}
