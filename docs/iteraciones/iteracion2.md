# Iteración 2: notarización del contrato

## Lo construido

| Historia | Resultado | Piloto | Copiloto |
|---|---|---|---|
| Notarización del contrato | Contrato `NotarizacionObra`, vínculo en `ControlAcceso` y sus pruebas | Rodrigo Oviedo | Marcela Ordoñez |

`NotarizacionObra` cubre RF02, RF03, RF10 y SLA-01 con estas operaciones:

- `registrarContrato`: el residente registra el hash SHA-256, el monto en céntimos y el plazo en días.
- `firmarContrato`: el residente, el supervisor y el representante firman; con la tercera firma el contrato queda vigente.
- `verificarDocumento`: indica si un hash coincide con la versión notarizada.
- `obtenerContrato`, `haFirmado`, `fechaFirma`, `estado` y `totalFirmas`: consultas del registro.

`ControlAcceso` suma `vincularNotarizacion` y `notarizacionDeObra`, para que cada obra quede unida a su contrato de notarización.

## Decisiones tomadas

- **Registrar no es firmar.** El residente registra y luego firma como los demás, de modo que cada firma queda en su propia transacción y evento (RNF02 y RNF05).
- **Cada firma indica el hash.** El firmante envía el hash del documento que revisó y se rechaza si no es el registrado. Así, nadie firma sin saber qué versión aprueba.
- **Estados del contrato.** `SinRegistrar`, `Pendiente` y `Vigente`. Solo un contrato vigente valida documentos, porque antes aún no está notarizado.
- **Despliegue por obra.** Solo el administrador puede desplegar la notarización y solo para una obra existente, como indica el apartado 3.2.5.
- **Vínculo definitivo.** El vínculo entre obra y notarización se hace una sola vez y exige que el contrato declare esa obra y esa capa de supervisión.
- **Sin documentos en la cadena.** Solo se guardan el hash, el monto, el plazo, las direcciones y las fechas (RNF04).

## Alcance y limitaciones

La iteración respeta el apartado 1.2.5 de la tesis: trabaja solo en la red local, no se integra con el SEACE ni con INFOBRAS, y no registra avance físico, valorizaciones ni cuadernos de obra. Los valores de las pruebas son de ejemplo; la evaluación con contratos publicados en el SEACE corresponde a una etapa posterior.

## Pendiente de definir

- **Contrato registrado con un error.** Un registro pendiente no puede corregirse. Si el residente se equivoca, los demás no deben firmarlo y el contrato queda pendiente, lo que bloquea esa obra. Hay que decidir si se admite anular un registro pendiente sin firmas, lo que no contradice RNF03 porque aún no es válido.
- **Lectura de los datos.** Las consultas son públicas para quien accede a la red, de modo que la restricción de RF10 y RF11 por rol solo puede aplicarse en la interfaz.
- **Vínculo de `VerificacionObra`.** Se agregará en la iteración 3 de la misma forma.

## Errores encontrados

No hubo fallos: las pruebas nuevas pasaron en su primera ejecución, y en esta iteración no se presentaron errores de entorno.

## Refactorizaciones

- La comprobación de que una obra existe se trasladó en `ControlAcceso` a la función interna `_exigirObra`, que ahora usan `obtenerObra` y `vincularNotarizacion`.

## Resultados de las pruebas

**45 de 45 pruebas correctas**: 20 de `ControlAcceso` y 25 de `NotarizacionObra`. La salida está en [`evidencias/iteracion2-pruebas.txt`](../../evidencias/iteracion2-pruebas.txt).

| Grupo de `NotarizacionObra` | Pruebas | Qué comprueba |
|---|---|---|
| Despliegue | 3 | Vínculo con su obra, solo el administrador y obra existente |
| Vínculo con la capa de supervisión | 5 | Registro único, permisos y contratos inválidos |
| RF02: registro del contrato | 3 | Registro, permisos y datos inválidos |
| RF03 y SLA-01: firmas | 7 | Pendiente, vigente, doble firma, hash distinto y cuentas no autorizadas |
| RF10: verificación de documentos | 3 | Documento original, alterado y contrato pendiente |
| RNF03: inmutabilidad | 3 | Sin funciones de edición, sin nuevo registro y sin más firmas |
| Separación entre obras | 1 | El contrato de una obra no afecta al de otra |

Además, la instalación con `npm ci` y las pruebas también pasaron desde un clon limpio, y `tsc --noEmit` terminó sin errores.

## Uso de asistencia de IA

El código, las pruebas y este resumen se generaron con Claude Code a partir de las instrucciones de los integrantes, a quienes corresponde revisarlos y validarlos.
