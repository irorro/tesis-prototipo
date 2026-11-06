# Iteración 1: control de acceso y entorno

## Lo construido

| Historia | Resultado | Piloto | Copiloto |
|---|---|---|---|
| Inicializar el entorno | Hardhat 3.21.2 con Mocha y ethers, solc 0.8.34, solo redes locales, carpetas y README | Rodrigo Oviedo | Marcela Ordoñez |
| Control de acceso | Contrato `ControlAcceso` y sus pruebas | Marcela Ordoñez | Rodrigo Oviedo |

`ControlAcceso` cubre RF01 y estas operaciones:

- `registrarObra`: el administrador registra la obra con su representante, residente y supervisor.
- `registrarOrganoControl`: el administrador registra una cuenta del órgano de control.
- `tieneRol` y `rolEnObra`: consultas que usarán los contratos por obra.
- `esOrganoControl` y `obtenerObra`: consultas del órgano de control y de la obra.

## Decisiones tomadas

- **Registro en una sola operación.** La obra y sus tres actores se registran juntos. Así no existen obras con actores incompletos ni hace falta una función posterior que modifique el registro (RNF03).
- **Asignaciones inmutables.** No hay funciones para cambiar ni revocar un rol ni la cuenta administradora.
- **Una cuenta por actor.** Representante, residente y supervisor deben ser cuentas distintas, para que las tres firmas de SLA-01 correspondan a personas diferentes. Una cuenta sí puede actuar en varias obras.
- **Administrador separado.** La cuenta administradora no puede ser actor de una obra ni órgano de control.
- **Sin datos personales.** Las obras se identifican por un código público y los actores por su dirección (RNF04).
- **Eventos.** Cada registro emite un evento con su autor y su fecha, y el de obra incluye su identificador (RNF05).
- **Solo redes locales.** Se retiraron de la plantilla las redes `sepolia` y `hardhatOp`.

## Pendiente de definir

- **Reemplazo de actores.** Si en una obra real cambia el residente o el supervisor, el contrato no permite reasignarlo. Debe resolverse con los autores o con las entrevistas en el GORE Cusco, sin romper RNF03.
- **Órgano de control como actor.** El contrato no impide que una cuenta del órgano de control sea actor de una obra.
- **Vínculo con los contratos por obra.** `ControlAcceso` aún no guarda las direcciones de `NotarizacionObra` y `VerificacionObra`, porque esos contratos se crean en las iteraciones 2 y 3.

## Errores encontrados

| Error | Solución |
|---|---|
| Git no estaba disponible en la terminal; solo existía el de GitHub Desktop | Se instaló Git for Windows 2.56.0 |
| `hardhat --init` es interactivo y no podía responderse desde la sesión de trabajo | Se usó el modo no interactivo `--init --template mocha-ethers` |
| La plantilla incluía redes fuera del alcance del proyecto | Se retiraron de `hardhat.config.ts` |
| El borrado de `Counter`, ya preparado en Git, entró en un commit que no le correspondía | Se rehicieron los commits antes de publicarlos |

## Refactorizaciones

- Se retiró el contrato de ejemplo `Counter` y sus pruebas una vez disponible `ControlAcceso`.
- Se retiró la dependencia `forge-std`, que solo usaban las pruebas en Solidity de ese ejemplo.
- Se ajustó `.gitignore` para que sus reglas de carpetas generadas solo apliquen en la raíz del proyecto.

## Resultados de las pruebas

**20 de 20 pruebas correctas.** La salida está en [`evidencias/iteracion1-pruebas.txt`](../../evidencias/iteracion1-pruebas.txt).

| Grupo | Pruebas | Qué comprueba |
|---|---|---|
| Despliegue | 1 | La cuenta que despliega queda como administradora |
| RF01: registro de obras | 7 | Registro, evento, identificadores y datos inválidos |
| Roles por obra | 5 | Cada rol vale solo en su obra |
| Órgano de control | 3 | Registro y cuentas inválidas |
| Cuentas no autorizadas | 2 | Solo el administrador puede registrar |
| RNF03: inmutabilidad | 2 | No hay funciones de edición y un intento fallido no altera la obra |

Además, la instalación con `npm ci` y las pruebas también pasaron desde un clon limpio, y `tsc --noEmit` terminó sin errores.

**Observación:** `npm audit` reporta 16 vulnerabilidades (13 altas y 3 moderadas) en dependencias de las herramientas de desarrollo. No se aplicó ninguna corrección. El proyecto solo corre en una red local con datos de prueba.

## Uso de asistencia de IA

El código, las pruebas y este resumen se generaron con Claude Code a partir de las instrucciones de los integrantes, a quienes corresponde revisarlos y validarlos.
