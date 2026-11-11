// Lecturas de la red para el tablero de fiscalización, las constancias de registro y las alertas.
// Todo sale de los contratos y de sus eventos: la interfaz no guarda ni calcula estados por su cuenta.
import { contrato, proveedor } from "./cadena.js";
import { INCONSISTENCIA } from "./textos.js";

/** Regla SLA que detecta cada inconsistencia (el deductivo entra en el acumulado de SLA-03). */
const REGLA_DE_INCONSISTENCIA = [null, "SLA-03", "SLA-04", "SLA-05", "SLA-06", "SLA-03", "SLA-07", "SLA-08"];

/**
 * Constancia de cada registro: en qué bloque y en qué transacción quedó sellado. Es lo que un
 * explorador de bloques muestra de una transacción, reducido a lo que la persona necesita.
 */
function sello(evento) {
  return {
    bloque: evento.blockNumber,
    transaccion: evento.transactionHash,
    fecha: evento.args.fecha,
    autor: evento.args.autor.toLowerCase(),
  };
}

/** Constancias de una obra, por documento, por firma y por modificación. */
export async function leerConstancias(obra) {
  const notarizacion = await contrato("NotarizacionObra", obra.notarizacion);
  const verificacion = await contrato("VerificacionObra", obra.verificacion);
  const [registros, firmas, presentadas, validas, observadas, autorizaciones] = await Promise.all([
    notarizacion.queryFilter(notarizacion.filters.ContratoRegistrado(), 0),
    notarizacion.queryFilter(notarizacion.filters.ContratoFirmado(), 0),
    verificacion.queryFilter(verificacion.filters.ModificacionPresentada(), 0),
    verificacion.queryFilter(verificacion.filters.ModificacionValida(), 0),
    verificacion.queryFilter(verificacion.filters.InconsistenciaRegistrada(), 0),
    verificacion.queryFilter(verificacion.filters.AutorizacionRegistrada(), 0),
  ]);
  const constancias = { documentos: {}, firmas: {}, presentadas: {}, evaluadas: {}, autorizaciones: {} };
  for (const evento of registros) {
    constancias.documentos[evento.args.hashDocumento] = sello(evento);
  }
  for (const evento of firmas) {
    constancias.firmas[evento.args.autor.toLowerCase()] = sello(evento);
  }
  for (const evento of presentadas) {
    constancias.presentadas[Number(evento.args.idModificacion)] = sello(evento);
    constancias.documentos[evento.args.hashDocumento] = sello(evento);
  }
  for (const evento of [...validas, ...observadas]) {
    constancias.evaluadas[Number(evento.args.idModificacion)] = sello(evento);
  }
  for (const evento of autorizaciones) {
    constancias.autorizaciones[`${evento.args.idModificacion}-${evento.args.tipo}`] = sello(evento);
    constancias.documentos[evento.args.hashDocumento] = sello(evento);
  }
  return constancias;
}

/** Estado resumido de una obra para el tablero: lo mismo que verían sus responsables. */
export async function resumirObra(obra) {
  const notarizacion = await contrato("NotarizacionObra", obra.notarizacion);
  const verificacion = await contrato("VerificacionObra", obra.verificacion);
  const estado = Number(await notarizacion.estado());
  const resumen = { obra, estado, modificaciones: [], firmas: 0 };
  if (estado === 0) {
    return resumen;
  }
  const registro = await notarizacion.obtenerContrato();
  resumen.firmas = Number(await notarizacion.totalFirmas());
  resumen.montoOriginal = registro.montoOriginal;
  resumen.plazoOriginal = registro.plazoOriginal;
  if (estado !== 2) {
    return resumen;
  }
  const total = Number(await verificacion.totalModificaciones());
  resumen.modificaciones = await Promise.all(
    Array.from({ length: total }, (_, indice) => verificacion.obtenerModificacion(indice + 1)),
  );
  const [monto, plazo, adicionales, deductivos, liquidada] = await Promise.all([
    verificacion.montoVigente(),
    verificacion.plazoVigente(),
    verificacion.totalAdicionalesValidos(),
    verificacion.totalDeductivosValidos(),
    verificacion.obraLiquidada(),
  ]);
  Object.assign(resumen, {
    montoVigente: monto,
    plazoVigente: plazo,
    porcentajeAdicionales: Number(((adicionales - deductivos) * 10_000n) / registro.montoOriginal) / 100,
    liquidada,
  });
  return resumen;
}

/**
 * Indicadores de alerta de una obra, al estilo de los indicadores de riesgo de los portales de
 * contratación abiertos: cada uno nombra la regla SLA y su base legal, y no sustituye la revisión
 * del órgano de control.
 */
export function alertasDeObra(resumen) {
  const alertas = [];
  const { estado, modificaciones } = resumen;
  if (estado === 0) {
    alertas.push({ nivel: "info", regla: "SLA-01", texto: "El contrato aún no se ha registrado." });
    return alertas;
  }
  if (estado === 1) {
    alertas.push({
      nivel: "media",
      regla: "SLA-01",
      texto: "El contrato todavía no tiene las tres firmas: no admite modificaciones.",
    });
    return alertas;
  }
  const observadas = modificaciones.filter((m) => m.estado === 2n);
  const enRevision = modificaciones.filter((m) => m.estado === 0n);
  // Una alerta por cada motivo de inconsistencia, con la regla que la detectó.
  for (let motivo = 1; motivo < INCONSISTENCIA.length; motivo++) {
    const conMotivo = observadas.filter((m) => Number(m.inconsistencia) === motivo);
    if (conMotivo.length > 0) {
      alertas.push({
        nivel: "alta",
        regla: REGLA_DE_INCONSISTENCIA[motivo],
        texto: `${INCONSISTENCIA[motivo].titulo}.`,
        ids: conMotivo.map((m) => modificaciones.indexOf(m) + 1),
      });
    }
  }
  const porcentaje = resumen.porcentajeAdicionales;
  if (porcentaje > 50) {
    alertas.push({ nivel: "alta", regla: "SLA-06", texto: `Los adicionales aprobados suman ${porcentaje} %: superan el tope legal.` });
  } else if (porcentaje > 30) {
    alertas.push({
      nivel: "media",
      regla: "SLA-05",
      texto: `Los adicionales aprobados suman ${porcentaje} %: tramo que exige la autorización previa de la Contraloría.`,
    });
  } else if (porcentaje > 15) {
    alertas.push({
      nivel: "media",
      regla: "SLA-04",
      texto: `Los adicionales aprobados suman ${porcentaje} %: tramo que exige la autorización del titular.`,
    });
  }
  if (enRevision.length > 0) {
    alertas.push({
      nivel: "info",
      regla: "SLA-02",
      texto: `${enRevision.length} ${enRevision.length === 1 ? "modificación espera" : "modificaciones esperan"} la validación del supervisor.`,
    });
  }
  if (resumen.liquidada) {
    alertas.push({ nivel: "info", regla: "SLA-08", texto: "La obra tiene su liquidación final registrada." });
  }
  return alertas;
}

/** Nivel de la obra en el tablero: el más alto de sus alertas. */
export function nivelDeObra(alertas) {
  return ["alta", "media"].find((nivel) => alertas.some((alerta) => alerta.nivel === nivel)) ?? "ok";
}

/**
 * Comprueba que el bloque donde quedó un registro siga enlazado con el siguiente: si alguien
 * alterara ese bloque, su huella cambiaría y el siguiente ya no la tendría guardada.
 */
export async function comprobarEnlace(numero) {
  const [bloque, siguiente, ultimo] = await Promise.all([
    proveedor.getBlock(numero),
    proveedor.getBlock(numero + 1),
    proveedor.getBlockNumber(),
  ]);
  return {
    hash: bloque.hash,
    enlazado: siguiente ? siguiente.parentHash === bloque.hash : true,
    confirmaciones: ultimo - numero,
  };
}
