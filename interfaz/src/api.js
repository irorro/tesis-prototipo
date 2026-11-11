// Cliente del repositorio documental (RF12): los archivos y los datos personales quedan aquí.
import { calcularHash } from "./cadena.js";

async function respuestaJson(respuesta) {
  const cuerpo = await respuesta.json();
  if (!respuesta.ok) {
    throw new Error(cuerpo.error ?? `Error ${respuesta.status} del repositorio`);
  }
  return cuerpo;
}

export const listarObras = () => fetch("/api/obras").then(respuestaJson);
export const obtenerObra = (codigo) =>
  fetch(`/api/obras/${encodeURIComponent(codigo)}`).then(respuestaJson);
export const listarActores = () => fetch("/api/actores").then(respuestaJson);

export const registrarObra = (obra, actores) =>
  fetch("/api/obras", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ obra, actores }),
  }).then(respuestaJson);

export const registrarActor = (actor) =>
  fetch("/api/actores", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(actor),
  }).then(respuestaJson);

/**
 * Flujo de una operación con documento: calcula el SHA-256 en el navegador, simula la operación
 * en el contrato, guarda el archivo en el repositorio (que comprueba el hash) y recién entonces
 * envía la transacción. Si el contrato la rechazaría, falla en la simulación y no se guarda nada.
 *
 * @param funcion Función del contrato, conectada a la cuenta que firma.
 * @param argumentos Recibe el hash y devuelve los argumentos de la función.
 */
export async function registrarConDocumento(archivo, codigoObra, tipo, funcion, argumentos) {
  const bytes = await archivo.arrayBuffer();
  const hash = await calcularHash(bytes);
  await funcion.staticCall(...argumentos(hash));

  const parametros = new URLSearchParams({
    obra: codigoObra,
    tipo,
    nombre: archivo.name,
  });
  await fetch(`/api/documentos?${parametros}`, {
    method: "POST",
    headers: { "x-sha256": hash },
    body: bytes,
  }).then(respuestaJson);

  await (await funcion(...argumentos(hash))).wait();
  return hash;
}

/**
 * Descarga un documento del repositorio y recalcula su hash en el navegador. Así quien firma
 * comprueba que el archivo que revisa es el que quedará firmado.
 */
export async function revisarDocumento(hash) {
  const respuesta = await fetch(`/api/documentos/${hash}`);
  if (!respuesta.ok) {
    throw new Error("El documento no está en el repositorio");
  }
  const hashCalculado = await calcularHash(await respuesta.arrayBuffer());
  return { hashCalculado, coincide: hashCalculado === hash.toLowerCase() };
}

export const urlDocumento = (hash) => `/api/documentos/${hash}`;
