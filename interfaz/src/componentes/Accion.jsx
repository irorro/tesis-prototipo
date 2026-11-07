import { useState } from "react";
import { mensajeError } from "../cadena.js";

/** Ejecuta una operación y muestra su resultado; al terminar bien, llama a alTerminar. */
export function useAccion(alTerminar) {
  const [estado, setEstado] = useState({ ocupado: false, mensaje: "", error: false });

  async function ejecutar(descripcion, operacion) {
    setEstado({ ocupado: true, mensaje: `${descripcion}…`, error: false });
    try {
      const resultado = await operacion();
      setEstado({
        ocupado: false,
        mensaje: typeof resultado === "string" ? resultado : `${descripcion}: listo.`,
        error: false,
      });
      await alTerminar?.();
    } catch (error) {
      setEstado({ ocupado: false, mensaje: mensajeError(error), error: true });
    }
  }

  return [ejecutar, estado];
}

export function Mensaje({ estado }) {
  if (!estado.mensaje) {
    return null;
  }
  return (
    <p className={estado.error ? "mensaje mensaje-error" : "mensaje"} role="status">
      {estado.mensaje}
    </p>
  );
}

export function Campo({ etiqueta, children }) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      {children}
    </label>
  );
}
