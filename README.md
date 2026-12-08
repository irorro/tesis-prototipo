# Prototipo blockchain con SLA

Prototipo de tesis de la Universidad Andina del Cusco. Notariza en una blockchain local el ciclo de
vida de un contrato de obra pública del GORE Cusco y verifica sus modificaciones frente a reglas SLA
derivadas de la Ley N.° 32069. El detalle del proyecto está en [CLAUDE.md](CLAUDE.md).

## VS Code

Al abrir la carpeta, VS Code ofrece instalar las extensiones recomendadas (`.vscode/extensions.json`):
Solidity de Nomic Foundation, SQLite Viewer, ESLint y Prettier. En *Terminal > Ejecutar tarea…* están
las tareas para abrir la interfaz o el monitor, detener el prototipo, compilar y ejecutar las pruebas.

## Requisitos

- Node.js 22.13.0 o superior (versión LTS)
- npm
- Git

## Instalación

```bash
git clone https://github.com/irorro/tesis-prototipo.git
cd tesis-prototipo
npm ci
npm --prefix interfaz ci
```

## Pruebas

```bash
npm test
```

Incluye las pruebas de cada contrato, del repositorio documental, las de extremo a extremo del ciclo
contractual y los escenarios de evaluación. Para guardar la salida como evidencia de una iteración:

```bash
npx hardhat test > evidencias/iteracion1-pruebas.txt
```

## Evaluación

```bash
npm run evaluar
```

Ejecuta los 16 escenarios de evaluación, cada uno desde el estado inicial, y guarda el informe en
`evidencias/evaluacion/`. El detalle está en [docs/evaluacion.md](docs/evaluacion.md).

## Abrir el prototipo con doble clic (Windows)

En la raíz del repositorio hay archivos que se abren con doble clic, sin escribir comandos:

| Archivo | Qué hace |
|---|---|
| `Abrir prototipo.cmd` | Enciende la red local, despliega los contratos, inicia el repositorio y la interfaz, y abre el navegador. Pregunta si se carga el escenario de demostración. Si la red ya estaba encendida, conserva sus datos |
| `Abrir monitor.cmd` | Abre el monitor con el flujo de transacciones. Si el prototipo estaba apagado, lo enciende antes |
| `Detener prototipo.cmd` | Apaga todo lo que se encendió. Solo cierra procesos de esta carpeta, aunque otro proyecto use los mismos puertos |
| `Crear accesos directos.cmd` | Se ejecuta una vez: crea en el escritorio tres accesos directos con ícono a los archivos anteriores |

La primera vez instalan las dependencias si faltan. Cada servicio corre en segundo plano y escribe su
salida en `registros/`; si algo falla, la ventana indica qué registro revisar.

## Demostración con la interfaz

Cada comando va en su propia terminal, en este orden:

```bash
npm run nodo
```

```bash
npm run desplegar
```

```bash
npm run repositorio
```

```bash
npm run interfaz
```

Para ver un ciclo ya en curso, antes de abrir la interfaz se puede cargar el escenario de demostración
(contrato vigente, un adicional válido, uno inconsistente, una ampliación y un adicional pendiente):

```bash
npm run demostracion
```

Luego se abre `http://127.0.0.1:5173` y se elige el perfil con el que se opera.

Para ver en otra pantalla cómo fluye cada operación por la red, se levanta además el monitor, que se
abre en `http://127.0.0.1:5174`. El detalle está en [docs/monitor.md](docs/monitor.md).

```bash
npm run monitor
```

- **Red local:** `127.0.0.1:8545` (chainId 31337) con 20 cuentas de prueba, sin redes públicas ni criptomoneda real.
- **Despliegue:** despliega los contratos en orden, registra las obras de `datos/obras-ejemplo.json` y deja
  el repositorio documental en su estado inicial. Esos datos son **ficticios** y deben reemplazarse por
  contratos publicados en el SEACE antes de la evaluación.
- **Cuentas:** la 0 es el administrador; la 1, la 2 y la 3 son el representante, el residente y el
  supervisor de la obra de ejemplo; la 4 es el órgano de control.
- **Reinicio:** para volver al estado inicial se detiene el nodo, se vuelve a levantar y se ejecuta de nuevo
  `npm run desplegar`.

## Limitaciones de la demostración

- La cuenta se elige en la interfaz y el nodo local firma con ella: no hay autenticación de personas.
- Las consultas a la red son públicas para quien accede a ella; la restricción por rol de las consultas
  solo la aplica la interfaz.

## Estructura

| Carpeta | Contenido |
|---|---|
| `contracts/` | Contratos en Solidity |
| `test/` | Pruebas con Mocha y ethers, incluidas las de extremo a extremo |
| `scripts/` | Scripts de despliegue, del escenario de demostración, de la evaluación y el lanzador de doble clic (`scripts/lanzador/`) |
| `evaluacion/` | Escenarios de evaluación y la preparación de su estado inicial |
| `repositorio/` | Repositorio documental: SQLite, carpeta de archivos y su API |
| `interfaz/` | Interfaz web por rol (React y Vite) |
| `monitor/` | Monitor de la red: bloques, transacciones y flujo en vivo (aplicación aparte) |
| `datos/` | Datos de ejemplo de las obras |
| `evidencias/` | Salida de las pruebas por iteración e informes de evaluación |
| `docs/iteraciones/` | Resumen de cada iteración |
| `docs/evaluacion.md` | Diseño de la evaluación y sus escenarios |
| `docs/monitor.md` | Qué muestra el monitor de la red y de dónde salen sus datos |
| `docs/interfaz-referentes.md` | Interfaces de referencia revisadas y mejoras aplicadas a la interfaz |
| `docs/tesis/` | Capturas y figuras para el documento de la tesis, con títulos y notas en formato APA |
