# Evaluación del prototipo


- **Fecha de ejecución:** 2026-12-08T06:19:40.223Z
- **Obra evaluada:** CONVENIO-001-2022-GR-CUSCO · Mejoramiento y ampliación del servicio de saneamiento básico en los sectores de Jauchillica, Cerropampa, Pullahuayo, Sipina, Huancoma, Condorpampa, Soromaque, Huacachara y Pucuto de la C.C. de Qhehuincha, distrito de Livitaca, provincia de Chumbivilcas
- **Monto contratado:** S/ 14,845,332.69 (1484533269 céntimos) · **Plazo:** 440 días
- **Resultado:** 16 de 16 escenarios cumplen lo esperado

Cada escenario se ejecutó en una red local nueva (bloque inicial 0) y con un repositorio documental vacío.

## Resultados por escenario

| Código | Escenario | Punto vulnerable | Regla o requerimiento | Resultado esperado | Resultado obtenido | Cumple |
|---|---|---|---|---|---|---|
| E01 | Notarización del contrato con las tres firmas | V1, V2 | SLA-01, RF02, RF03 | El contrato queda vigente solo con las firmas del residente, el supervisor y el representante | Pendiente con 0, 1 y 2 firmas; vigente con 3 firmas | Sí |
| E02 | Firma desde cuentas no autorizadas | V2 | RF03, RNF02 | La red rechaza la firma del administrador, del órgano de control y de una cuenta ajena | 3 de 3 intentos rechazados; firmas registradas: 0 | Sí |
| E03 | Modificación sobre un contrato pendiente | V1 | SLA-01 | Un contrato sin las tres firmas no admite modificaciones | Rechazada (ContratoNoVigente) con 2 de 3 firmas | Sí |
| E04 | Intento de modificar un contrato notarizado | V1 | RNF03 | Un nuevo registro, la anulación o una nueva firma se rechazan y el registro original queda intacto | Registrar de nuevo: ContratoYaRegistrado; anular: ContratoConFirmas; volver a firmar: FirmaYaRegistrada; contrato intacto | Sí |
| E05 | Detección de un documento alterado después de su notarización | V1 | RF10, RNF01 | El documento original coincide y el alterado en un solo byte deja de coincidir | Original: coincide; alterado: no coincide | Sí |
| E06 | Adicional dentro del 15 % con la autorización de la gestión administrativa | V3 | SLA-03, RF04, RF05 | Se registra como válido, incluso en el 15 % exacto | Válida (acumulado 14.99 %) | Sí |
| E07 | Adicional acumulado entre el 15 % y el 30 % sin la autorización del titular | V3 | SLA-04, RF05, RF08 | Queda como inconsistencia por falta de la autorización del tramo | Inconsistente: falta la autorización del titular (acumulado 19.99 %) | Sí |
| E08 | Adicional entre el 30 % y el 50 % con el titular y la Contraloría | V3 | SLA-05, RF04 | Se registra como válido, incluso en el 50 % exacto | Válida (acumulado 49.99 %) | Sí |
| E09 | Adicional que supera el tope legal del 50 % | V3 | SLA-06, RF08 | Queda como inconsistencia aunque tenga todas las autorizaciones | Inconsistente: excede el tope legal (acumulado 50 %) | Sí |
| E10 | Modificación sin la firma del supervisor | V2 | SLA-02, RF07 | No se evalúa ni cuenta, y nadie más que el supervisor puede validarla | Presentada; 3 de 3 validaciones ajenas rechazadas; monto vigente sin cambio | Sí |
| E11 | Ampliación de plazo sustentada | V4 | SLA-07, RF06 | Se registra y el plazo vigente suma los días aprobados | Válida; plazo vigente 470 días | Sí |
| E12 | Ampliación con un plazo total no sustentado | V4 | SLA-07, RF08 | Queda como inconsistencia y no cambia el plazo vigente | Inconsistente: plazo no sustentado; plazo vigente 470 días | Sí |
| E13 | Liquidación coherente con el contrato y las modificaciones válidas | V5 | SLA-08, RF09 | Se registra y la obra queda liquidada | Válida; obra liquidada: sí | Sí |
| E14 | Liquidación con un monto distinto al vigente | V5 | SLA-08, RF08 | Queda como inconsistencia para el órgano de control y la obra no se cierra | Inconsistente: el monto no coincide con el monto vigente; obra liquidada: no | Sí |
| E15 | Permanencia de una inconsistencia y consulta del órgano de control | V3 a V5 | RF08, RF11, RNF03, RNF05 | La inconsistencia no puede reevaluarse y el historial la muestra con su autor y fecha | Reevaluación: ModificacionYaEvaluada; historial de 9 eventos con la inconsistencia; estado Inconsistente: excede el tope legal (acumulado 59.99 %) | Sí |
| E16 | Datos personales fuera de la cadena | — | RNF04, RF12 | Los nombres de los actores solo están en el repositorio documental | 0 nombres en la cadena; 3 en el repositorio | Sí |

## Métricas de las operaciones

Cuentan solo las transacciones del escenario, sin el despliegue ni el registro de la obra. Una operación
que el contrato rechaza no llega a un bloque, por eso no suma transacciones ni gas. El tiempo
corresponde a la red local y no representa el de una red en producción.

| Código | Bloque inicial | Transacciones | Gas usado | Tiempo (ms) |
|---|---|---|---|---|
| E01 | 0 | 4 | 378,210 | 34 |
| E02 | 0 | 1 | 168,049 | 33 |
| E03 | 0 | 3 | 291,693 | 21 |
| E04 | 0 | 4 | 378,210 | 29 |
| E05 | 0 | 4 | 378,210 | 48 |
| E06 | 0 | 7 | 799,348 | 48 |
| E07 | 0 | 10 | 1,183,868 | 61 |
| E08 | 0 | 8 | 861,508 | 48 |
| E09 | 0 | 9 | 896,863 | 53 |
| E10 | 0 | 6 | 621,734 | 39 |
| E11 | 0 | 6 | 737,021 | 33 |
| E12 | 0 | 8 | 1,059,110 | 45 |
| E13 | 0 | 13 | 1,798,571 | 89 |
| E14 | 0 | 9 | 1,121,786 | 57 |
| E15 | 0 | 8 | 836,869 | 52 |
| E16 | 0 | 7 | 799,396 | 48 |

## Evidencia

- **E01:** hash del contrato 0xcc4a5b039ba4f0a5e96bd7d6e167dbecc16b86046b8d79201c3f5728ae67a2c1; evento ContratoVigente en el bloque 11
- **E02:** error NoEsFirmante; error NoEsFirmante; error NoEsFirmante
- **E03:** error ContratoNoVigente; modificaciones registradas: 0
- **E04:** hash notarizado 0x82a829d407118d99e45e7f547f36e5436aa4c586a58c62d64ebffc88be43c718; monto 1484533269, plazo 440
- **E05:** hash notarizado 0x82a829d407118d99e45e7f547f36e5436aa4c586a58c62d64ebffc88be43c718; hash del archivo alterado 0x240b1ba8787670cbc736e870304bf16fab2f47136272ef3722ee67465240ec27
- **E06:** monto 222679990 céntimos
- **E07:** acumulado 19.99 %
- **E08:** monto 742266634 céntimos
- **E09:** monto vigente sin cambio: 1484533269 céntimos
- **E10:** error NoEsSupervisor; error NoEsSupervisor; error NoEsSupervisor
- **E11:** plazo declarado 470 días
- **E12:** plazo declarado 500 días frente a 480 sustentados
- **E13:** monto liquidado 1588450597 = original + adicional válido − deductivo (el adicional inconsistente no cuenta)
- **E14:** monto presentado 1662677261 frente a 1632986595 vigente
- **E15:** evento InconsistenciaRegistrada en el bloque 15, fecha 2026-12-08T06:19:53.000Z
- **E16:** 12 eventos revisados
