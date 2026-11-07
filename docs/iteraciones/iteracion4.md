# Iteración 4: interfaz web e integración

## Lo construido

| Historia | Resultado | Piloto | Copiloto |
|---|---|---|---|
| Repositorio documental | SQLite, carpeta de archivos y API HTTP en `repositorio/` | Rodrigo Oviedo | Marcela Ordoñez |
| Script de despliegue | `scripts/desplegar.ts` y datos de ejemplo en `datos/` | Marcela Ordoñez | Rodrigo Oviedo |
| Interfaz web por rol | React y Vite en `interfaz/` | Rodrigo Oviedo | Marcela Ordoñez |
| Pruebas de extremo a extremo | `test/CicloContractual.ts` | Marcela Ordoñez | Rodrigo Oviedo |

- **Repositorio documental (RF12, RNF04).** Guarda los campos públicos de cada obra, los nombres y cargos de los actores y los documentos completos, nombrados por su SHA-256. Rechaza un archivo cuyo hash no coincide con el que calculó el cliente.
- **Script de despliegue.** Despliega en orden fijo `ControlAcceso` y, por cada obra, su notarización y su verificación vinculadas. Además, devuelve el repositorio a su estado inicial y genera la configuración de la interfaz.
- **Interfaz (RNF06, RF11).** El administrador registra obras y despliega sus contratos; el residente registra y presenta; el representante autoriza; el supervisor valida; el órgano de control consulta el historial y verifica documentos. Todas las vistas trabajan con la cuenta elegida.
- **Pruebas de extremo a extremo (OE4).** Recorren el ciclo contractual completo con los contratos y el repositorio reales.

## Decisiones tomadas

**Decisiones de los autores:**

- La interfaz usa React y Vite.
- Cada actor firma con una cuenta de prueba del nodo local que elige en la interfaz.
- Las obras de prueba usan datos ficticios hasta tener contratos del SEACE.
- Las pruebas de extremo a extremo no usan navegador.

**Decisiones de diseño:**

- **Hash en el navegador.** La interfaz calcula el SHA-256 con la API criptográfica del navegador, guarda el archivo y envía el hash en la transacción, como describe el apartado 3.2.5.
- **Revisión antes de firmar.** Quien firma un contrato o valida una modificación descarga el documento del repositorio y recalcula su hash; si no coincide con el registrado, la interfaz no firma.
- **Permisos desde la cadena.** La interfaz consulta en `ControlAcceso` el rol de la cuenta y muestra las acciones de ese rol, pero quien decide es el contrato: una cuenta sin rol no puede operar.
- **Datos personales fuera de la cadena.** Los nombres de los actores solo están en SQLite; la interfaz los une con las cuentas para mostrar el historial.
- **SQLite integrado en Node.** Se usa el módulo `node:sqlite`, que no requiere dependencias nativas. Node lo marca aún como experimental y muestra un aviso al usarlo.
- **Un solo origen.** Vite reenvía `/rpc` al nodo y `/api` al repositorio, para que el navegador no necesite permisos entre dominios.

## Alcance y limitaciones

La iteración respeta el apartado 1.2.5: todo corre en una sola estación de trabajo, sin integrarse con el SEACE ni con INFOBRAS y sin instalar nada en el GORE Cusco. Limitaciones que deben declararse:

- **Sin autenticación de personas.** La cuenta se elige en la interfaz y el nodo firma con ella, así que el prototipo no prueba quién está frente a la pantalla.
- **Consultas públicas en la red.** La restricción del historial al órgano de control la aplica la interfaz, no los contratos.
- **Datos ficticios.** Los datos de las obras son de ejemplo.

## Errores encontrados

| Error | Solución |
|---|---|
| TypeScript no aceptaba el módulo JavaScript del repositorio | Se agregó su archivo de declaraciones `repositorio.d.ts` |
| Los tipos generados de los contratos no admiten pedir todos sus eventos con `"*"` | Se agregó una función auxiliar en la prueba de extremo a extremo |
| En el historial, el administrador aparecía como una dirección | Se agregó su nombre a la vista |
| En un clon limpio, `tsc` falla si se ejecuta antes de compilar, porque los tipos de los contratos se generan al compilar | Se ejecuta `npx hardhat compile` antes de `tsc`; no afecta a las pruebas |

## Refactorizaciones

- El despliegue se separó en `scripts/despliegue.ts`, que reutilizan el script y las pruebas de extremo a extremo, para que ambos sigan el mismo orden.
- Se retiró `scripts/.gitkeep`, porque la carpeta ya tiene contenido.

## Resultados de las pruebas

**99 de 99 pruebas correctas.** La salida está en [`evidencias/iteracion4-pruebas.txt`](../../evidencias/iteracion4-pruebas.txt).

| Conjunto | Pruebas |
|---|---|
| `ControlAcceso` | 20 |
| `NotarizacionObra` | 28 |
| `VerificacionObra` | 36 |
| Repositorio documental | 7 |
| Ciclo contractual de extremo a extremo | 8 |

**Las pruebas de extremo a extremo recorren, en orden:**

1. Despliegue de las tres capas y registro de la obra en la cadena y en el repositorio.
2. Notarización del contrato con las tres firmas, después de revisar el documento.
3. Un adicional válido y otro que queda como inconsistencia por falta de la autorización del titular.
4. Un deductivo y dos ampliaciones: una sustentada y otra no.
5. La liquidación coherente con lo pactado, que cierra la obra.
6. La reconstrucción del historial y la verificación de cada documento del repositorio frente a la cadena.
7. La detección de un documento alterado en el repositorio después de su notarización.
8. La comprobación de que los nombres de los actores no están en la cadena.

**Otras comprobaciones:**

- **Clon limpio:** la instalación, las 99 pruebas, el despliegue en un nodo local y la compilación de la interfaz pasaron.
- **Demostración en el navegador:** se recorrió el registro del contrato, las tres firmas, un adicional con su autorización y su validación, la verificación de un documento original y de uno alterado, el historial, una cuenta sin rol, el registro de una obra nueva desde el administrador y la vista en el ancho de un teléfono. La consola no mostró errores. El navegador de prueba no permite elegir archivos del disco, así que en esa comprobación los archivos se cargaron con un script.

## Uso de asistencia de IA

El código, las pruebas y este resumen se generaron con Claude Code a partir de las instrucciones y decisiones de los integrantes, a quienes corresponde revisarlos y validarlos.
