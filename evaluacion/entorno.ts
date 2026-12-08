// Entorno de un escenario de evaluación (OE5): cada escenario parte del estado inicial, con una red
// local nueva (bloque 0) y un repositorio documental vacío, y usa la primera obra de datos/obras-ejemplo.json (o del archivo indicado en DATOS_OBRAS).
import type { BaseContract, EventLog } from "ethers";
import { network } from "hardhat";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  abrirRepositorio,
  calcularHash,
  type Repositorio,
} from "../repositorio/repositorio.js";
import { desplegarObra, desplegarSupervision } from "../scripts/despliegue.js";

interface DatosActor {
  cuenta: number;
  nombre: string;
  cargo: string;
}

export interface DatosEvaluacion {
  nota: string;
  organoControl: DatosActor;
  obras: {
    codigo: string;
    descripcion: string;
    entidad: string;
    contratista: string;
    montoContratado: number;
    plazoDias: number;
    fechaSuscripcion: string;
    actores: Record<"representante" | "residente" | "supervisor", DatosActor>;
  }[];
}

/** Cuenta que no tiene ningún rol: la usan los intentos no autorizados. */
const CUENTA_AJENA = 5;

export function leerDatos(): DatosEvaluacion {
  return JSON.parse(
    readFileSync(
      fileURLToPath(
        new URL(`../${process.env.DATOS_OBRAS ?? "datos/obras-ejemplo.json"}`, import.meta.url),
      ),
      "utf8",
    ),
  );
}

export async function prepararEntorno(datos: DatosEvaluacion = leerDatos()) {
  const conexion = await network.create();
  const { ethers } = conexion;
  const bloqueInicial = await ethers.provider.getBlockNumber();
  const firmantes = await ethers.getSigners();
  const obra = datos.obras[0];
  const cuentas = {
    administrador: firmantes[0],
    representante: firmantes[obra.actores.representante.cuenta],
    residente: firmantes[obra.actores.residente.cuenta],
    supervisor: firmantes[obra.actores.supervisor.cuenta],
    organoControl: firmantes[datos.organoControl.cuenta],
    ajeno: firmantes[CUENTA_AJENA],
  };

  const directorio = mkdtempSync(join(tmpdir(), "evaluacion-"));
  const repositorio: Repositorio = abrirRepositorio(directorio);

  const direccionControl = await (
    await desplegarSupervision(ethers)
  ).getAddress();
  const controlAcceso = await ethers.getContractAt(
    "ControlAcceso",
    direccionControl,
  );
  await (
    await controlAcceso.registrarOrganoControl(cuentas.organoControl.address)
  ).wait();
  const desplegada = await desplegarObra(ethers, direccionControl, obra.codigo, {
    representante: cuentas.representante.address,
    residente: cuentas.residente.address,
    supervisor: cuentas.supervisor.address,
  });
  const { actores, ...publicos } = obra;
  repositorio.registrarObra(
    {
      ...publicos,
      ficticio: datos.nota.includes("FICTICIOS"),
      idObra: Number(desplegada.idObra),
      controlAcceso: direccionControl,
      notarizacion: desplegada.notarizacion,
      verificacion: desplegada.verificacion,
    },
    (["representante", "residente", "supervisor"] as const).map((rol) => ({
      cuenta: cuentas[rol].address,
      rol: rol[0].toUpperCase() + rol.slice(1),
      nombre: actores[rol].nombre,
      cargo: actores[rol].cargo,
    })),
  );

  const entorno = {
    ethers,
    cuentas,
    obra,
    repositorio,
    bloqueInicial,
    bloqueTrasPreparacion: await ethers.provider.getBlockNumber(),
    controlAcceso,
    notarizacion: await ethers.getContractAt(
      "NotarizacionObra",
      desplegada.notarizacion,
    ),
    verificacion: await ethers.getContractAt(
      "VerificacionObra",
      desplegada.verificacion,
    ),
    montoOriginal: BigInt(obra.montoContratado),
    plazoOriginal: BigInt(obra.plazoDias),
    nombresActores: Object.values(actores).map((actor) => actor.nombre),

    /** Como la interfaz: guarda el documento en el repositorio y devuelve su SHA-256. */
    guardar(texto: string, tipo: string) {
      return repositorio.guardarDocumento(Buffer.from(texto), {
        codigoObra: obra.codigo,
        tipo,
        nombreArchivo: `${tipo}.txt`,
      }).hash;
    },

    /** Como quien firma: lee el documento del repositorio y recalcula su hash. */
    revisar(hash: string) {
      const leido = repositorio.leerDocumento(hash);
      if (leido === undefined) {
        throw new Error(`El documento ${hash} no está en el repositorio`);
      }
      return calcularHash(leido.contenido);
    },

    /** Monto equivalente a un porcentaje del monto original, en puntos básicos. */
    porcentaje(puntosBasicos: bigint) {
      return (BigInt(obra.montoContratado) * puntosBasicos) / 10_000n;
    },

    async cerrar() {
      repositorio.cerrar();
      rmSync(directorio, { recursive: true, force: true });
      await conexion.close();
    },
  };
  return entorno;
}

export type Entorno = Awaited<ReturnType<typeof prepararEntorno>>;

/** Todos los eventos de un contrato, como los consulta el órgano de control (RF11). */
export function eventosDe(contrato: object) {
  return (contrato as BaseContract).queryFilter("*", 0) as Promise<EventLog[]>;
}

/** Ejecuta una operación que debe ser rechazada y devuelve el error del contrato. */
export async function intentar(operacion: () => Promise<unknown>) {
  try {
    const resultado = await operacion();
    if (resultado && typeof (resultado as { wait?: unknown }).wait === "function") {
      await (resultado as { wait: () => Promise<unknown> }).wait();
    }
    return { rechazada: false, error: "" };
  } catch (error) {
    // La red de Hardhat informa el error propio del contrato en el mensaje: "custom error 'Nombre(...)'".
    const mensaje = (error as Error).message ?? String(error);
    const errorDelContrato =
      (error as { revert?: { name?: string } }).revert?.name ??
      /custom error '(\w+)\(/.exec(mensaje)?.[1];
    return { rechazada: true, error: errorDelContrato ?? mensaje };
  }
}
