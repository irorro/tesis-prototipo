# Evaluación del prototipo (OE5)

La evaluación comprueba que el prototipo responde a los puntos vulnerables de la Tabla 7 de la tesis
(V1 a V5) mediante escenarios simulados. Corresponde a la actividad de evaluación de DSRM y sus
resultados alimentan el Capítulo IV.

## Cómo se ejecuta

```bash
npm run evaluar
```

El informe se guarda en `evidencias/evaluacion/evaluacion-AAAA-MM-DD.md`, junto con los datos en JSON.
El comando termina con error si algún escenario no cumple lo esperado. Además, `npm test` ejecuta los
mismos escenarios en cada corrida de las pruebas.

## Condiciones

- **Estado inicial.** Cada escenario se ejecuta en una red local nueva, que empieza en el bloque 0, y con
  un repositorio documental vacío. Ningún resultado depende de un escenario anterior.
- **Datos.** La obra, sus actores y su monto se leen de `datos/obras-ejemplo.json`. Los montos de cada
  escenario se expresan como porcentajes del monto contratado, así que la evaluación se repite con
  contratos reales sin cambiar el código.
- **Datos ficticios.** Mientras ese archivo tenga datos de ejemplo, el informe lo advierte y sus
  resultados no deben presentarse como resultados de la tesis. Para la evaluación definitiva se
  reemplazan por contratos del GORE Cusco publicados en el SEACE y se vuelve a ejecutar.
- **Métricas.** Para cada escenario se registran las transacciones, el gas y el tiempo de sus
  operaciones, sin contar la preparación. El tiempo es de la red local y no representa el de producción.

## Escenarios

| Código | Escenario | Punto vulnerable | Regla o requerimiento |
|---|---|---|---|
| E01 | Notarización del contrato con las tres firmas | V1, V2 | SLA-01, RF02, RF03 |
| E02 | Firma desde cuentas no autorizadas | V2 | RF03, RNF02 |
| E03 | Modificación sobre un contrato pendiente | V1 | SLA-01 |
| E04 | Intento de modificar un contrato notarizado | V1 | RNF03 |
| E05 | Detección de un documento alterado después de su notarización | V1 | RF10, RNF01 |
| E06 | Adicional dentro del 15 % con la autorización de la gestión administrativa | V3 | SLA-03, RF04, RF05 |
| E07 | Adicional acumulado entre el 15 % y el 30 % sin la autorización del titular | V3 | SLA-04, RF05, RF08 |
| E08 | Adicional entre el 30 % y el 50 % con el titular y la Contraloría | V3 | SLA-05, RF04 |
| E09 | Adicional que supera el tope legal del 50 % | V3 | SLA-06, RF08 |
| E10 | Modificación sin la firma del supervisor | V2 | SLA-02, RF07 |
| E11 | Ampliación de plazo sustentada | V4 | SLA-07, RF06 |
| E12 | Ampliación con un plazo total no sustentado | V4 | SLA-07, RF08 |
| E13 | Liquidación coherente con el contrato y las modificaciones válidas | V5 | SLA-08, RF09 |
| E14 | Liquidación con un monto distinto al vigente | V5 | SLA-08, RF08 |
| E15 | Permanencia de una inconsistencia y consulta del órgano de control | V3 a V5 | RF08, RF11, RNF03, RNF05 |
| E16 | Datos personales fuera de la cadena | — | RNF04, RF12 |

El código de cada escenario está en `evaluacion/escenarios.ts`, y la preparación del estado inicial,
en `evaluacion/entorno.ts`.

## Comprobaciones realizadas al construirla

- **Primera ejecución.** Cuatro escenarios aparecieron como no cumplidos por un error del propio
  código de evaluación: leía el nombre del error del contrato de un campo que Hardhat no rellena. Los
  contratos rechazaban correctamente las operaciones. Se corrigió la lectura y los 16 escenarios cumplen.
- **Fallo introducido a propósito.** Se desactivó la regla SLA-07 en `VerificacionObra` y la evaluación
  marcó E12 como no cumplido; luego se restauró el contrato. Esto muestra que la evaluación detecta un
  incumplimiento real.

## Lo que la evaluación no cubre

- **La interfaz web.** Los escenarios operan directamente con los contratos y el repositorio; la
  interfaz se comprueba en la demostración.
- **La autenticación de personas.** No hay: las cuentas son de prueba, como se declara en las limitaciones.
- **El rendimiento en producción.** Los tiempos y el gas son de una red local de un solo nodo.
