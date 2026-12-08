# Material para la tesis

Figuras y capturas del prototipo para el documento de la tesis, con un título y una nota propuestos
en formato APA. Las imágenes no llevan el título dentro: el número, el título y la nota se escriben en
el documento. La numeración de la tesis está en la tabla «Numeración en la tesis» al final de este archivo.

> **Datos.** Las capturas y las figuras de resultados usan las cifras publicadas por el GORE Cusco en su
> Portal de Transparencia (Convenio de Inversión N.° 001-2022-GR CUSCO y sus resoluciones ejecutivas
> regionales), en `datos/obras-gore-cusco.json`. Las partes que el caso real no cubre (inconsistencias,
> ampliación, adicional pendiente) se muestran sobre una obra marcada como simulación. Ver
> `caso-real-gore-cusco.md` para el detalle y sus límites. Los contratos del SEACE y la entrevista en el
> GORE Cusco siguen pendientes.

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

| `17-simulacion-modificaciones-observadas.png` | Modificaciones observadas en la obra de simulación | Adicionales que superan el tramo sin autorización y una ampliación, evaluados por las reglas SLA | RF05, RF06, RF08, SLA-03 a SLA-07 | Verificación de modificaciones |
| `18-alertas-obra-real.png` | Indicadores de alerta de la obra real | Obra del convenio con sus adicionales y deductivos autorizados; muestra la alerta informativa SLA-04 (16.99 % exige la autorización del titular, que consta) y el estado «Revisar» | RF08, RF11 | Caso real (capítulo IV) |
| `19-simulacion-historia-inconsistencias.png` | Historia de la obra de simulación filtrada por inconsistencias | Inconsistencias registradas con su regla SLA | RF08, RNF03 | Consulta del órgano de control |

**Nota sugerida para las capturas 01 a 16 y 18:** *Nota.* Captura del prototipo en la red local de prueba
(chainId 31337) con las cifras publicadas por el GORE Cusco para el Convenio de Inversión N.° 001-2022-GR
CUSCO. Las cuentas son de prueba. Elaboración propia.

**Nota sugerida para las capturas 17 y 19:** *Nota.* Captura del prototipo sobre una obra de simulación
(no es un registro real) con las cifras del mismo convenio. Elaboración propia.

## Evidencia del entorno de desarrollo y del caso real

Las capturas de VS Code, del Explorador de archivos y del Portal de Transparencia están en
`capturas-entorno/`. Sirven de evidencia del apartado 3.3 (metodología) y del caso real.

| Archivo | Título propuesto | Qué muestra |
|---|---|---|
| `E01-contrato-verificacionobra-sol.jpg` | Contrato inteligente VerificacionObra en VS Code | Código Solidity de las reglas SLA |
| `E02-contrato-controlacceso-sol.jpg` | Contrato inteligente ControlAcceso en VS Code | Registro de obras y roles por obra |
| `E03-configuracion-hardhat.jpg` | Configuración de Hardhat 3 | Compilador 0.8.34 fijado y red `localhost` (127.0.0.1:8545) |
| `E04-repositorio-esquema-sqlite.jpg` | Esquema del repositorio documental | Tablas obras, actores y documentos |
| `E05-sqlite-tabla-actores.jpg` | Tabla `actores` del repositorio SQLite | Cuentas de prueba por rol y obra |
| `E06-sqlite-tabla-documentos.jpg` | Tabla `documentos` del repositorio SQLite | Documentos del caso real identificados por su SHA-256 |
| `E07-sqlite-tabla-obras.jpg` | Tabla `obras` del repositorio SQLite | Obra real y obra de simulación |
| `E08-script-caso-real.jpg` | Script que registra el caso real | Contrato, adicionales, deductivos y autorizaciones |
| `E09-pruebas-inicio.jpg` | Salida de las pruebas automatizadas (inicio) | Conjuntos de prueba |
| `E10-pruebas-115-aprobadas.jpg` | Salida de las pruebas automatizadas (final) | 115 pruebas aprobadas |
| `E11-informe-evaluacion-16-escenarios.jpg` | Informe de evaluación del 8 de diciembre de 2026 | 16 escenarios sobre las cifras de la obra real |
| `E12-datos-obra-real-gore-cusco.jpg` | Datos de la obra real en `obras-gore-cusco.json` | Monto, plazo y actores del convenio |
| `E13-integracion-continua.jpg` | Flujo de integración continua | Compilación y pruebas en cada push |
| `E14-carpeta-resoluciones-ejecutivas.jpg` | Carpeta de resoluciones ejecutivas regionales descargadas | 176 PDF del Portal de Transparencia |
| `E15-carpeta-contratos-coi.jpg` | Carpeta de contratos de Obras por Impuesto descargados | 53 PDF del Portal de Transparencia |
| `E16-portal-transparencia-documento-normativo-25.png` | Portal de Transparencia: Contratos Obras por Impuesto | Fuente de los contratos |
| `E17-portal-transparencia-documento-normativo-2.png` | Portal de Transparencia: Resoluciones Ejecutivas Regionales | Fuente de las resoluciones |

**Nota sugerida:** *Nota.* Captura tomada el 8 de diciembre de 2026. Elaboración propia. En las capturas
del portal, la fuente es el Portal de Transparencia del Gobierno Regional de Cusco.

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
`evidencias/evaluacion/evaluacion-2026-12-08.md` (cifras de la obra real; la corrida anterior, con datos
de ejemplo, es `evaluacion-2026-11-07.md`). Resumen:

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

## Numeración en la tesis

Cada figura del documento de Google lleva un marcador amarillo «PEGAR AQUÍ LA CAPTURA» con el archivo
que corresponde. Las imágenes no se pudieron insertar desde el repositorio; hay que pegarlas a mano.

| Figura | Archivo | Apartado |
|---|---|---|
| 14 | `figuras/figura-modelo-despliegue.png` (fuente: diapositiva 13 de `figuras/fuentes/Figuras del marco teorico.pptx`) | 3.2.5 |
| 15 | `capturas/14-administrador.png` | 3.3.1 |
| 16 | `capturas/15-cuenta-sin-permisos.png` | 3.3.1 |
| 17 | `capturas/01-eleccion-de-perfil.png` | 3.3.1 |
| 18 | `capturas/04-contrato-firmas-y-constancia.png` | 3.3.2 |
| 19 | `capturas/10-verificacion-documento-autentico.png` | 3.3.2 |
| 20 | `capturas/11-verificacion-documento-alterado.png` | 3.3.2 |
| 21 | `capturas/03-residente-presentar-modificacion.png` | 3.3.3 |
| 22 | `capturas/07-representante-autorizacion.png` | 3.3.3 |
| 23 | `capturas/05-modificaciones-y-tramos.png` | 3.3.3 |
| 24 | `capturas/06-modificaciones-evaluadas.png` | 3.3.3 |
| 25 | `capturas/02-residente-obra-y-tareas.png` | 3.3.4 |
| 26 | `capturas/08-tablero-de-fiscalizacion.png` | 3.3.4 |
| 27 | `capturas/09-indicadores-de-alerta.png` | 3.3.4 |
| 28 | `capturas/12-historia-de-la-obra.png` | 3.3.4 |
| 29 | `capturas/19-simulacion-historia-inconsistencias.png` | 3.3.4 |
| 30 | `capturas/16-monitor-de-la-red.png` | 3.3.4 |
| 31 | `capturas-entorno/E16-portal-transparencia-documento-normativo-25.png` | 3.3.5 |
| 32 | `capturas-entorno/E17-portal-transparencia-documento-normativo-2.png` | 3.3.5 |
| 33 | `capturas-entorno/E14-carpeta-resoluciones-ejecutivas.jpg` | 3.3.5 |
| 34 | `capturas-entorno/E12-datos-obra-real-gore-cusco.jpg` | 3.3.5 |
| 35 | `capturas-entorno/E08-script-caso-real.jpg` | 3.3.5 |
| 36 | `capturas-entorno/E06-sqlite-tabla-documentos.jpg` | 3.3.5 |
| 37 | `capturas/18-alertas-obra-real.png` | 3.3.5 y 4.3 |
| 38 | `capturas/17-simulacion-modificaciones-observadas.png` | 3.3.5 y 4.3 |
| 39 | `capturas-entorno/E10-pruebas-115-aprobadas.jpg` | 4.2 |
| 40 | `capturas-entorno/E11-informe-evaluacion-16-escenarios.jpg` | 4.2 |
| 41 | `figuras/figura-gas-por-escenario.png` | 4.2 |
| 42 | `figuras/figura-cobertura-reglas.png` | 4.2 |
| 43 | `capturas-entorno/E02-contrato-controlacceso-sol.jpg` | Anexo 4 |
| 44 | `capturas-entorno/E01-contrato-verificacionobra-sol.jpg` | Anexo 4 |
| 45 | `capturas-entorno/E03-configuracion-hardhat.jpg` | Anexo 4 |
| 46 | `capturas-entorno/E04-repositorio-esquema-sqlite.jpg` | Anexo 4 |
| 47 | `capturas-entorno/E13-integracion-continua.jpg` | Anexo 4 |

Las rutas son relativas a `docs/tesis/`. Los diagramas (Figuras 13 y 14) se dibujan en el PowerPoint de la carpeta «Figuras del proyecto» y se exportan a PNG; ese archivo es la evidencia de su elaboración y su copia está en `figuras/fuentes/`.
