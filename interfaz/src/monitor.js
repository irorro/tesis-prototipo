// Lectura de la red para la página "Red en vivo": trae los bloques del nodo local y traduce cada
// transacción y cada evento usando las definiciones (ABI) de los contratos del prototipo.
import { Interface } from "ethers";
import { despliegue, proveedor } from "./cadena.js";
import { describirEvento } from "./eventos.js";
import contratos from "./generado/contratos.json";

const INTERFACES = Object.fromEntries(
  Object.entries(contratos).map(([nombre, { abi }]) => [nombre, new Interface(abi)]),
);

/** Capa del modelo de doble capa a la que pertenece cada contrato. */
export const CAPAS = {
  ControlAcceso: { nombre: "Supervisión", clase: "supervision" },
  NotarizacionObra: { nombre: "Por obra", clase: "obra" },
  VerificacionObra: { nombre: "Por obra", clase: "obra" },
};

export const NOMBRE_CONTRATO = {
  ControlAcceso: "Control de acceso",
  NotarizacionObra: "Registro del contrato",
  VerificacionObra: "Registro de modificaciones",
};

/** Nombre claro de cada función de los contratos. */
const OPERACIONES = {
  registrarObra: "Registro de una obra",
  registrarOrganoControl: "Alta del órgano de control",
  vincularNotarizacion: "Vínculo del registro del contrato",
  vincularVerificacion: "Vínculo del registro de modificaciones",
  registrarContrato: "Registro del contrato",
  firmarContrato: "Firma del contrato",
  anularRegistroPendiente: "Anulación de un registro sin firmas",
  presentarAdicional: "Presentación de un adicional",
  presentarDeductivo: "Presentación de un deductivo",
  presentarAmpliacion: "Presentación de una ampliación de plazo",
  presentarLiquidacion: "Presentación de la liquidación",
  registrarAutorizacion: "Registro de una autorización",
  validarModificacion: "Validación de una modificación",
};

/** Funciones que llevan un documento: su huella se calcula y el archivo se guarda fuera de la cadena. */
export const CON_DOCUMENTO = new Set([
  "registrarContrato",
  "presentarAdicional",
  "presentarDeductivo",
  "presentarAmpliacion",
  "presentarLiquidacion",
  "registrarAutorizacion",
]);

/** Funciones en que quien firma revisa un documento ya guardado. */
export const REVISA_DOCUMENTO = new Set(["firmarContrato", "validarModificacion"]);

/** Dirección de cada contrato conocido, a partir del despliegue y de las obras del repositorio. */
export function contratosConocidos(obras) {
  const mapa = new Map([[despliegue.controlAcceso.toLowerCase(), { nombre: "ControlAcceso", obra: null }]]);
  for (const obra of obras) {
    mapa.set(obra.notarizacion.toLowerCase(), { nombre: "NotarizacionObra", obra: obra.codigo });
    mapa.set(obra.verificacion.toLowerCase(), { nombre: "VerificacionObra", obra: obra.codigo });
  }
  return mapa;
}

/** Reconoce qué contrato se despliega comparando el código de la transacción con el compilado. */
function contratoDesplegado(datos) {
  return Object.entries(contratos).find(([, { bytecode }]) => datos.startsWith(bytecode))?.[0] ?? null;
}

function decodificarEventos(logs, conocidos) {
  return logs
    .map((log) => {
      const destino = conocidos.get(log.address.toLowerCase());
      if (!destino) {
        return null;
      }
      try {
        const evento = INTERFACES[destino.nombre].parseLog(log);
        return evento && { nombre: evento.name, args: evento.args, contrato: destino.nombre, ...describirEvento(evento.name, evento.args) };
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

/** Resultado visible de una operación: el de la evaluación de una modificación o la vigencia del contrato. */
function resultadoDe(eventos) {
  const nombres = eventos.map((evento) => evento.nombre);
  if (nombres.includes("InconsistenciaRegistrada")) {
    return "Observada";
  }
  if (nombres.includes("ModificacionValida")) {
    return "Aprobada";
  }
  if (nombres.includes("ContratoVigente")) {
    return "Contrato vigente";
  }
  return null;
}

/** Lee un bloque con sus transacciones, sus recibos y sus eventos ya traducidos. */
export async function leerBloque(numero, conocidos) {
  const bloque = await proveedor.getBlock(numero, true);
  const operaciones = await Promise.all(
    bloque.prefetchedTransactions.map(async (transaccion) => {
      const recibo = await proveedor.getTransactionReceipt(transaccion.hash);
      let contratoDestino = null;
      let funcion = null;
      let texto;
      if (transaccion.to) {
        contratoDestino = conocidos.get(transaccion.to.toLowerCase())?.nombre ?? null;
        funcion = contratoDestino ? INTERFACES[contratoDestino].parseTransaction({ data: transaccion.data })?.name : null;
        texto = OPERACIONES[funcion] ?? "Operación no reconocida";
      } else {
        contratoDestino = contratoDesplegado(transaccion.data);
        texto = contratoDestino ? `Creación del ${NOMBRE_CONTRATO[contratoDestino].toLowerCase()}` : "Creación de un contrato";
      }
      const eventos = decodificarEventos(recibo.logs, conocidos);
      return {
        hash: transaccion.hash,
        de: transaccion.from.toLowerCase(),
        contrato: contratoDestino,
        funcion,
        texto,
        eventos,
        gas: recibo.gasUsed,
        exito: recibo.status === 1,
        resultado: resultadoDe(eventos),
      };
    }),
  );
  return {
    numero: bloque.number,
    hash: bloque.hash,
    anterior: bloque.parentHash,
    fecha: bloque.timestamp,
    gas: bloque.gasUsed,
    operaciones,
  };
}
