# Inventario: lo que dice la tesis y dónde está en el repositorio

Sirve para responder en la sustentación a «¿dónde está eso?». Cada fila enlaza una afirmación del
Capítulo III con el archivo que la respalda y el comando que la comprueba. Las rutas son relativas a la
raíz del repositorio.

## Tecnologías

| La tesis dice | Dónde está | Cómo se comprueba |
|---|---|---|
| Hardhat 3 como entorno de desarrollo | `package.json` (`hardhat ^3.21.2`), `hardhat.config.ts` | `npx hardhat --version` |
| Plantilla con Mocha y ethers | `package.json` (`@nomicfoundation/hardhat-toolbox-mocha-ethers`, `mocha`, `ethers ^6.17`) | `npm ls ethers mocha` |
| Solidity con el compilador fijado | `hardhat.config.ts`, perfil `default`: versión `0.8.34` | `npx hardhat compile` |
| Hardhat Network como nodo Ethereum local (EVM) | `hardhat.config.ts`: red `edr-simulated`, `chainId 31337`; red `localhost` en `http://127.0.0.1:8545` | `npm run nodo` |
| 20 cuentas de prueba | Las crea el nodo de Hardhat; `datos/obras-ejemplo.json` indica qué cuenta ocupa cada rol | `npm run nodo` (lista las cuentas) |
| Contrato de control de acceso | `contracts/ControlAcceso.sol` (291 líneas) | `test/ControlAcceso.ts` |
| Contrato de notarización (uno por obra) | `contracts/NotarizacionObra.sol` (243 líneas) | `test/NotarizacionObra.ts` |
| Contrato de verificación (uno por obra) | `contracts/VerificacionObra.sol` (561 líneas) | `test/VerificacionObra.ts` |
| Despliegue en orden fijo | `scripts/despliegue.ts` (funciones) y `scripts/desplegar.ts` (script) | `npm run desplegar` con el nodo encendido |
| Repositorio documental con SQLite | `repositorio/repositorio.js`: módulo `node:sqlite` (`DatabaseSync`); tablas `obras`, `actores` y `documentos` | Abrir `repositorio/datos/repositorio.sqlite` en VS Code con una extensión de SQLite |
| Carpeta de archivos nombrados por su hash | `repositorio/datos/archivos/` | `ls repositorio/datos/archivos` |
| Servidor del repositorio | `repositorio/servidor.js`, puerto `3001` | `npm run repositorio` |
| Interfaz web con React y Vite | `interfaz/` (`react 19.3`, `vite 8.3`); páginas en `interfaz/src/componentes/` | `npm run interfaz` (puerto `5173`) |
| La interfaz se conecta al nodo por JSON-RPC | `interfaz/src/cadena.js` (`JsonRpcProvider`), proxy `/rpc` en `interfaz/vite.config.js` | Herramientas de red del navegador |
| El navegador calcula el SHA-256 | `interfaz/src/cadena.js` y `interfaz/src/api.js` | Prueba E05 |
| Monitor de la red | `monitor/` (React y Vite) | `npm run monitor` |
| Pruebas automatizadas por escenario | `test/*.ts`, `evaluacion/escenarios.ts` | `npx hardhat test` |
| Evaluación E01 a E16 | `evaluacion/`, `scripts/evaluar.ts`, informe en `evidencias/evaluacion/` | `npm run evaluar` |
| Datos de las obras de prueba | `datos/obras-ejemplo.json` (ficticios) | — |

## Metodología

| La tesis dice | Dónde está | Observación |
|---|---|---|
| Cuatro iteraciones de XP con evidencia | `docs/iteraciones/iteracion1.md` a `iteracion4.md`; `evidencias/iteracion1-pruebas.txt` a `iteracion4-pruebas.txt` | Completo |
| Programación en pares con roles alternados | Historial de Git: 29 commits de Rodrigo Oviedo y Marcela Ordoñez, del 5 al 18 de noviembre de 2026 | `git log --format="%an %s"` |
| Integración continua | `.github/workflows/pruebas.yml` | Se agregó el 7 de diciembre de 2026: corre `npx hardhat test` en cada `push` |
| Refactorización | Cada `docs/iteraciones/iteracionN.md` tiene una sección de refactorizaciones | Completo |

## Diferencias entre la tesis y el repositorio

1. **Duración de las iteraciones.** El apartado 3.1.2 dice «aproximadamente dos semanas» por iteración, pero las
   iteraciones 1 a 3 duraron un día cada una (5, 6 y 7 de noviembre de 2026) y la cuarta se extendió hasta el 18.
   Corregido el 8 de diciembre de 2026: el apartado 3.1.2 ahora dice que las iteraciones fueron de duración desigual.
2. **Versión de Solidity.** El repositorio compila con `0.8.34`. La `0.8.35` aparece solo en el título de la
   documentación citada en las Referencias, no es la versión que se usa.
3. **Hardhat Ignition.** `package.json` lo declara (parte de la plantilla) pero ningún script lo usa: el despliegue es
   propio (`scripts/despliegue.ts`). La tesis no lo menciona, así que no hay contradicción.
4. **Datos.** Todas las obras, actores y documentos son ficticios hasta contar con contratos reales del SEACE.
