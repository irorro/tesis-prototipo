# Prototipo blockchain con SLA — Tesis UAC (GORE Cusco)

## Qué es este proyecto

Prototipo de tesis (Ingeniería de Sistemas, Universidad Andina del Cusco, investigación aplicada).
Notariza en una blockchain local el ciclo de vida de un contrato de obra pública del Gobierno
Regional de Cusco: el contrato inicial, los adicionales, las ampliaciones de plazo (prórrogas) y la
liquidación. También verifica de forma automática esas modificaciones frente a reglas SLA
derivadas de la Ley N.° 32069 (Ley General de Contrataciones Públicas).

No sustituye al SEACE ni a INFOBRAS. Es una **capa de verificación paralela**: guarda el hash
SHA-256 de cada documento con las firmas de quienes lo aprobaron. Si alguien altera el documento
después, su hash ya no coincide con el registrado en la cadena.

La arquitectura adapta el modelo de doble capa de Lu et al. (2021), que en el original usa
Hyperledger Fabric, a una red compatible con la EVM.

## Metodología (importante para la tesis)

- **DSRM:** este código corresponde a la actividad de *diseño y desarrollo*.
- **Extreme Programming:** el desarrollo va en **4 iteraciones**, cada una con un incremento funcional
  probado antes de integrarse. Se usan integración continua, refactorización y programación en
  pares (dos integrantes).
- **Evidencia obligatoria por iteración.** Sirve para redactar el apartado 3.3 de la tesis:
  - commits con mensajes claros, uno o varios por historia;
  - salida de las pruebas guardada en `evidencias/iteracionN-pruebas.txt`
    (`npx hardhat test > evidencias/iteracion1-pruebas.txt`);
  - un resumen en `docs/iteraciones/iteracionN.md` con lo construido, las decisiones tomadas,
    los errores encontrados, las refactorizaciones y los resultados de las pruebas, escrito en español.

## Stack

| Pieza | Elección |
|---|---|
| Entorno | Node.js LTS, Hardhat 3 (plantilla con Mocha y ethers) |
| Contratos | Solidity ^0.8.x, versión del compilador fijada en `hardhat.config` |
| Red | Hardhat Network local: `127.0.0.1:8545`, chainId 31337, 20 cuentas de prueba |
| Repositorio documental (fuera de la cadena) | SQLite (un archivo) + carpeta de archivos |
| Interfaz web | React + Vite, confirmado por los autores; en `interfaz/` |
| Control de versiones | Git + GitHub |

Sin redes públicas ni criptomoneda real. Sin claves privadas reales en el repositorio.

## Arquitectura

**Capa de supervisión.** Contrato `ControlAcceso`: registra las obras y asigna roles por obra.
Lo despliega la cuenta administradora.

**Capa por obra.** Cada obra tiene su propio par de contratos, desplegados por el administrador al
registrarla y vinculados a la dirección de `ControlAcceso`:
- `NotarizacionObra`: registra el contrato (hash, monto, plazo) y reúne las firmas.
- `VerificacionObra`: registra los adicionales, deductivos, ampliaciones y la liquidación, y evalúa
  las reglas SLA.

Antes de aceptar una operación, los contratos por obra consultan a `ControlAcceso` si la cuenta
tiene el rol requerido en esa obra.

**Fuera de la cadena:**
- SQLite con los campos públicos del Módulo de Ejecución Contractual del SEACE.
- Carpeta con los documentos completos y los datos personales (Ley N.° 29733): **nunca** van a la cadena.
- En la cadena solo van el hash `bytes32` y los metadatos. El hash se calcula fuera, en el navegador o
  en el script.

**Flujo de una operación:** la interfaz calcula el SHA-256 → guarda el archivo en el repositorio →
envía la transacción firmada (hash + monto/plazo + autorización) → el contrato verifica rol, firmas
y reglas SLA → registra el dato o la inconsistencia → emite un evento.

**Reproducibilidad:**
- Un script de despliegue fija el orden.
- Antes de cada escenario de evaluación, la red y la base SQLite vuelven al estado inicial.
- Los datos de las obras de prueba se toman de contratos del GORE Cusco publicados en el SEACE.

## Roles (Tabla 8 de la tesis)

| Rol | Operaciones | Capa |
|---|---|---|
| Administrador | Registrar obras y asignar cuentas a los demás roles | Supervisión |
| Representante de la entidad | Firmar el contrato; registrar las autorizaciones de los adicionales | Por obra |
| Residente de obra | Firmar el contrato; presentar adicionales, ampliaciones y liquidación | Por obra |
| Supervisor de obra | Firmar el contrato; validar cada modificación y la liquidación | Por obra |
| Órgano de control | Consultar el historial de cualquier obra y verificar documentos | Supervisión |

## Requerimientos funcionales (Tabla 9)

- **RF01** Registrar una obra y asignar las cuentas de sus actores (administrador).
- **RF02** Registrar el contrato con su hash, monto y plazo (residente).
- **RF03** Firmar el contrato. El registro queda vigente solo con las tres firmas: residente, supervisor y representante.
- **RF04** Registrar un adicional con su documento de sustento y la autorización de su tramo.
- **RF05** Verificar el monto acumulado de adicionales frente a los tramos legales (automático).
- **RF06** Registrar una ampliación de plazo y verificar la consistencia del plazo vigente.
- **RF07** Exigir al menos la firma del residente y la del supervisor en cada modificación.
- **RF08** Registrar de forma inmutable cada inconsistencia detectada.
- **RF09** Registrar la liquidación y contrastarla con el contrato y las modificaciones válidas.
- **RF10** Verificar si un documento coincide con su versión notarizada.
- **RF11** Consultar el historial completo de una obra (órgano de control).
- **RF12** Guardar los documentos completos fuera de la cadena, enlazados por su hash.

## Requerimientos no funcionales (Tabla 10)

- **RNF01 Integridad:** todo documento se identifica por su SHA-256.
- **RNF02 No repudio:** toda operación queda ligada a la firma de la cuenta que la ejecuta.
- **RNF03 Inmutabilidad:** **ninguna función edita ni borra registros ya válidos.**
- **RNF04 Privacidad:** los datos personales quedan fuera de la cadena; en ella solo va su hash.
- **RNF05 Trazabilidad:** cada operación emite un evento con su fecha, su autor y la obra.
- **RNF06 Usabilidad:** los actores operan desde la interfaz web, sin tocar la red ni el código.
- **RNF07 Costo:** red local, sin criptomoneda real.
- **RNF08 Verificabilidad:** cada regla tiene pruebas automatizadas por escenario.

## Reglas SLA (Tabla 11)

| Código | Condición | Si se cumple | Si no se cumple |
|---|---|---|---|
| SLA-01 | El contrato reúne las firmas de residente, supervisor y representante | Contrato vigente | Queda pendiente; no admite modificaciones |
| SLA-02 | Cada modificación reúne al menos las firmas de residente y supervisor | Se evalúa su contenido | Se rechaza |
| SLA-03 | Adicionales acumulados menos deductivos vinculados ≤ 15 % del monto original | Válido, con la autorización de la gestión administrativa | — |
| SLA-04 | > 15 % y ≤ 30 % | Válido si consta la autorización del titular de la entidad | Inconsistencia: falta la autorización del tramo |
| SLA-05 | > 30 % y ≤ 50 % | Válido si constan la autorización del titular y la previa de la Contraloría | Inconsistencia: falta una autorización |
| SLA-06 | > 50 % | — | Inconsistencia: excede el tope legal |
| SLA-07 | Plazo vigente = plazo original + ampliaciones aprobadas | Se registra la ampliación | Inconsistencia: plazo no sustentado |
| SLA-08 | Liquidación firmada y monto = original + adicionales válidos − deductivos | Se registra | Inconsistencia para el órgano de control |

**Base legal:** Ley N.° 32069, arts. 64.2, 64.3 a), 64.3 b), 63.3 c) y 58.4. Aplica a obras bajo el sistema
de entrega de solo construcción.

**Decisiones de los autores sobre las reglas (iteración 3):**
- Un adicional de hasta el 15 % sin la autorización de la gestión administrativa se registra como inconsistencia.
- Los deductivos se registran como un adicional: el residente los presenta con su documento, el supervisor
  los valida y quedan vinculados al adicional que reducen.
- En una ampliación, el residente envía los días que amplía y el nuevo plazo total; SLA-07 compara ese total
  con el plazo original más las ampliaciones aprobadas.
- Las liquidaciones parciales (art. 58.4) quedan fuera del alcance: solo se registra la liquidación final.
- El residente puede anular un contrato pendiente solo si aún no tiene ninguna firma.

**Decisiones de los autores sobre la iteración 4:**
- Cada actor firma con una cuenta de prueba del nodo local que elige en la interfaz; no hay autenticación
  de personas y debe declararse como limitación.
- Las obras de prueba usan datos ficticios de `datos/obras-ejemplo.json` hasta que los autores entreguen
  contratos publicados en el SEACE.
- Las pruebas de extremo a extremo recorren el ciclo sin navegador; la interfaz se comprueba en la demostración.

**Convenciones sugeridas:**
- Montos como `uint256` en céntimos.
- Porcentajes con aritmética entera, en puntos básicos (15 % = 1500), para evitar decimales.
- Los tramos son acumulativos sobre el monto original.

## Iteraciones XP

1. **Control de acceso + entorno:**
   - inicializar Hardhat 3, Git y la estructura de carpetas;
   - contrato `ControlAcceso` (registro de obras y roles por obra);
   - pruebas de permisos, incluidos los intentos de cuentas no autorizadas.
2. **Notarización del contrato:** `NotarizacionObra` con multi-firma (SLA-01, RF02, RF03, RF10) y sus pruebas.
3. **Verificación de modificaciones y liquidación:** `VerificacionObra` (SLA-02 a SLA-08, RF04–RF09), con
   pruebas dentro y fuera de cada tramo. Es posible que se ajuste con las entrevistas que se harán en el GORE Cusco.
4. **Interfaz web e integración:**
   - interfaz por rol, cálculo del hash y repositorio SQLite;
   - script de despliegue completo;
   - pruebas de extremo a extremo del ciclo contractual.

## Cómo trabajar en este repositorio

- **Nombres:** contratos, funciones, eventos y comentarios en español, coherentes con la tesis.
- **Autoría de los commits (programación en pares):**
  - Integrantes: Rodrigo Oviedo `<rodoviedo13@gmail.com>` y Marcela Ordoñez `<opmarcelaleonor@gmail.com>`.
  - El autor del commit es quien pilotea esa historia, y el otro integrante va como `Co-authored-by`.
    Los roles se alternan en cada historia para que la participación quede equilibrada.
  - Solo figura quien participó de verdad. Si alguien trabajó solo, el commit lleva únicamente su nombre.
    Antes de hacer un commit, preguntar quién pilotea y si participaron ambos, salvo que ya se haya indicado.
  - Desde otra máquina o sesión, el autor se fija con `git commit --author="Nombre <correo>"`.
  - Los commits no llevan línea de coautoría de Claude: solo figuran Rodrigo y Marcela.
- **Antes de cerrar cada iteración:**
  - correr `npx hardhat test` y guardar la salida en `evidencias/`;
  - escribir el resumen en `docs/iteraciones/`.
- **Si una regla legal es ambigua**, preguntar a los autores en lugar de suponer.
- **Mantener el alcance y las limitaciones (apartado 1.2.5 de la tesis):**
  - no integrar el SEACE ni INFOBRAS reales;
  - no desplegar en redes públicas;
  - no registrar avance físico, valorizaciones ni cuadernos de obra;
  - cubrir solo la ejecución contractual: contrato, adicionales, prórrogas y liquidación, sin las fases previas;
  - no instalar componentes en los servidores del GORE Cusco ni usar sus bases de datos internas;
  - no integrar sensores, IoT ni hardware de campo: los datos los ingresan los usuarios en formato digital;
  - usar solo información de acceso público del SEACE y casos documentados por la Contraloría;
  - validar solo por simulación controlada, sin nodos físicos ni redes comerciales;
  - presentarlo como modelo tecnológico: no cambia el marco legal y sus resultados se limitan a la fiscalización documental.
