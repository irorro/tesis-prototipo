// Conexión con el nodo local y utilidades de hash, montos y errores.
import { Contract, ContractFactory, JsonRpcProvider, Network } from "ethers";
import contratos from "./generado/contratos.json";
import despliegue from "./generado/despliegue.json";

export { despliegue };

export const proveedor = new JsonRpcProvider(
  new URL("/rpc", window.location.href).href,
  Network.from(despliegue.chainId),
  { staticNetwork: true, pollingInterval: 500 },
);

export const ROL = ["Ninguno", "Representante", "Residente", "Supervisor"];
export const ESTADO_CONTRATO = ["Sin registrar", "Pendiente de firmas", "Vigente"];
export const TIPO_MODIFICACION = ["Adicional", "Deductivo", "Ampliación de plazo", "Liquidación"];
export const ESTADO_MODIFICACION = ["Presentada", "Válida", "Inconsistente"];
export const TIPO_AUTORIZACION = [
  "Gestión administrativa (hasta 15 %)",
  "Titular de la entidad (hasta 30 %)",
  "Previa de la Contraloría (hasta 50 %)",
];
export const INCONSISTENCIA = [
  "—",
  "Falta la autorización de la gestión administrativa",
  "Falta la autorización del titular de la entidad",
  "Falta la autorización previa de la Contraloría",
  "Excede el tope legal del 50 %",
  "El deductivo excede su adicional",
  "Plazo no sustentado",
  "El monto no coincide con el monto vigente",
];

/** Contrato desplegado, conectado a una cuenta del nodo (que firma) o solo de lectura. */
export async function contrato(nombre, direccion, cuenta) {
  const ejecutor = cuenta ? await proveedor.getSigner(cuenta) : proveedor;
  return new Contract(direccion, contratos[nombre].abi, ejecutor);
}

export async function fabrica(nombre, cuenta) {
  const { abi, bytecode } = contratos[nombre];
  return new ContractFactory(abi, bytecode, await proveedor.getSigner(cuenta));
}

/** SHA-256 calculado en el navegador, en formato bytes32 (RNF01). */
export async function calcularHash(bytes) {
  const resumen = await crypto.subtle.digest("SHA-256", bytes);
  return (
    "0x" +
    [...new Uint8Array(resumen)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("")
  );
}

/** Convierte soles escritos por el usuario ("1250.5") a céntimos. */
export function aCentimos(texto) {
  const limpio = String(texto).trim().replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) {
    throw new Error("Monto inválido: use soles con hasta dos decimales");
  }
  const [enteros, decimales = ""] = limpio.split(".");
  return BigInt(enteros) * 100n + BigInt(decimales.padEnd(2, "0"));
}

export function aSoles(centimos) {
  const valor = BigInt(centimos);
  const enteros = (valor / 100n).toLocaleString("es-PE");
  return `S/ ${enteros}.${String(valor % 100n).padStart(2, "0")}`;
}

export function aFecha(segundos) {
  const valor = Number(segundos);
  return valor === 0 ? "—" : new Date(valor * 1000).toLocaleString("es-PE");
}

export function abreviar(texto) {
  return texto ? `${texto.slice(0, 10)}…${texto.slice(-6)}` : "—";
}

/** Mensaje legible de un error de transacción, con el error propio del contrato si lo hay. */
export function mensajeError(error) {
  if (error?.revert?.name) {
    const argumentos = error.revert.args?.length
      ? ` (${error.revert.args.map(String).join(", ")})`
      : "";
    return `El contrato rechazó la operación: ${error.revert.name}${argumentos}`;
  }
  return error?.shortMessage ?? error?.message ?? String(error);
}

/** Envía una transacción y espera su confirmación. */
export async function enviar(promesaTransaccion) {
  const transaccion = await promesaTransaccion;
  return transaccion.wait();
}
