// Carga un escenario de demostración en la obra de ejemplo, para que la interfaz muestre un ciclo en
// curso. Requiere el nodo, el despliegue y el repositorio documental ya levantados:
//   npx hardhat run scripts/demostracion.ts --network localhost
// Los documentos son textos ficticios; quedan pendientes la liquidación y las acciones que se
// quieran probar desde la interfaz.
import { network } from "hardhat";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { calcularHash } from "../repositorio/repositorio.js";

const URL_REPOSITORIO = process.env.REPOSITORIO_URL ?? "http://127.0.0.1:3001";
const UN_PORCIENTO_DE = (monto: bigint) => monto / 100n;

const despliegue = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL("../interfaz/src/generado/despliegue.json", import.meta.url),
    ),
    "utf8",
  ),
);
// Por defecto, la obra de ejemplo. Con OBRA_INDICE=1 y DATOS_OBRAS=datos/obras-gore-cusco.json se ejecuta
// sobre la obra de simulación, que usa las cuentas 6, 7 y 8 y las cifras del convenio real.
const indice = Number(process.env.OBRA_INDICE ?? 0);
const obra = despliegue.obras[indice];
const datosObras = JSON.parse(
  readFileSync(
    fileURLToPath(new URL(`../${process.env.DATOS_OBRAS ?? "datos/obras-ejemplo.json"}`, import.meta.url)),
    "utf8",
  ),
);
const datosObra = datosObras.obras[indice];
const { ethers } = await network.create();
const firmantes = await ethers.getSigners();
const { representante: cr, residente: cs, supervisor: cv } = datosObra.actores;
const representante = firmantes[cr.cuenta];
const residente = firmantes[cs.cuenta];
const supervisor = firmantes[cv.cuenta];
const notarizacion = await ethers.getContractAt(
  "NotarizacionObra",
  obra.notarizacion,
);
const verificacion = await ethers.getContractAt(
  "VerificacionObra",
  obra.verificacion,
);

/** Como la interfaz: guarda el documento en el repositorio y devuelve su SHA-256. */
async function documento(texto: string, tipo: string) {
  const contenido = Buffer.from(`${texto}\n\nDocumento ficticio de demostración (simulación de control, no es un documento del GORE Cusco).`);
  const hash = calcularHash(contenido);
  const parametros = new URLSearchParams({
    obra: obra.codigo,
    tipo,
    nombre: `${tipo}-${hash.slice(2, 8)}.txt`,
  });
  const respuesta = await fetch(`${URL_REPOSITORIO}/api/documentos?${parametros}`, {
    method: "POST",
    body: contenido,
    headers: { "x-sha256": hash },
  });
  if (!respuesta.ok) {
    throw new Error(
      `El repositorio no aceptó el documento (${respuesta.status}). ¿Está corriendo npm run repositorio?`,
    );
  }
  return hash;
}

async function esperar(promesa: Promise<{ wait: () => Promise<unknown> }>) {
  await (await promesa).wait();
}

if ((await notarizacion.estado()) !== 0n) {
  throw new Error(
    "La obra de ejemplo ya tiene un contrato: reinicie el nodo y ejecute de nuevo npm run desplegar.",
  );
}

const montoOriginal = BigInt(datosObra.montoContratado);
const plazoOriginal = BigInt(datosObra.plazoDias);
const hashContrato = await documento(
  `Contrato de obra ${obra.codigo} por ${montoOriginal} céntimos y ${plazoOriginal} días`,
  "contrato",
);
await esperar(
  notarizacion.connect(residente).registrarContrato(hashContrato, montoOriginal, plazoOriginal),
);
for (const firmante of [residente, supervisor, representante]) {
  await esperar(notarizacion.connect(firmante).firmarContrato(hashContrato));
}
console.log("Contrato registrado y vigente con las tres firmas.");

async function adicional(id: bigint, porcentaje: bigint, autorizaciones: number[]) {
  const hash = await documento(
    `Expediente del adicional N.° ${id}: ${porcentaje} % del monto original`,
    "adicional",
  );
  await esperar(
    verificacion
      .connect(residente)
      .presentarAdicional(hash, UN_PORCIENTO_DE(montoOriginal) * porcentaje),
  );
  for (const tipo of autorizaciones) {
    const hashAutorizacion = await documento(
      `Resolución de autorización tipo ${tipo} del adicional N.° ${id}`,
      "autorizacion",
    );
    await esperar(
      verificacion
        .connect(representante)
        .registrarAutorizacion(id, tipo, hashAutorizacion),
    );
  }
  await esperar(verificacion.connect(supervisor).validarModificacion(id, hash));
}

await adicional(1n, 10n, [0]);
console.log("Adicional N.° 1 (10 %) con autorización de la gestión administrativa: válido.");
await adicional(2n, 10n, [0]);
console.log("Adicional N.° 2 (20 % acumulado) sin autorización del titular: inconsistencia.");

const hashAmpliacion = await documento(
  `Solicitud de ampliación de plazo por 30 días (plazo total ${plazoOriginal + 30n})`,
  "ampliacion",
);
await esperar(
  verificacion.connect(residente).presentarAmpliacion(hashAmpliacion, 30n, plazoOriginal + 30n),
);
await esperar(verificacion.connect(supervisor).validarModificacion(3n, hashAmpliacion));
console.log(`Ampliación N.° 3 de 30 días (plazo total ${plazoOriginal + 30n}): válida.`);

const hashPendiente = await documento(
  "Expediente del adicional N.° 4: 3 % del monto original",
  "adicional",
);
await esperar(
  verificacion
    .connect(residente)
    .presentarAdicional(hashPendiente, UN_PORCIENTO_DE(montoOriginal) * 3n),
);
console.log(
  "Adicional N.° 4 (3 %) presentado y pendiente: falta la autorización del representante y la validación del supervisor.",
);
