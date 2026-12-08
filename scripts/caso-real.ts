// Reproduce en el prototipo el ciclo de mayores trabajos de la obra de saneamiento básico de Qhehuincha
// (Livitaca, Chumbivilcas), con los documentos reales descargados del Portal de Transparencia del GORE Cusco.
// Requiere el nodo, el repositorio y el despliegue hechos con las obras reales:
//   DATOS_OBRAS=datos/obras-gore-cusco.json npx hardhat run scripts/desplegar.ts --network localhost
//   npx hardhat run scripts/caso-real.ts --network localhost
// Los PDF se leen de la carpeta DOCUMENTOS_GORE (por defecto, la carpeta compartida de la tesis).
// Cifras (todas en las resoluciones): monto inicial del convenio S/ 14,845,332.69; mayores trabajos
// N.° 01 S/ 2,588,034.67 con deductivo N.° 01 S/ 518,028.21; N.° 02 S/ 214,115.44; N.° 03 S/ 272,126.84
// con deductivo N.° 02 S/ 33,911.02; monto modificado S/ 17,367,670.41 (RER 634-2023).
import { network } from "hardhat";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { calcularHash } from "../repositorio/repositorio.js";

const CARPETA =
  process.env.DOCUMENTOS_GORE ??
  "O:/Trabajos UAC/10-AB/SEMINARIO TALLER DE TESIS II - 10A/Contratos GORE Cusco - Portal de Transparencia";
const URL_REPOSITORIO = process.env.REPOSITORIO_URL ?? "http://127.0.0.1:3001";

const despliegue = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("../interfaz/src/generado/despliegue.json", import.meta.url)),
    "utf8",
  ),
);
const obra = despliegue.obras[0];
if (obra.codigo !== "CONVENIO-001-2022-GR-CUSCO") {
  throw new Error(
    "El despliegue no es el de la obra real: ejecute antes desplegar.ts con DATOS_OBRAS=datos/obras-gore-cusco.json",
  );
}
const { ethers } = await network.create();
const [, representante, residente, supervisor] = await ethers.getSigners();
const notarizacion = await ethers.getContractAt("NotarizacionObra", obra.notarizacion);
const verificacion = await ethers.getContractAt("VerificacionObra", obra.verificacion);

/** Sube el PDF real al repositorio, como lo hace la interfaz, y devuelve su SHA-256. */
async function documento(subcarpeta: string, archivo: string, tipo: string) {
  const contenido = readFileSync(join(CARPETA, subcarpeta, archivo));
  const hash = calcularHash(contenido);
  const parametros = new URLSearchParams({ obra: obra.codigo, tipo, nombre: archivo });
  const respuesta = await fetch(`${URL_REPOSITORIO}/api/documentos?${parametros}`, {
    method: "POST",
    body: contenido,
    headers: { "x-sha256": hash },
  });
  if (!respuesta.ok) {
    throw new Error(`El repositorio no aceptó ${archivo} (${respuesta.status}). ¿Está corriendo npm run repositorio?`);
  }
  console.log(`  documento ${archivo}: ${hash.slice(0, 14)}…`);
  return hash;
}
async function esperar(promesa: Promise<{ wait: () => Promise<unknown> }>) {
  await (await promesa).wait();
}
const RER = "02 Resoluciones Ejecutivas Regionales sobre obras";
const COI = "01 Contratos Obras por Impuesto (COI)";
const NOMBRE_ESTADO = ["Presentada", "Válida", "Inconsistente"];
const TITULAR = 1; // TipoAutorizacion.Titular

if ((await notarizacion.estado()) !== 0n) {
  throw new Error("La obra ya tiene contrato: reinicie el nodo y repita el despliegue.");
}

// RF02 y RF03: el contrato queda vigente con las tres firmas. El documento es el contrato de la
// entidad privada supervisora de esta misma obra (COI.004.2022), el único contrato de la obra publicado en el portal.
const hashContrato = await documento(COI, "COI.004.2022.pdf", "contrato");
await esperar(notarizacion.connect(residente).registrarContrato(hashContrato, 1_484_533_269n, 440n));
for (const firmante of [residente, supervisor, representante]) {
  await esperar(notarizacion.connect(firmante).firmarContrato(hashContrato));
}
console.log("Contrato vigente: S/ 14,845,332.69 y 440 días.");

/** Presenta un adicional, registra la autorización del titular (la resolución) y lo valida. */
async function adicional(id: bigint, centimos: bigint, resolucion: string, etiqueta: string) {
  const hash = await documento(RER, resolucion, "adicional");
  await esperar(verificacion.connect(residente).presentarAdicional(hash, centimos));
  await esperar(verificacion.connect(representante).registrarAutorizacion(id, TITULAR, hash));
  await esperar(verificacion.connect(supervisor).validarModificacion(id, hash));
  const m = await verificacion.obtenerModificacion(id);
  console.log(
    `${etiqueta}: ${NOMBRE_ESTADO[Number(m.estado)]}, acumulado ${Number(m.porcentajeAcumuladoBps) / 100} % del monto original.`,
  );
}
async function deductivo(id: bigint, centimos: bigint, idAdicional: bigint, resolucion: string, etiqueta: string) {
  const hash = await documento(RER, resolucion, "deductivo");
  await esperar(verificacion.connect(residente).presentarDeductivo(hash, centimos, idAdicional));
  await esperar(verificacion.connect(supervisor).validarModificacion(id, hash));
  const m = await verificacion.obtenerModificacion(id);
  console.log(`${etiqueta}: ${NOMBRE_ESTADO[Number(m.estado)]}.`);
}

await adicional(1n, 258_803_467n, "RER.0300.2023.pdf", "Mayores trabajos N.° 01 (RER 300-2023)");
await deductivo(2n, 51_802_821n, 1n, "RER.0300.2023.pdf", "Deductivo N.° 01 (RER 300-2023)");
await adicional(3n, 21_411_544n, "RER.0570.2023.pdf", "Mayores trabajos N.° 02 (RER 570-2023)");
await adicional(4n, 27_212_684n, "RER.0634.2023.pdf", "Mayores trabajos N.° 03 (RER 634-2023)");
await deductivo(5n, 3_391_102n, 4n, "RER.0634.2023.pdf", "Deductivo N.° 02 (RER 634-2023)");

const vigente = await verificacion.montoVigente();
console.log(`Monto vigente en la cadena: S/ ${(Number(vigente) / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`);
console.log("Monto modificado según la RER 634-2023:   S/ 17,367,670.41");
if (vigente !== 1_736_767_041n) {
  throw new Error("El monto vigente no coincide con el de la resolución");
}
console.log("Coincide: el prototipo reproduce el monto modificado que publicó el GORE Cusco.");
