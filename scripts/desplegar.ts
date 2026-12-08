// Despliega el prototipo en el nodo local con un orden fijo y deja todo listo para la interfaz:
//   npx hardhat node                                       (en otra terminal)
//   npx hardhat run scripts/desplegar.ts --network localhost
// Registra las obras de datos/obras-ejemplo.json (o del archivo indicado en DATOS_OBRAS) en la cadena y en el repositorio documental, y
// escribe las direcciones y las ABI en interfaz/src/generado/ y monitor/src/generado/.
import hre, { network } from "hardhat";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { abrirRepositorio, SIN_OBRA } from "../repositorio/repositorio.js";
import { desplegarObra, desplegarSupervision } from "./despliegue.js";

interface DatosActor {
  cuenta: number;
  nombre: string;
  cargo: string;
}

interface DatosEjemplo {
  organoControl: DatosActor;
  obras: {
    codigo: string;
    descripcion: string;
    entidad: string;
    contratista: string;
    montoContratado: number;
    plazoDias: number;
    fechaSuscripcion: string;
    /** Falso en las obras tomadas de documentos publicados por el GORE Cusco. */
    ficticio?: boolean;
    actores: Record<"representante" | "residente" | "supervisor", DatosActor>;
  }[];
}

const ROLES = {
  representante: "Representante",
  residente: "Residente",
  supervisor: "Supervisor",
} as const;

const raiz = (ruta: string) =>
  fileURLToPath(new URL(`../${ruta}`, import.meta.url));

// Por defecto usa las obras de ejemplo; DATOS_OBRAS permite elegir otro archivo, por ejemplo
// DATOS_OBRAS=datos/obras-gore-cusco.json para el caso con documentos del portal de transparencia.
const archivoDatos = process.env.DATOS_OBRAS ?? "datos/obras-ejemplo.json";
const datos: DatosEjemplo = JSON.parse(readFileSync(raiz(archivoDatos), "utf8"));
console.log(`Datos de las obras: ${archivoDatos}`);
const { ethers } = await network.create();
const cuentas = (await ethers.getSigners()).map((cuenta) => cuenta.address);
const { chainId } = await ethers.provider.getNetwork();

// El repositorio vuelve a su estado inicial junto con la red (reproducibilidad).
const directorioRepositorio = raiz("repositorio/datos");
rmSync(directorioRepositorio, { recursive: true, force: true });
const repositorio = abrirRepositorio(directorioRepositorio);

const controlAcceso = await desplegarSupervision(ethers);
const direccionControlAcceso = await controlAcceso.getAddress();
console.log(`ControlAcceso: ${direccionControlAcceso}`);

const organo = datos.organoControl;
await (await controlAcceso.registrarOrganoControl(cuentas[organo.cuenta])).wait();
repositorio.registrarActor({
  cuenta: cuentas[organo.cuenta],
  codigoObra: SIN_OBRA,
  rol: "OrganoControl",
  nombre: organo.nombre,
  cargo: organo.cargo,
});

const obras = [];
for (const obra of datos.obras) {
  const desplegada = await desplegarObra(ethers, direccionControlAcceso, obra.codigo, {
    representante: cuentas[obra.actores.representante.cuenta],
    residente: cuentas[obra.actores.residente.cuenta],
    supervisor: cuentas[obra.actores.supervisor.cuenta],
  });
  const { actores, ...publicos } = obra;
  repositorio.registrarObra(
    {
      ...publicos,
      ficticio: obra.ficticio ?? true,
      idObra: Number(desplegada.idObra),
      controlAcceso: direccionControlAcceso,
      notarizacion: desplegada.notarizacion,
      verificacion: desplegada.verificacion,
    },
    Object.entries(actores).map(([clave, actor]) => ({
      cuenta: cuentas[actor.cuenta],
      rol: ROLES[clave as keyof typeof ROLES],
      nombre: actor.nombre,
      cargo: actor.cargo,
    })),
  );
  obras.push({ codigo: obra.codigo, ...desplegada, idObra: Number(desplegada.idObra) });
  console.log(
    `${obra.codigo}: obra ${desplegada.idObra}, notarización ${desplegada.notarizacion}, verificación ${desplegada.verificacion}`,
  );
}
repositorio.cerrar();

const contratos = Object.fromEntries(
  await Promise.all(
    ["ControlAcceso", "NotarizacionObra", "VerificacionObra"].map(
      async (nombre) => {
        const artefacto = await hre.artifacts.readArtifact(nombre);
        return [nombre, { abi: artefacto.abi, bytecode: artefacto.bytecode }];
      },
    ),
  ),
);
const configuracion = {
  chainId: Number(chainId),
  administrador: cuentas[0],
  controlAcceso: direccionControlAcceso,
  obras,
};
// La interfaz y el monitor de la red leen la misma configuración.
for (const aplicacion of ["interfaz", "monitor"]) {
  const carpetaGenerada = raiz(`${aplicacion}/src/generado`);
  mkdirSync(carpetaGenerada, { recursive: true });
  writeFileSync(`${carpetaGenerada}/contratos.json`, JSON.stringify(contratos, null, 2));
  writeFileSync(`${carpetaGenerada}/despliegue.json`, JSON.stringify(configuracion, null, 2));
  console.log(`Configuración escrita en ${carpetaGenerada}`);
}
