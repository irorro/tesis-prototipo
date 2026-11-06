# Prototipo blockchain con SLA

Prototipo de tesis de la Universidad Andina del Cusco. Notariza en una blockchain local el ciclo de
vida de un contrato de obra pública del GORE Cusco y verifica sus modificaciones frente a reglas SLA
derivadas de la Ley N.° 32069. El detalle del proyecto está en [CLAUDE.md](CLAUDE.md).

## Requisitos

- Node.js 22.13.0 o superior (versión LTS)
- npm
- Git

## Instalación

```bash
git clone https://github.com/irorro/tesis-prototipo.git
cd tesis-prototipo
npm ci
```

## Pruebas

```bash
npx hardhat test
```

Para guardar la salida como evidencia de una iteración:

```bash
npx hardhat test > evidencias/iteracion1-pruebas.txt
```

## Red local

```bash
npx hardhat node
```

Levanta la red en `127.0.0.1:8545` (chainId 31337) con 20 cuentas de prueba. Solo se usa esta red
local: sin redes públicas ni criptomoneda real.

## Estructura

| Carpeta | Contenido |
|---|---|
| `contracts/` | Contratos en Solidity |
| `test/` | Pruebas con Mocha y ethers |
| `scripts/` | Scripts de apoyo |
| `ignition/` | Módulos de despliegue |
| `evidencias/` | Salida de las pruebas por iteración |
| `docs/iteraciones/` | Resumen de cada iteración |

El contrato `Counter` viene de la plantilla de Hardhat y solo comprueba que el entorno funciona.
