# Referentes de interfaz y mejoras aplicadas

Este documento resume qué interfaces de cadena de bloques y de contratación pública se revisaron y qué
patrón se tomó de cada una para la interfaz del prototipo. Sirve de sustento para el diseño de la
interfaz (iteración 4) y para responder en la sustentación por qué la interfaz muestra lo que muestra.

## Referentes revisados

| Referente | Ámbito | Patrón que aporta |
|---|---|---|
| Exploradores de bloques (Etherscan, Blockscout, Hyperledger Explorer) | Redes de cadena de bloques | Cada transacción tiene una página con su bloque, su fecha, su autor y su identificador. Es la prueba de que un dato quedó sellado. |
| Verificador de Blockcerts (`cert-verifier-js`) | Credenciales verificables en cadena | La verificación se muestra como una lista de comprobaciones en orden: huella calculada, comparación con la registrada, autenticidad del emisor, que no esté revocada. Cada paso dice si se cumplió. |
| Prozorro y DOZORRO (Ucrania) | Contratación pública abierta | Etapas del ciclo contractual a la vista e indicadores de riesgo automáticos que marcan contratos y modificaciones sospechosos para que los revise un monitor humano. |
| Estándar de Datos de Contrataciones Abiertas (OCDS) | Contratación pública | El ciclo se divide en planificación, licitación, adjudicación, contrato y ejecución; el prototipo cubre solo la ejecución contractual. |
| Proyecto del Foro Económico Mundial con Colombia | Contratación pública con cadena de bloques | La transparencia se mide como la posibilidad de que ciudadanos, funcionarios y sociedad civil obtengan la información material del proceso. |
| Sistemas de notarización de documentos | Sellado de tiempo y auditoría | La bitácora de auditoría registra fecha, autor, huella y cambios de estado, y se puede exportar. |

## Mejoras aplicadas a la interfaz

| Mejora | Dónde | Referente | Requerimiento |
|---|---|---|---|
| Constancia de registro: bloque, fecha y transacción de cada contrato, firma, presentación y evaluación, con botón para copiar la transacción | Panel de la obra | Exploradores de bloques | RNF02, RNF05 |
| Estado de la red en la cabecera: si el nodo responde y en qué bloque va | Todas las vistas | Exploradores de bloques | RNF06 |
| Tablero de fiscalización: indicadores generales y una tabla con todas las obras, su monto y plazo vigentes, el porcentaje de adicionales frente a los tramos y su nivel de alerta | Órgano de control | Prozorro, DOZORRO | RF11 |
| Indicadores de alerta por obra, cada uno con la regla SLA que lo origina | Órgano de control | DOZORRO | RF08, RF11 |
| Verificación de un documento por pasos: huella calculada, búsqueda en el registro, sello en la cadena, firmas o validación, e integridad del bloque | Órgano de control | Blockcerts | RF10, RNF01 |
| Historia de la obra como línea de tiempo, con filtros por tipo, el bloque de cada evento y exportación a CSV | Órgano de control | Bitácoras de auditoría | RF11, RNF05 |

## Criterios

- **Todo sale de la cadena.** El tablero, las alertas y las constancias se leen de los contratos y de sus
  eventos. La interfaz no guarda estados propios ni los calcula por su cuenta: el porcentaje de adicionales
  es el que da `VerificacionObra`, y el nivel de alerta solo agrupa lo que los contratos ya registraron.
- **Las alertas orientan, no deciden.** Igual que en DOZORRO, un indicador de alerta señala qué revisar; la
  conclusión es del órgano de control. Por eso cada alerta nombra su regla SLA y no emite juicios.
- **Lenguaje claro primero, dato técnico después.** La constancia dice "Sellado en la cadena · bloque N.° 15";
  la transacción completa aparece abreviada y se puede copiar para buscarla en el monitor de la red.
- **Verificación sin envío del archivo.** La huella se calcula en el navegador, como en la versión anterior.
- **Integridad del bloque.** El último paso de la verificación comprueba que el bloque siguiente guarde la
  huella del bloque donde quedó el registro. En una red local de un solo nodo esto muestra el mecanismo, pero
  no equivale a la protección que daría una red con varios nodos independientes.

## Limitaciones

- El tablero lee todas las obras al abrirse. Con pocas obras de prueba es inmediato; con cientos de obras
  haría falta un índice fuera de la cadena.
- Los indicadores de alerta se limitan a las reglas SLA del prototipo. No incluyen indicadores de riesgo de
  otras etapas (licitación, adjudicación) porque están fuera del alcance (apartado 1.2.5).
- La exportación a CSV es una copia de lectura: su valor probatorio está en que cada fila trae su bloque y su
  transacción, que se pueden comprobar en la cadena.

## Fuentes

- [Proceso de verificación de Blockcerts (cert-verifier-js)](https://cdn.jsdelivr.net/npm/@blockcerts/cert-verifier-js@6.35.2/docs/verification-process.md)
- [Visualización de la verificación de Blockcerts](https://community.blockcerts.org/t/new-blockcerts-verification-visualization/929)
- [StateWatch y Prozorro: indicadores de riesgo para modificaciones de contratos](https://statewatch.org.ua/en/publications/nash-vplyv/oboronni-zakupivli/statewatch-and-prozorro-launch-new-risk-indicators-to-flag-suspicious-contract-amendments/)
- [Open Contracting Partnership: inteligencia de negocios en Prozorro](https://www.open-contracting.org/2024/12/04/how-to-make-better-public-procurement-decisions-with-business-intelligence-insights-from-ukraine/)
- [Transparency International Ukraine: analítica de contrataciones](https://ti-ukraine.org/en/project/analytics-for-procurement/)
- [Foro Económico Mundial: cadena de bloques en la contratación pública](https://www.weforum.org/stories/2020/06/governments-leverage-blockchain-public-procurement-corruption/)
- [Informe del Foro Económico Mundial sobre transparencia con cadena de bloques](https://anticor.world/assets/upload/360_wef_blockchain_government_transparency_report.pdf)
