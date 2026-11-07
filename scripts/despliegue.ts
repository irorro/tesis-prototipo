// Orden de despliegue del prototipo (apartado 3.2.5): primero la capa de supervisión y luego,
// por cada obra, su notarización y su verificación vinculadas a ControlAcceso.
import type { HardhatEthers } from "@nomicfoundation/hardhat-ethers/types";

export interface CuentasDeObra {
  representante: string;
  residente: string;
  supervisor: string;
}

export interface ObraDesplegada {
  idObra: bigint;
  notarizacion: string;
  verificacion: string;
}

/** Despliega ControlAcceso desde la cuenta administradora (la primera de la red). */
export async function desplegarSupervision(ethers: HardhatEthers) {
  const controlAcceso = await ethers.deployContract("ControlAcceso");
  await controlAcceso.waitForDeployment();
  return controlAcceso;
}

/** Registra una obra con sus actores y despliega y vincula sus dos contratos. */
export async function desplegarObra(
  ethers: HardhatEthers,
  direccionControlAcceso: string,
  codigo: string,
  cuentas: CuentasDeObra,
): Promise<ObraDesplegada> {
  const controlAcceso = await ethers.getContractAt(
    "ControlAcceso",
    direccionControlAcceso,
  );
  await (
    await controlAcceso.registrarObra(
      codigo,
      cuentas.representante,
      cuentas.residente,
      cuentas.supervisor,
    )
  ).wait();
  const idObra = await controlAcceso.totalObras();

  const notarizacion = await ethers.deployContract("NotarizacionObra", [
    direccionControlAcceso,
    idObra,
  ]);
  await notarizacion.waitForDeployment();
  const direccionNotarizacion = await notarizacion.getAddress();
  await (
    await controlAcceso.vincularNotarizacion(idObra, direccionNotarizacion)
  ).wait();

  const verificacion = await ethers.deployContract("VerificacionObra", [
    direccionControlAcceso,
    direccionNotarizacion,
  ]);
  await verificacion.waitForDeployment();
  const direccionVerificacion = await verificacion.getAddress();
  await (
    await controlAcceso.vincularVerificacion(idObra, direccionVerificacion)
  ).wait();

  return {
    idObra,
    notarizacion: direccionNotarizacion,
    verificacion: direccionVerificacion,
  };
}
