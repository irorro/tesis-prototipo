// Comprueba en cada ejecución de las pruebas que todos los escenarios de evaluación cumplen lo
// esperado, para que un cambio en los contratos no rompa la evaluación sin que se note (RNF08).
import { expect } from "chai";
import { ejecutarEvaluacion } from "../evaluacion/ejecutar.js";
import { ESCENARIOS } from "../evaluacion/escenarios.js";

describe("Escenarios de evaluación", function () {
  for (const escenario of ESCENARIOS) {
    it(`${escenario.codigo}: ${escenario.titulo}`, async function () {
      const [medicion] = await ejecutarEvaluacion(undefined, [escenario]);

      expect(medicion.bloqueInicial, "parte de una red nueva").to.equal(0);
      expect(medicion.cumple, medicion.obtenido).to.equal(true);
    });
  }
});
