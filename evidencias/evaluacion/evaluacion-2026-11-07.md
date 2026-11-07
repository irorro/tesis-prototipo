# Evaluación del prototipo

> **Datos ficticios.** Esta ejecución usa los datos de ejemplo de `datos/obras-ejemplo.json`. No sirve como resultado del Capítulo IV hasta repetirla con contratos del GORE Cusco publicados en el SEACE.

- **Fecha de ejecución:** 2026-11-07T18:12:13.832Z
- **Obra evaluada:** OBRA-EJEMPLO-001 · Mejoramiento de institución educativa de ejemplo (ficticio)
- **Monto contratado:** S/ 2,500,000.00 (250000000 céntimos) · **Plazo:** 180 días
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
| E06 | Adicional dentro del 15 % con la autorización de la gestión administrativa | V3 | SLA-03, RF04, RF05 | Se registra como válido, incluso en el 15 % exacto | Válida (acumulado 15 %) | Sí |
| E07 | Adicional acumulado entre el 15 % y el 30 % sin la autorización del titular | V3 | SLA-04, RF05, RF08 | Queda como inconsistencia por falta de la autorización del tramo | Inconsistente: falta la autorización del titular (acumulado 20 %) | Sí |
| E08 | Adicional entre el 30 % y el 50 % con el titular y la Contraloría | V3 | SLA-05, RF04 | Se registra como válido, incluso en el 50 % exacto | Válida (acumulado 50 %) | Sí |
| E09 | Adicional que supera el tope legal del 50 % | V3 | SLA-06, RF08 | Queda como inconsistencia aunque tenga todas las autorizaciones | Inconsistente: excede el tope legal (acumulado 50.01 %) | Sí |
| E10 | Modificación sin la firma del supervisor | V2 | SLA-02, RF07 | No se evalúa ni cuenta, y nadie más que el supervisor puede validarla | Presentada; 3 de 3 validaciones ajenas rechazadas; monto vigente sin cambio | Sí |
| E11 | Ampliación de plazo sustentada | V4 | SLA-07, RF06 | Se registra y el plazo vigente suma los días aprobados | Válida; plazo vigente 210 días | Sí |
| E12 | Ampliación con un plazo total no sustentado | V4 | SLA-07, RF08 | Queda como inconsistencia y no cambia el plazo vigente | Inconsistente: plazo no sustentado; plazo vigente 210 días | Sí |
| E13 | Liquidación coherente con el contrato y las modificaciones válidas | V5 | SLA-08, RF09 | Se registra y la obra queda liquidada | Válida; obra liquidada: sí | Sí |
| E14 | Liquidación con un monto distinto al vigente | V5 | SLA-08, RF08 | Queda como inconsistencia para el órgano de control y la obra no se cierra | Inconsistente: el monto no coincide con el monto vigente; obra liquidada: no | Sí |
| E15 | Permanencia de una inconsistencia y consulta del órgano de control | V3 a V5 | RF08, RF11, RNF03, RNF05 | La inconsistencia no puede reevaluarse y el historial la muestra con su autor y fecha | Reevaluación: ModificacionYaEvaluada; historial de 9 eventos con la inconsistencia; estado Inconsistente: excede el tope legal (acumulado 60 %) | Sí |
| E16 | Datos personales fuera de la cadena | — | RNF04, RF12 | Los nombres de los actores solo están en el repositorio documental | 0 nombres en la cadena; 3 en el repositorio | Sí |

## Métricas de las operaciones

Cuentan solo las transacciones del escenario, sin el despliegue ni el registro de la obra. Una operación
que el contrato rechaza no llega a un bloque, por eso no suma transacciones ni gas. El tiempo
corresponde a la red local y no representa el de una red en producción.

| Código | Bloque inicial | Transacciones | Gas usado | Tiempo (ms) |
|---|---|---|---|---|
| E01 | 0 | 4 | 378,198 | 27 |
| E02 | 0 | 1 | 168,037 | 24 |
| E03 | 0 | 3 | 291,681 | 17 |
| E04 | 0 | 4 | 378,198 | 25 |
| E05 | 0 | 4 | 378,198 | 19 |
| E06 | 0 | 7 | 799,336 | 36 |
| E07 | 0 | 10 | 1,183,856 | 54 |
| E08 | 0 | 8 | 861,496 | 43 |
| E09 | 0 | 9 | 896,851 | 50 |
| E10 | 0 | 6 | 621,710 | 35 |
| E11 | 0 | 6 | 736,997 | 31 |
| E12 | 0 | 8 | 1,059,074 | 44 |
| E13 | 0 | 13 | 1,798,547 | 79 |
| E14 | 0 | 9 | 1,121,762 | 52 |
| E15 | 0 | 8 | 836,857 | 48 |
| E16 | 0 | 7 | 799,384 | 43 |

## Evidencia

- **E01:** hash del contrato 0xcc4a5b039ba4f0a5e96bd7d6e167dbecc16b86046b8d79201c3f5728ae67a2c1; evento ContratoVigente en el bloque 11
- **E02:** error NoEsFirmante; error NoEsFirmante; error NoEsFirmante
- **E03:** error ContratoNoVigente; modificaciones registradas: 0
- **E04:** hash notarizado 0x62cac68e81182b27b50dbee91760cf59ebde40206baa693aa4e633c4a89512ae; monto 250000000, plazo 180
- **E05:** hash notarizado 0x62cac68e81182b27b50dbee91760cf59ebde40206baa693aa4e633c4a89512ae; hash del archivo alterado 0x478a85d3aa55c069fc441ff5082c5c8f1694b205c160a8807d07eb8161bf9414
- **E06:** monto 37500000 céntimos
- **E07:** acumulado 20 %
- **E08:** monto 125000000 céntimos
- **E09:** monto vigente sin cambio: 250000000 céntimos
- **E10:** error NoEsSupervisor; error NoEsSupervisor; error NoEsSupervisor
- **E11:** plazo declarado 210 días
- **E12:** plazo declarado 240 días frente a 220 sustentados
- **E13:** monto liquidado 267500000 = original + adicional válido − deductivo (el adicional inconsistente no cuenta)
- **E14:** monto presentado 280000000 frente a 275000000 vigente
- **E15:** evento InconsistenciaRegistrada en el bloque 15, fecha 2026-11-07T18:12:27.000Z
- **E16:** 12 eventos revisados
