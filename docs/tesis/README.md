# Material para la tesis

Figuras y capturas del prototipo para el documento de la tesis, con un título y una nota propuestos
en formato APA. Las imágenes no llevan el título dentro: el número, el título y la nota se escriben en
el documento. La numeración es provisional; ajústenla a la secuencia de figuras de la tesis.

> **Avance preliminar.** Las figuras de resultados y las capturas usan los datos ficticios de
> `datos/obras-ejemplo.json`. Antes de la versión final hay que repetir la evaluación con contratos del
> GORE Cusco publicados en el SEACE y regenerar todo con los comandos del final.

## Capturas de la interfaz (capítulo III, desarrollo del prototipo)

Las capturas están en `capturas/`, a doble resolución (ancho de 2200 a 3200 píxeles).

| Archivo | Título propuesto | Qué muestra | Requerimiento | Apartado sugerido |
|---|---|---|---|---|
| `01-eleccion-de-perfil.png` | Pantalla de inicio: elección del perfil | Los perfiles agrupados por obra y por función de supervisión | RNF06 | Interfaz web (iteración 4) |
| `02-residente-obra-y-tareas.png` | Vista de la obra para el residente | Etapas del contrato y tareas pendientes según el rol | RNF06 | Interfaz web |
| `03-residente-presentar-modificacion.png` | Formulario para presentar una modificación | Adicional, deductivo, ampliación o liquidación con su documento de sustento | RF04, RF06, RF09 | Verificación de modificaciones |
| `04-contrato-firmas-y-constancia.png` | Contrato notarizado con sus tres firmas | Monto, plazo, firmas con su bloque y constancia de registro en la cadena | RF02, RF03, SLA-01 | Notarización del contrato |
| `05-modificaciones-y-tramos.png` | Monto y plazo vigentes frente a los tramos legales | Medidor del porcentaje de adicionales frente a los límites del 15 %, 30 % y 50 % | RF05, SLA-03 a SLA-06 | Verificación de modificaciones |
| `06-modificaciones-evaluadas.png` | Modificaciones evaluadas con sus constancias | Una aprobada, una observada con su base legal, una ampliación y una en revisión | RF07, RF08, SLA-02 | Verificación de modificaciones |
| `07-representante-autorizacion.png` | Registro de la autorización de un adicional | El representante adjunta la resolución que autoriza el tramo | RF04 | Verificación de modificaciones |
| `08-tablero-de-fiscalizacion.png` | Tablero de fiscalización del órgano de control | Indicadores generales y estado de cada obra leído de la cadena | RF11 | Consulta del órgano de control |
| `09-indicadores-de-alerta.png` | Indicadores de alerta de una obra | Cada alerta con la regla SLA que la origina | RF08, RF11 | Consulta del órgano de control |
| `10-verificacion-documento-autentico.png` | Verificación de un documento auténtico | Cinco comprobaciones: huella, búsqueda, sello en la cadena, firmas e integridad del bloque | RF10, RNF01 | Verificación de documentos |
| `11-verificacion-documento-alterado.png` | Verificación de un documento alterado | El mismo contrato con un carácter añadido deja de coincidir | RF10, RNF01 | Verificación de documentos |
| `12-historia-de-la-obra.png` | Historia completa de la obra | Línea de tiempo con fecha, autor, bloque y transacción de cada operación | RF11, RNF05 | Consulta del órgano de control |
| `13-historia-filtrada-inconsistencias.png` | Historia filtrada por inconsistencias | Solo las inconsistencias registradas, que no pueden borrarse | RF08, RNF03 | Consulta del órgano de control |
| `14-administrador.png` | Vista del administrador | Registro de obras y asignación de cuentas a los roles | RF01 | Control de acceso |
| `15-cuenta-sin-permisos.png` | Acceso con una cuenta sin rol | El sistema no permite operar a quien no tiene un papel en la obra | RF01, RNF02 | Control de acceso |
| `16-monitor-de-la-red.png` | Monitor de la red local | Flujo de transacciones por actor, contrato y resultado; cadena de bloques enlazada | RNF05, RNF03 | Demostración o anexos |

**Nota sugerida para todas las capturas:** *Nota.* Captura del prototipo en la red local de prueba
(chainId 31337) con datos ficticios de una obra de ejemplo. Elaboración propia.

## Figuras de resultados (capítulo IV)

Las figuras están en `figuras/`, a 300 ppp.

| Archivo | Título propuesto | Nota sugerida |
|---|---|---|
| `figura-pruebas-por-conjunto.png` | Pruebas automatizadas por conjunto | 115 pruebas, todas aprobadas, ejecutadas con `npx hardhat test`. Elaboración propia. |
| `figura-cobertura-reglas.png` | Reglas y requerimientos comprobados por cada escenario de evaluación | Cada celda marcada indica que el escenario comprueba esa regla o requerimiento. Elaboración propia. |
| `figura-gas-por-escenario.png` | Gas consumido por escenario de evaluación | Solo cuentan las transacciones del escenario, sin el despliegue. Una operación rechazada no consume gas porque no llega a un bloque. Elaboración propia. |
| `figura-transacciones-por-escenario.png` | Transacciones registradas por escenario de evaluación | Elaboración propia con datos de la red local de prueba. |

## Tablas de resultados

### Pruebas automatizadas

| Conjunto | Qué comprueba | Pruebas |
|---|---|---|
| ControlAcceso | Registro de obras, roles por obra y rechazo de cuentas no autorizadas | 20 |
| NotarizacionObra | Registro del contrato, multifirma, anulación y verificación de documentos | 28 |
| VerificacionObra | Adicionales, deductivos, ampliaciones, liquidación y reglas SLA-02 a SLA-08 | 36 |
| Repositorio documental | Almacenamiento fuera de la cadena enlazado por hash | 7 |
| Ciclo contractual de extremo a extremo | Recorrido completo, del registro de la obra a la liquidación | 8 |
| Escenarios de evaluación | Los 16 escenarios E01 a E16 | 16 |
| **Total** | | **115** |

### Escenarios de evaluación

El detalle de cada escenario (resultado esperado, obtenido y evidencia) está en
`evidencias/evaluacion/evaluacion-2026-11-07.md`. Resumen:

| Resultado | Cantidad |
|---|---|
| Escenarios ejecutados | 16 |
| Cumplen el resultado esperado | 16 |
| Reglas SLA comprobadas | 8 de 8 (SLA-01 a SLA-08) |
| Requerimientos funcionales comprobados | 11 de 12 (RF01 se comprueba en las pruebas de ControlAcceso) |
| Requerimientos no funcionales comprobados | 5 de 8 (RNF01 a RNF05) |

Los requerimientos RNF06 (usabilidad), RNF07 (costo) y RNF08 (verificabilidad) no se miden con un
escenario: RNF06 se evidencia con las capturas, RNF07 con el uso de la red local y RNF08 con las 115
pruebas automatizadas.

## Cómo se regenera

Con la demostración en marcha (ver el README principal):

```bash
npm run capturas
```

```bash
npx hardhat test > evidencias/pruebas-actuales.txt
```

```bash
python scripts/figuras-tesis.py evidencias/pruebas-actuales.txt evidencias/evaluacion/<informe>.json
```
