// Escenarios de evaluación del prototipo (OE5). Cada uno comprueba un punto vulnerable de la Tabla 7
// frente a una regla SLA o un requerimiento, y devuelve lo obtenido para el informe.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Entorno, eventosDe, intentar } from "./entorno.js";

export interface Resultado {
  obtenido: string;
  cumple: boolean;
  evidencia: string[];
}

export interface Escenario {
  codigo: string;
  titulo: string;
  vulnerabilidad: string;
  atiende: string;
  esperado: string;
  ejecutar(entorno: Entorno): Promise<Resultado>;
}

const ESTADO = ["Presentada", "Válida", "Inconsistente"];
const INCONSISTENCIA = [
  "ninguna",
  "falta la autorización de la gestión administrativa",
  "falta la autorización del titular",
  "falta la autorización previa de la Contraloría",
  "excede el tope legal",
  "el deductivo excede su adicional",
  "plazo no sustentado",
  "el monto no coincide con el monto vigente",
];
const AUTORIZACION = { gestion: 0, titular: 1, contraloria: 2 };

async function notarizar(entorno: Entorno) {
  const { notarizacion, cuentas } = entorno;
  const hash = entorno.guardar(`Contrato de obra ${entorno.obra.codigo}`, "contrato");
  await (
    await notarizacion
      .connect(cuentas.residente)
      .registrarContrato(hash, entorno.montoOriginal, entorno.plazoOriginal)
  ).wait();
  for (const firmante of [cuentas.residente, cuentas.supervisor, cuentas.representante]) {
    await (
      await notarizacion.connect(firmante).firmarContrato(entorno.revisar(hash))
    ).wait();
  }
  return hash;
}

async function adicional(
  entorno: Entorno,
  puntosBasicos: bigint,
  autorizaciones: number[],
  validar = true,
) {
  const { verificacion, cuentas } = entorno;
  const id = (await verificacion.totalModificaciones()) + 1n;
  const hash = entorno.guardar(`Adicional ${id}: ${puntosBasicos} pb`, "adicional");
  await (
    await verificacion
      .connect(cuentas.residente)
      .presentarAdicional(hash, entorno.porcentaje(puntosBasicos))
  ).wait();
  for (const tipo of autorizaciones) {
    const hashAutorizacion = entorno.guardar(`Autorizacion ${tipo} del ${id}`, "autorizacion");
    await (
      await verificacion
        .connect(cuentas.representante)
        .registrarAutorizacion(id, tipo, hashAutorizacion)
    ).wait();
  }
  if (validar) {
    await (
      await verificacion
        .connect(cuentas.supervisor)
        .validarModificacion(id, entorno.revisar(hash))
    ).wait();
  }
  return { id, hash, registro: await verificacion.obtenerModificacion(id) };
}

async function ampliacion(entorno: Entorno, dias: bigint, plazoTotal: bigint) {
  const { verificacion, cuentas } = entorno;
  const id = (await verificacion.totalModificaciones()) + 1n;
  const hash = entorno.guardar(`Ampliacion ${id}: ${dias} dias`, "ampliacion");
  await (
    await verificacion
      .connect(cuentas.residente)
      .presentarAmpliacion(hash, dias, plazoTotal)
  ).wait();
  await (
    await verificacion
      .connect(cuentas.supervisor)
      .validarModificacion(id, entorno.revisar(hash))
  ).wait();
  return verificacion.obtenerModificacion(id);
}

async function liquidacion(entorno: Entorno, monto: bigint) {
  const { verificacion, cuentas } = entorno;
  const id = (await verificacion.totalModificaciones()) + 1n;
  const hash = entorno.guardar(`Liquidacion ${id}`, "liquidacion");
  await (
    await verificacion.connect(cuentas.residente).presentarLiquidacion(hash, monto)
  ).wait();
  await (
    await verificacion
      .connect(cuentas.supervisor)
      .validarModificacion(id, entorno.revisar(hash))
  ).wait();
  return verificacion.obtenerModificacion(id);
}

function describir(registro: { estado: bigint; inconsistencia: bigint; porcentajeAcumuladoBps?: bigint }) {
  const estado = ESTADO[Number(registro.estado)];
  const motivo =
    Number(registro.estado) === 2 ? `: ${INCONSISTENCIA[Number(registro.inconsistencia)]}` : "";
  const acumulado =
    registro.porcentajeAcumuladoBps !== undefined && registro.porcentajeAcumuladoBps > 0n
      ? ` (acumulado ${Number(registro.porcentajeAcumuladoBps) / 100} %)`
      : "";
  return `${estado}${motivo}${acumulado}`;
}

export const ESCENARIOS: Escenario[] = [
  {
    codigo: "E01",
    titulo: "Notarización del contrato con las tres firmas",
    vulnerabilidad: "V1, V2",
    atiende: "SLA-01, RF02, RF03",
    esperado: "El contrato queda vigente solo con las firmas del residente, el supervisor y el representante",
    async ejecutar(entorno) {
      const { notarizacion, cuentas } = entorno;
      const hash = entorno.guardar("Contrato E01", "contrato");
      await (
        await notarizacion
          .connect(cuentas.residente)
          .registrarContrato(hash, entorno.montoOriginal, entorno.plazoOriginal)
      ).wait();
      const estados: bigint[] = [];
      for (const firmante of [cuentas.residente, cuentas.supervisor, cuentas.representante]) {
        estados.push(await notarizacion.estado());
        await (await notarizacion.connect(firmante).firmarContrato(entorno.revisar(hash))).wait();
      }
      const final = await notarizacion.estado();
      const vigentes = (await eventosDe(notarizacion)).filter(
        (evento) => evento.eventName === "ContratoVigente",
      );
      return {
        obtenido: `Pendiente con 0, 1 y 2 firmas; ${final === 2n ? "vigente" : "no vigente"} con 3 firmas`,
        cumple: estados.every((estado) => estado === 1n) && final === 2n && vigentes.length === 1,
        evidencia: [`hash del contrato ${hash}`, `evento ContratoVigente en el bloque ${vigentes[0]?.blockNumber}`],
      };
    },
  },
  {
    codigo: "E02",
    titulo: "Firma desde cuentas no autorizadas",
    vulnerabilidad: "V2",
    atiende: "RF03, RNF02",
    esperado: "La red rechaza la firma del administrador, del órgano de control y de una cuenta ajena",
    async ejecutar(entorno) {
      const { notarizacion, cuentas } = entorno;
      const hash = entorno.guardar("Contrato E02", "contrato");
      await (
        await notarizacion
          .connect(cuentas.residente)
          .registrarContrato(hash, entorno.montoOriginal, entorno.plazoOriginal)
      ).wait();
      const intentos = [];
      for (const cuenta of [cuentas.administrador, cuentas.organoControl, cuentas.ajeno]) {
        intentos.push(await intentar(() => notarizacion.connect(cuenta).firmarContrato(hash)));
      }
      const firmas = await notarizacion.totalFirmas();
      return {
        obtenido: `${intentos.filter((i) => i.rechazada).length} de 3 intentos rechazados; firmas registradas: ${firmas}`,
        cumple: intentos.every((i) => i.rechazada && i.error === "NoEsFirmante") && firmas === 0n,
        evidencia: intentos.map((i) => `error ${i.error}`),
      };
    },
  },
  {
    codigo: "E03",
    titulo: "Modificación sobre un contrato pendiente",
    vulnerabilidad: "V1",
    atiende: "SLA-01",
    esperado: "Un contrato sin las tres firmas no admite modificaciones",
    async ejecutar(entorno) {
      const { notarizacion, verificacion, cuentas } = entorno;
      const hash = entorno.guardar("Contrato E03", "contrato");
      await (
        await notarizacion
          .connect(cuentas.residente)
          .registrarContrato(hash, entorno.montoOriginal, entorno.plazoOriginal)
      ).wait();
      await (await notarizacion.connect(cuentas.residente).firmarContrato(hash)).wait();
      await (await notarizacion.connect(cuentas.supervisor).firmarContrato(hash)).wait();
      const intento = await intentar(() =>
        verificacion
          .connect(cuentas.residente)
          .presentarAdicional(entorno.guardar("Adicional E03", "adicional"), entorno.porcentaje(500n)),
      );
      return {
        obtenido: intento.rechazada ? `Rechazada (${intento.error}) con 2 de 3 firmas` : "Aceptada",
        cumple: intento.rechazada && intento.error === "ContratoNoVigente",
        evidencia: [`error ${intento.error}`, `modificaciones registradas: ${await verificacion.totalModificaciones()}`],
      };
    },
  },
  {
    codigo: "E04",
    titulo: "Intento de modificar un contrato notarizado",
    vulnerabilidad: "V1",
    atiende: "RNF03",
    esperado: "Un nuevo registro, la anulación o una nueva firma se rechazan y el registro original queda intacto",
    async ejecutar(entorno) {
      const { notarizacion, cuentas } = entorno;
      const hash = await notarizar(entorno);
      const otro = entorno.guardar("Contrato alterado E04", "contrato");
      const registrar = await intentar(() =>
        notarizacion
          .connect(cuentas.residente)
          .registrarContrato(otro, entorno.montoOriginal * 2n, entorno.plazoOriginal * 2n),
      );
      const anular = await intentar(() => notarizacion.connect(cuentas.residente).anularRegistroPendiente());
      const firmar = await intentar(() => notarizacion.connect(cuentas.representante).firmarContrato(hash));
      const contrato = await notarizacion.obtenerContrato();
      const intacto =
        contrato.hashDocumento === hash &&
        contrato.montoOriginal === entorno.montoOriginal &&
        contrato.plazoOriginal === entorno.plazoOriginal;
      return {
        obtenido: `Registrar de nuevo: ${registrar.error}; anular: ${anular.error}; volver a firmar: ${firmar.error}; contrato ${intacto ? "intacto" : "alterado"}`,
        cumple: registrar.rechazada && anular.rechazada && firmar.rechazada && intacto,
        evidencia: [`hash notarizado ${hash}`, `monto ${contrato.montoOriginal}, plazo ${contrato.plazoOriginal}`],
      };
    },
  },
  {
    codigo: "E05",
    titulo: "Detección de un documento alterado después de su notarización",
    vulnerabilidad: "V1",
    atiende: "RF10, RNF01",
    esperado: "El documento original coincide y el alterado en un solo byte deja de coincidir",
    async ejecutar(entorno) {
      const { notarizacion, repositorio } = entorno;
      const hash = await notarizar(entorno);
      const original = await notarizacion.verificarDocumento(entorno.revisar(hash));
      const ruta = join(repositorio.carpetaArchivos, hash.slice(2));
      const contenido = repositorio.leerDocumento(hash)!.contenido;
      contenido[contenido.length - 1] ^= 1;
      writeFileSync(ruta, contenido);
      const hashAlterado = entorno.revisar(hash);
      const alterado = await notarizacion.verificarDocumento(hashAlterado);
      return {
        obtenido: `Original: ${original ? "coincide" : "no coincide"}; alterado: ${alterado ? "coincide" : "no coincide"}`,
        cumple: original && !alterado && hashAlterado !== hash,
        evidencia: [`hash notarizado ${hash}`, `hash del archivo alterado ${hashAlterado}`],
      };
    },
  },
  {
    codigo: "E06",
    titulo: "Adicional dentro del 15 % con la autorización de la gestión administrativa",
    vulnerabilidad: "V3",
    atiende: "SLA-03, RF04, RF05",
    esperado: "Se registra como válido, incluso en el 15 % exacto",
    async ejecutar(entorno) {
      await notarizar(entorno);
      const { registro } = await adicional(entorno, 1500n, [AUTORIZACION.gestion]);
      return {
        obtenido: describir(registro),
        cumple: registro.estado === 1n,
        evidencia: [`monto ${registro.monto} céntimos`],
      };
    },
  },
  {
    codigo: "E07",
    titulo: "Adicional acumulado entre el 15 % y el 30 % sin la autorización del titular",
    vulnerabilidad: "V3",
    atiende: "SLA-04, RF05, RF08",
    esperado: "Queda como inconsistencia por falta de la autorización del tramo",
    async ejecutar(entorno) {
      await notarizar(entorno);
      await adicional(entorno, 1000n, [AUTORIZACION.gestion]);
      const { registro } = await adicional(entorno, 1000n, [AUTORIZACION.gestion]);
      return {
        obtenido: describir(registro),
        cumple: registro.estado === 2n && registro.inconsistencia === 2n,
        evidencia: [`acumulado ${Number(registro.porcentajeAcumuladoBps) / 100} %`],
      };
    },
  },
  {
    codigo: "E08",
    titulo: "Adicional entre el 30 % y el 50 % con el titular y la Contraloría",
    vulnerabilidad: "V3",
    atiende: "SLA-05, RF04",
    esperado: "Se registra como válido, incluso en el 50 % exacto",
    async ejecutar(entorno) {
      await notarizar(entorno);
      const { registro } = await adicional(entorno, 5000n, [AUTORIZACION.titular, AUTORIZACION.contraloria]);
      return {
        obtenido: describir(registro),
        cumple: registro.estado === 1n,
        evidencia: [`monto ${registro.monto} céntimos`],
      };
    },
  },
  {
    codigo: "E09",
    titulo: "Adicional que supera el tope legal del 50 %",
    vulnerabilidad: "V3",
    atiende: "SLA-06, RF08",
    esperado: "Queda como inconsistencia aunque tenga todas las autorizaciones",
    async ejecutar(entorno) {
      await notarizar(entorno);
      const { registro } = await adicional(entorno, 5001n, [
        AUTORIZACION.gestion,
        AUTORIZACION.titular,
        AUTORIZACION.contraloria,
      ]);
      return {
        obtenido: describir(registro),
        cumple: registro.estado === 2n && registro.inconsistencia === 4n,
        evidencia: [`monto vigente sin cambio: ${await entorno.verificacion.montoVigente()} céntimos`],
      };
    },
  },
  {
    codigo: "E10",
    titulo: "Modificación sin la firma del supervisor",
    vulnerabilidad: "V2",
    atiende: "SLA-02, RF07",
    esperado: "No se evalúa ni cuenta, y nadie más que el supervisor puede validarla",
    async ejecutar(entorno) {
      const { verificacion, cuentas } = entorno;
      await notarizar(entorno);
      const { id, hash, registro } = await adicional(entorno, 500n, [AUTORIZACION.gestion], false);
      const intentos = [];
      for (const cuenta of [cuentas.residente, cuentas.representante, cuentas.administrador]) {
        intentos.push(await intentar(() => verificacion.connect(cuenta).validarModificacion(id, hash)));
      }
      const monto = await verificacion.montoVigente();
      return {
        obtenido: `${describir(registro)}; ${intentos.filter((i) => i.rechazada).length} de 3 validaciones ajenas rechazadas; monto vigente sin cambio`,
        cumple:
          registro.estado === 0n &&
          intentos.every((i) => i.error === "NoEsSupervisor") &&
          monto === entorno.montoOriginal,
        evidencia: intentos.map((i) => `error ${i.error}`),
      };
    },
  },
  {
    codigo: "E11",
    titulo: "Ampliación de plazo sustentada",
    vulnerabilidad: "V4",
    atiende: "SLA-07, RF06",
    esperado: "Se registra y el plazo vigente suma los días aprobados",
    async ejecutar(entorno) {
      await notarizar(entorno);
      const registro = await ampliacion(entorno, 30n, entorno.plazoOriginal + 30n);
      const plazo = await entorno.verificacion.plazoVigente();
      return {
        obtenido: `${describir(registro)}; plazo vigente ${plazo} días`,
        cumple: registro.estado === 1n && plazo === entorno.plazoOriginal + 30n,
        evidencia: [`plazo declarado ${registro.plazoDeclarado} días`],
      };
    },
  },
  {
    codigo: "E12",
    titulo: "Ampliación con un plazo total no sustentado",
    vulnerabilidad: "V4",
    atiende: "SLA-07, RF08",
    esperado: "Queda como inconsistencia y no cambia el plazo vigente",
    async ejecutar(entorno) {
      await notarizar(entorno);
      await ampliacion(entorno, 30n, entorno.plazoOriginal + 30n);
      const registro = await ampliacion(entorno, 10n, entorno.plazoOriginal + 60n);
      const plazo = await entorno.verificacion.plazoVigente();
      return {
        obtenido: `${describir(registro)}; plazo vigente ${plazo} días`,
        cumple: registro.estado === 2n && registro.inconsistencia === 6n && plazo === entorno.plazoOriginal + 30n,
        evidencia: [`plazo declarado ${registro.plazoDeclarado} días frente a ${plazo + 10n} sustentados`],
      };
    },
  },
  {
    codigo: "E13",
    titulo: "Liquidación coherente con el contrato y las modificaciones válidas",
    vulnerabilidad: "V5",
    atiende: "SLA-08, RF09",
    esperado: "Se registra y la obra queda liquidada",
    async ejecutar(entorno) {
      const { verificacion, cuentas } = entorno;
      await notarizar(entorno);
      const valido = await adicional(entorno, 1000n, [AUTORIZACION.gestion]);
      await adicional(entorno, 2000n, []);
      const hashDeductivo = entorno.guardar("Deductivo E13", "deductivo");
      await (
        await verificacion
          .connect(cuentas.residente)
          .presentarDeductivo(hashDeductivo, entorno.porcentaje(300n), valido.id)
      ).wait();
      await (
        await verificacion
          .connect(cuentas.supervisor)
          .validarModificacion(3n, entorno.revisar(hashDeductivo))
      ).wait();
      const esperado = entorno.montoOriginal + entorno.porcentaje(1000n) - entorno.porcentaje(300n);
      const registro = await liquidacion(entorno, esperado);
      return {
        obtenido: `${describir(registro)}; obra liquidada: ${await verificacion.obraLiquidada() ? "sí" : "no"}`,
        cumple: registro.estado === 1n && (await verificacion.obraLiquidada()),
        evidencia: [
          `monto liquidado ${registro.monto} = original + adicional válido − deductivo (el adicional inconsistente no cuenta)`,
        ],
      };
    },
  },
  {
    codigo: "E14",
    titulo: "Liquidación con un monto distinto al vigente",
    vulnerabilidad: "V5",
    atiende: "SLA-08, RF08",
    esperado: "Queda como inconsistencia para el órgano de control y la obra no se cierra",
    async ejecutar(entorno) {
      await notarizar(entorno);
      await adicional(entorno, 1000n, [AUTORIZACION.gestion]);
      const registro = await liquidacion(entorno, entorno.montoOriginal + entorno.porcentaje(1200n));
      return {
        obtenido: `${describir(registro)}; obra liquidada: ${await entorno.verificacion.obraLiquidada() ? "sí" : "no"}`,
        cumple: registro.estado === 2n && registro.inconsistencia === 7n && !(await entorno.verificacion.obraLiquidada()),
        evidencia: [`monto presentado ${registro.monto} frente a ${await entorno.verificacion.montoVigente()} vigente`],
      };
    },
  },
  {
    codigo: "E15",
    titulo: "Permanencia de una inconsistencia y consulta del órgano de control",
    vulnerabilidad: "V3 a V5",
    atiende: "RF08, RF11, RNF03, RNF05",
    esperado: "La inconsistencia no puede reevaluarse y el historial la muestra con su autor y fecha",
    async ejecutar(entorno) {
      const { verificacion, cuentas } = entorno;
      await notarizar(entorno);
      const { id, hash } = await adicional(entorno, 6000n, [AUTORIZACION.titular, AUTORIZACION.contraloria]);
      const reevaluar = await intentar(() =>
        verificacion.connect(cuentas.supervisor).validarModificacion(id, hash),
      );
      const historial = [
        ...(await eventosDe(entorno.notarizacion)),
        ...(await eventosDe(verificacion)),
      ];
      const inconsistencia = historial.find((evento) => evento.eventName === "InconsistenciaRegistrada");
      const registro = await verificacion.connect(cuentas.organoControl).obtenerModificacion(id);
      return {
        obtenido: `Reevaluación: ${reevaluar.error}; historial de ${historial.length} eventos con la inconsistencia; estado ${describir(registro)}`,
        cumple:
          reevaluar.error === "ModificacionYaEvaluada" &&
          inconsistencia !== undefined &&
          inconsistencia.args.autor === cuentas.supervisor.address &&
          registro.estado === 2n,
        evidencia: [
          `evento InconsistenciaRegistrada en el bloque ${inconsistencia?.blockNumber}, fecha ${new Date(Number(inconsistencia?.args.fecha) * 1000).toISOString()}`,
        ],
      };
    },
  },
  {
    codigo: "E16",
    titulo: "Datos personales fuera de la cadena",
    vulnerabilidad: "—",
    atiende: "RNF04, RF12",
    esperado: "Los nombres de los actores solo están en el repositorio documental",
    async ejecutar(entorno) {
      await notarizar(entorno);
      await adicional(entorno, 1000n, [AUTORIZACION.gestion]);
      const eventos = [
        ...(await eventosDe(entorno.controlAcceso)),
        ...(await eventosDe(entorno.notarizacion)),
        ...(await eventosDe(entorno.verificacion)),
      ];
      const enCadena = JSON.stringify(eventos.map((evento) => evento.args.map(String)));
      const enRepositorio = entorno.repositorio
        .obtenerObra(entorno.obra.codigo)!
        .actores.map((actor) => actor.nombre);
      const filtrados = entorno.nombresActores.filter((nombre) => enCadena.includes(nombre));
      return {
        obtenido: `${filtrados.length} nombres en la cadena; ${enRepositorio.length} en el repositorio`,
        cumple: filtrados.length === 0 && entorno.nombresActores.every((nombre) => enRepositorio.includes(nombre)),
        evidencia: [`${eventos.length} eventos revisados`],
      };
    },
  },
];
