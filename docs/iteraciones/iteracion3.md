# Iteración 3: verificación de modificaciones y liquidación

## Lo construido

| Historia | Resultado | Piloto | Copiloto |
|---|---|---|---|
| Verificación de modificaciones | Contrato `VerificacionObra`, vínculo en `ControlAcceso` y sus pruebas | Marcela Ordoñez | Rodrigo Oviedo |
| Anulación de un contrato pendiente | `anularRegistroPendiente` en `NotarizacionObra` y sus pruebas | Rodrigo Oviedo | Marcela Ordoñez |

`VerificacionObra` cubre RF04 a RF09 y las reglas SLA-02 a SLA-08:

- **Presentación.** El residente presenta adicionales, deductivos, ampliaciones y la liquidación con el hash de su documento.
- **Autorizaciones.** El representante registra, para cada adicional, la autorización de la gestión administrativa, del titular de la entidad o la previa de la Contraloría.
- **Validación.** El supervisor valida enviando el hash que revisó. En ese momento se evalúa la regla que corresponde y la modificación queda como válida o como inconsistencia, con su motivo.
- **Consultas.** `montoVigente`, `plazoVigente`, `obtenerModificacion`, `hashAutorizacion` y `verificarDocumento`.

## Decisiones tomadas

**Decisiones de los autores sobre las reglas legales:**

- Un adicional de hasta el 15 % sin la autorización de la gestión administrativa se registra como inconsistencia.
- Los deductivos se registran como un adicional y quedan vinculados al adicional que reducen.
- En una ampliación, el residente envía los días y el nuevo plazo total, y SLA-07 compara ese total.
- Las liquidaciones parciales quedan fuera del alcance: solo se registra la liquidación final.
- Un contrato pendiente puede anularse solo si aún no tiene firmas.

**Decisiones de diseño:**

- **Firmas de cada modificación (SLA-02).** Presentarla equivale a la firma del residente y validarla, a la del supervisor. Sin la validación no se evalúa ni cuenta en ningún total.
- **Tramos acumulativos.** Cada adicional se evalúa con el acumulado de los adicionales válidos menos los deductivos válidos, contando el que se evalúa. Los límites son inclusivos: el 15 %, el 30 % y el 50 % exactos pertenecen a su tramo. Se usa aritmética entera en puntos básicos.
- **Autorizaciones por tramo.** Cada tramo exige solo las autorizaciones que indica la Tabla 11. Las autorizaciones se registran antes de la validación; después ya no se admiten.
- **Lo que no cuenta.** Una modificación inconsistente no suma al monto, al plazo ni al acumulado.
- **Deductivos.** Solo se vinculan a un adicional válido, y su suma no puede superar el monto de ese adicional; si lo supera, se registra una inconsistencia.
- **Liquidación.** No se presenta mientras haya modificaciones pendientes, y mientras está en curso no se admiten otras. Si su monto no coincide con el vigente, queda la inconsistencia y puede presentarse otra; si coincide, la obra queda liquidada y ya no admite modificaciones.
- **Vínculo definitivo.** `ControlAcceso` vincula cada obra con su verificación una sola vez, y solo si apunta a la notarización ya vinculada.

## Alcance y limitaciones

La iteración respeta el apartado 1.2.5: solo verifica la ejecución contractual, sin avance físico, valorizaciones ni cuadernos de obra, y en la red local. Los montos de las pruebas son de ejemplo; los contratos publicados en el SEACE se usarán en la evaluación.

## Pendiente de definir

- **Reglas de los deductivos.** La regla de que un deductivo no supere a su adicional es una decisión de diseño, no una norma citada en la tesis. Conviene confirmarla en las entrevistas en el GORE Cusco.
- **Lectura de los datos.** Igual que en la iteración 2, las consultas son públicas para quien accede a la red; restringir RF11 por rol corresponde a la interfaz.

## Errores encontrados

No hubo fallos: las pruebas nuevas pasaron en su primera ejecución. Para comprobar que las pruebas detectan errores reales, se introdujeron tres fallos a propósito en el contrato, y las pruebas detectaron los tres:

| Fallo introducido | Pruebas que fallaron |
|---|---|
| El tramo del 15 % pasa a ser del 16 % | 1 |
| El tope legal deja de admitir el 50 % exacto | 1 |
| La ampliación deja de sumar sus días al plazo | 2 |

## Refactorizaciones

- En `ControlAcceso`, la validación de un contrato por obra se trasladó a la función interna `_validarContratoPorObra`, que comparten `vincularNotarizacion` y `vincularVerificacion`.
- En `VerificacionObra`, la presentación de las cuatro modificaciones comparte la función interna `_presentar`, y cada regla se evalúa en una función propia.

## Resultados de las pruebas

**84 de 84 pruebas correctas**: 20 de `ControlAcceso`, 28 de `NotarizacionObra` y 36 de `VerificacionObra`. La salida está en [`evidencias/iteracion3-pruebas.txt`](../../evidencias/iteracion3-pruebas.txt).

| Grupo de `VerificacionObra` | Pruebas | Qué comprueba |
|---|---|---|
| Despliegue y vínculo | 5 | Unión a la notarización, permisos y vínculo único |
| SLA-01: contrato vigente | 1 | No se admiten modificaciones con el contrato pendiente |
| RF07 y SLA-02: firmas | 5 | Solo residente y supervisor, hash, eventos y datos inválidos |
| RF04: autorizaciones | 2 | Solo el representante, sin repetir y solo para adicionales pendientes |
| SLA-03 a SLA-06: tramos | 8 | Cada tramo con y sin sus autorizaciones, en los límites exactos |
| RF05: tramos acumulativos | 2 | Acumulado de adicionales válidos |
| Deductivos vinculados | 3 | Restan del acumulado, no superan su adicional y requieren un adicional válido |
| RF06 y SLA-07: ampliaciones | 2 | Plazo sustentado y no sustentado |
| RF09 y SLA-08: liquidación | 4 | Monto correcto, distinto, pendientes y obra liquidada |
| RF08: inconsistencias | 1 | Evento con su motivo y registro conservado |
| RF10: verificación de documentos | 1 | Documento evaluado, alterado y pendiente |
| RNF03: inmutabilidad | 2 | Sin funciones de edición y registro conservado |

`NotarizacionObra` suma 3 pruebas de la anulación. Además, la instalación con `npm ci` y las pruebas también pasaron desde un clon limpio, y `tsc --noEmit` terminó sin errores.

## Uso de asistencia de IA

El código, las pruebas y este resumen se generaron con Claude Code a partir de las instrucciones y decisiones de los integrantes, a quienes corresponde revisarlos y validarlos.
