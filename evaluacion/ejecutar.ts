// Ejecuta los escenarios de evaluación, cada uno desde el estado inicial, y mide el gas y el tiempo
// de sus operaciones (sin contar la preparación del entorno).
import { type DatosEvaluacion, leerDatos, prepararEntorno } from "./entorno.js";
import { ESCENARIOS, type Escenario, type Resultado } from "./escenarios.js";

export interface Medicion extends Resultado {
  escenario: Omit<Escenario, "ejecutar">;
  bloqueInicial: number;
  transacciones: number;
  gas: bigint;
  milisegundos: number;
}

export async function ejecutarEvaluacion(
  datos: DatosEvaluacion = leerDatos(),
  escenarios: Escenario[] = ESCENARIOS,
): Promise<Medicion[]> {
  const mediciones: Medicion[] = [];
  for (const escenario of escenarios) {
    const entorno = await prepararEntorno(datos);
    try {
      const inicio = performance.now();
      let resultado: Resultado;
      try {
        resultado = await escenario.ejecutar(entorno);
      } catch (error) {
        resultado = { obtenido: `Error inesperado: ${(error as Error).message}`, cumple: false, evidencia: [] };
      }
      const milisegundos = performance.now() - inicio;

      let gas = 0n;
      let transacciones = 0;
      const ultimo = await entorno.ethers.provider.getBlockNumber();
      for (let numero = entorno.bloqueTrasPreparacion + 1; numero <= ultimo; numero++) {
        const bloque = await entorno.ethers.provider.getBlock(numero);
        gas += bloque?.gasUsed ?? 0n;
        transacciones += bloque?.transactions.length ?? 0;
      }

      const { ejecutar: _ejecutar, ...descripcion } = escenario;
      mediciones.push({
        ...resultado,
        escenario: descripcion,
        bloqueInicial: entorno.bloqueInicial,
        transacciones,
        gas,
        milisegundos,
      });
    } finally {
      await entorno.cerrar();
    }
  }
  return mediciones;
}

export function informeMarkdown(datos: DatosEvaluacion, mediciones: Medicion[], fecha: Date) {
  const cumplen = mediciones.filter((medicion) => medicion.cumple).length;
  const obra = datos.obras[0];
  const ficticios = datos.nota.includes("FICTICIOS");
  const filas = mediciones.map(
    (m) =>
      `| ${m.escenario.codigo} | ${m.escenario.titulo} | ${m.escenario.vulnerabilidad} | ${m.escenario.atiende} | ${m.escenario.esperado} | ${m.obtenido} | ${m.cumple ? "Sí" : "**No**"} |`,
  );
  const metricas = mediciones.map(
    (m) =>
      `| ${m.escenario.codigo} | ${m.bloqueInicial} | ${m.transacciones} | ${m.gas.toLocaleString("es-PE")} | ${m.milisegundos.toFixed(0)} |`,
  );
  const evidencias = mediciones.map(
    (m) => `- **${m.escenario.codigo}:** ${m.evidencia.join("; ") || "—"}`,
  );
  return `# Evaluación del prototipo

${ficticios ? "> **Datos ficticios.** Esta ejecución usa los datos de ejemplo de `datos/obras-ejemplo.json`. No sirve como resultado del Capítulo IV hasta repetirla con contratos del GORE Cusco publicados en el SEACE.\n" : ""}
- **Fecha de ejecución:** ${fecha.toISOString()}
- **Obra evaluada:** ${obra.codigo} · ${obra.descripcion}
- **Monto contratado:** S/ ${(obra.montoContratado / 100).toLocaleString("es-PE", { minimumFractionDigits: 2 })} (${obra.montoContratado} céntimos) · **Plazo:** ${obra.plazoDias} días
- **Resultado:** ${cumplen} de ${mediciones.length} escenarios cumplen lo esperado

Cada escenario se ejecutó en una red local nueva (bloque inicial 0) y con un repositorio documental vacío.

## Resultados por escenario

| Código | Escenario | Punto vulnerable | Regla o requerimiento | Resultado esperado | Resultado obtenido | Cumple |
|---|---|---|---|---|---|---|
${filas.join("\n")}

## Métricas de las operaciones

Cuentan solo las transacciones del escenario, sin el despliegue ni el registro de la obra. Una operación
que el contrato rechaza no llega a un bloque, por eso no suma transacciones ni gas. El tiempo
corresponde a la red local y no representa el de una red en producción.

| Código | Bloque inicial | Transacciones | Gas usado | Tiempo (ms) |
|---|---|---|---|---|
${metricas.join("\n")}

## Evidencia

${evidencias.join("\n")}
`;
}
