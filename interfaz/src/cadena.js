// Conexión con el nodo local y utilidades de huella digital, montos y errores.
import { Contract, ContractFactory, JsonRpcProvider, Network } from "ethers";
import contratos from "./generado/contratos.json";
import despliegue from "./generado/despliegue.json";
import { ERRORES } from "./textos.js";

export { despliegue };

export const proveedor = new JsonRpcProvider(
  new URL("/rpc", window.location.href).href,
  Network.from(despliegue.chainId),
  { staticNetwork: true, pollingInterval: 500 },
);

export const ROL = ["Ninguno", "Representante", "Residente", "Supervisor"];
export const SIN_AUTORIZACION = "0x" + "0".repeat(64);

/** Contrato desplegado, conectado a una cuenta del nodo (que firma) o solo de lectura. */
export async function contrato(nombre, direccion, cuenta) {
  const ejecutor = cuenta ? await proveedor.getSigner(cuenta) : proveedor;
  return new Contract(direccion, contratos[nombre].abi, ejecutor);
}

export async function fabrica(nombre, cuenta) {
  const { abi, bytecode } = contratos[nombre];
  return new ContractFactory(abi, bytecode, await proveedor.getSigner(cuenta));
}

/** Huella digital SHA-256 calculada en el navegador, en el formato de la red (RNF01). */
export async function calcularHash(bytes) {
  const resumen = await crypto.subtle.digest("SHA-256", bytes);
  return (
    "0x" +
    [...new Uint8Array(resumen)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("")
  );
}

/** Convierte soles escritos por el usuario ("1,250,000.50" o "1250000.5") a céntimos. */
export function aCentimos(texto) {
  const limpio = String(texto).trim().replace(/[\s,]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) {
    throw new Error("Escriba el monto en soles, con hasta dos decimales. Por ejemplo: 250000.50");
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
  if (valor === 0) {
    return "—";
  }
  return new Date(valor * 1000).toLocaleString("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function abreviar(texto) {
  return texto ? `${texto.slice(0, 8)}…${texto.slice(-6)}` : "—";
}

/** Nombre del error propio del contrato, si la operación fue rechazada por una regla. */
function errorDelContrato(error) {
  return (
    error?.revert?.name ??
    /custom error '(\w+)\(/.exec(error?.message ?? "")?.[1] ??
    /reverted with custom error '(\w+)/.exec(error?.info?.error?.message ?? "")?.[1]
  );
}

/** Mensaje claro de un error; el detalle técnico queda aparte para quien lo necesite. */
export function mensajeError(error) {
  const nombre = errorDelContrato(error);
  if (nombre && ERRORES[nombre]) {
    return { mensaje: ERRORES[nombre], detalle: nombre };
  }
  if (error instanceof Error && !error.code && !nombre) {
    return { mensaje: error.message, detalle: "" };
  }
  return {
    mensaje: "No se pudo completar la operación. Verifique que el sistema esté en funcionamiento e intente de nuevo.",
    detalle: nombre ?? error?.shortMessage ?? error?.message ?? String(error),
  };
}

/** Envía una transacción y espera su confirmación. */
export async function enviar(promesaTransaccion) {
  const transaccion = await promesaTransaccion;
  return transaccion.wait();
}
