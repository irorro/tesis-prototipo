import hardhatToolboxMochaEthersPlugin from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxMochaEthersPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.34",
      },
      production: {
        version: "0.8.34",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    },
  },
  // Solo redes locales: el proyecto no se despliega en redes públicas.
  networks: {
    // Red simulada de las pruebas y de `npx hardhat node`, con 20 cuentas de prueba.
    default: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 31337,
    },
    // Nodo local levantado con `npx hardhat node`.
    localhost: {
      type: "http",
      chainType: "l1",
      url: "http://127.0.0.1:8545",
    },
  },
});
