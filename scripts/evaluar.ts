// Ejecuta la evaluación del prototipo (OE5) y guarda el informe en evidencias/evaluacion/:
//   npm run evaluar
// Cada escenario parte de una red local nueva y de un repositorio vacío. Los datos de la obra se
// leen de datos/obras-ejemplo.json: al reemplazarlos por contratos del SEACE, basta volver a ejecutarlo.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { leerDatos } from "../evaluacion/entorno.js";
import { ejecutarEvaluacion, informeMarkdown } from "../evaluacion/ejecutar.js";

const datos = leerDatos();
const fecha = new Date();
const mediciones = await ejecutarEvaluacion(datos);

const carpeta = fileURLToPath(new URL("../evidencias/evaluacion/", import.meta.url));
mkdirSync(carpeta, { recursive: true });
const nombre = `evaluacion-${fecha.toISOString().slice(0, 10)}`;
writeFileSync(`${carpeta}${nombre}.md`, informeMarkdown(datos, mediciones, fecha));
writeFileSync(
  `${carpeta}${nombre}.json`,
  JSON.stringify(
    { fecha: fecha.toISOString(), datosFicticios: datos.nota.includes("FICTICIOS"), mediciones },
    (_, valor) => (typeof valor === "bigint" ? valor.toString() : valor),
    2,
  ),
);

for (const medicion of mediciones) {
  console.log(
    `${medicion.cumple ? "CUMPLE   " : "NO CUMPLE"} ${medicion.escenario.codigo} ${medicion.escenario.titulo}: ${medicion.obtenido}`,
  );
}
const fallidos = mediciones.filter((medicion) => !medicion.cumple).length;
console.log(
  `\n${mediciones.length - fallidos} de ${mediciones.length} escenarios cumplen. Informe en evidencias/evaluacion/${nombre}.md`,
);
process.exitCode = fallidos === 0 ? 0 : 1;
