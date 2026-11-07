// Prueba de extremo a extremo del ciclo contractual (OE4): contratos y repositorio documental reales,
// con el mismo orden de despliegue del script. Cada paso depende del anterior, como en una obra real.
import { expect } from "chai";
import type { BaseContract, EventLog } from "ethers";
import { network } from "hardhat";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  abrirRepositorio,
  calcularHash,
  crearServidor,
  type Repositorio,
} from "../repositorio/repositorio.js";
import { desplegarObra, desplegarSupervision } from "../scripts/despliegue.js";

const { ethers } = await network.create();
const enlazar = {
  controlAcceso: (direccion: string) =>
    ethers.getContractAt("ControlAcceso", direccion),
  notarizacion: (direccion: string) =>
    ethers.getContractAt("NotarizacionObra", direccion),
  verificacion: (direccion: string) =>
    ethers.getContractAt("VerificacionObra", direccion),
};

/** Todos los eventos de un contrato, como los consulta el órgano de control (RF11). */
function eventosDe(contrato: object) {
  return (contrato as BaseContract).queryFilter("*", 0) as Promise<EventLog[]>;
}

const CODIGO = "OBRA-E2E-001";
const MONTO_ORIGINAL = 250_000_000n;
const UN_PORCIENTO = MONTO_ORIGINAL / 100n;
const PLAZO_ORIGINAL = 180n;
const NOMBRES = ["Representante E2E", "Residente E2E", "Supervisor E2E"];
const ESTADO = { Valida: 1n, Inconsistente: 2n };

describe("Ciclo contractual de extremo a extremo", function () {
  let directorio: string;
  let repositorio: Repositorio;
  let servidor: Server;
  let base: string;
  let firmantes: Awaited<ReturnType<typeof ethers.getSigners>>;
  let controlAcceso: Awaited<ReturnType<typeof enlazar.controlAcceso>>;
  let notarizacion: Awaited<ReturnType<typeof enlazar.notarizacion>>;
  let verificacion: Awaited<ReturnType<typeof enlazar.verificacion>>;
  let hashLiquidacion: string;

  /** Como la interfaz: calcula el hash, guarda el archivo en el repositorio y devuelve el hash. */
  async function subir(contenido: string, tipo: string) {
    const bytes = Buffer.from(contenido);
    const hash = calcularHash(bytes);
    const respuesta = await fetch(
      `${base}/api/documentos?obra=${CODIGO}&tipo=${tipo}&nombre=${tipo}.txt`,
      { method: "POST", body: bytes, headers: { "x-sha256": hash } },
    );
    expect(respuesta.ok).to.equal(true);
    return hash;
  }

  /** Como un firmante: descarga el documento y recalcula su hash antes de firmar. */
  async function revisar(hash: string) {
    const respuesta = await fetch(`${base}/api/documentos/${hash}`);
    return calcularHash(Buffer.from(await respuesta.arrayBuffer()));
  }

  async function validar(id: bigint, hash: string) {
    const [, , , supervisor] = firmantes;
    await verificacion
      .connect(supervisor)
      .validarModificacion(id, await revisar(hash));
    return verificacion.obtenerModificacion(id);
  }

  before(async function () {
    directorio = mkdtempSync(join(tmpdir(), "ciclo-"));
    repositorio = abrirRepositorio(directorio);
    servidor = crearServidor(repositorio);
    await new Promise<void>((listo) => servidor.listen(0, "127.0.0.1", listo));
    base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
    firmantes = await ethers.getSigners();
  });

  after(async function () {
    await new Promise((listo) => servidor.close(listo));
    repositorio.cerrar();
    rmSync(directorio, { recursive: true, force: true });
  });

  it("1. Despliega las capas en orden y registra la obra en la cadena y en el repositorio", async function () {
    const [, representante, residente, supervisor, organo] = firmantes;
    controlAcceso = await enlazar.controlAcceso(
      await (await desplegarSupervision(ethers)).getAddress(),
    );
    await controlAcceso.registrarOrganoControl(organo.address);
    const desplegada = await desplegarObra(
      ethers,
      await controlAcceso.getAddress(),
      CODIGO,
      {
        representante: representante.address,
        residente: residente.address,
        supervisor: supervisor.address,
      },
    );
    notarizacion = await enlazar.notarizacion(desplegada.notarizacion);
    verificacion = await enlazar.verificacion(desplegada.verificacion);
    repositorio.registrarObra(
      {
        codigo: CODIGO,
        descripcion: "Obra ficticia de la prueba de extremo a extremo",
        entidad: "Gobierno Regional Cusco",
        contratista: "Contratista ficticio S.A.C.",
        montoContratado: Number(MONTO_ORIGINAL),
        plazoDias: Number(PLAZO_ORIGINAL),
        fechaSuscripcion: "2026-01-15",
        ficticio: true,
        idObra: Number(desplegada.idObra),
        controlAcceso: await controlAcceso.getAddress(),
        notarizacion: desplegada.notarizacion,
        verificacion: desplegada.verificacion,
      },
      [representante, residente, supervisor].map((cuenta, indice) => ({
        cuenta: cuenta.address,
        rol: ["Representante", "Residente", "Supervisor"][indice],
        nombre: NOMBRES[indice],
        cargo: "Cargo de prueba",
      })),
    );

    expect(await controlAcceso.notarizacionDeObra(desplegada.idObra)).to.equal(
      desplegada.notarizacion,
    );
    expect(await controlAcceso.verificacionDeObra(desplegada.idObra)).to.equal(
      desplegada.verificacion,
    );
    expect(repositorio.obtenerObra(CODIGO)?.actores).to.have.length(3);
  });

  it("2. Notariza el contrato: el residente lo registra y los tres lo firman tras revisarlo", async function () {
    const [, representante, residente, supervisor] = firmantes;
    const hash = await subir("Contrato de obra E2E firmado", "contrato");
    await notarizacion
      .connect(residente)
      .registrarContrato(hash, MONTO_ORIGINAL, PLAZO_ORIGINAL);

    for (const firmante of [residente, supervisor, representante]) {
      await notarizacion.connect(firmante).firmarContrato(await revisar(hash));
    }

    expect(await notarizacion.estado()).to.equal(2n);
    expect(await notarizacion.verificarDocumento(hash)).to.equal(true);
  });

  it("3. Evalúa adicionales con sus autorizaciones y registra la inconsistencia de tramo", async function () {
    const [, representante, residente] = firmantes;

    const hashA1 = await subir("Adicional 1: 10 %", "adicional");
    await verificacion
      .connect(residente)
      .presentarAdicional(hashA1, 10n * UN_PORCIENTO);
    await verificacion
      .connect(representante)
      .registrarAutorizacion(
        1n,
        0,
        await subir("Resolucion de la gestion administrativa", "autorizacion"),
      );
    expect((await validar(1n, hashA1)).estado).to.equal(ESTADO.Valida);

    const hashA2 = await subir("Adicional 2: 10 % mas, sin titular", "adicional");
    await verificacion
      .connect(residente)
      .presentarAdicional(hashA2, 10n * UN_PORCIENTO);
    await verificacion
      .connect(representante)
      .registrarAutorizacion(
        2n,
        0,
        await subir("Otra resolucion de gestion", "autorizacion"),
      );
    const segundo = await validar(2n, hashA2);
    expect(segundo.estado).to.equal(ESTADO.Inconsistente);
    expect(segundo.porcentajeAcumuladoBps).to.equal(2000n);
  });

  it("4. Registra un deductivo y ampliaciones con y sin sustento", async function () {
    const [, , residente] = firmantes;

    const hashD = await subir("Deductivo vinculado al adicional 1", "deductivo");
    await verificacion
      .connect(residente)
      .presentarDeductivo(hashD, 5n * UN_PORCIENTO, 1n);
    expect((await validar(3n, hashD)).estado).to.equal(ESTADO.Valida);

    const hashP1 = await subir("Ampliacion de 30 dias", "ampliacion");
    await verificacion
      .connect(residente)
      .presentarAmpliacion(hashP1, 30n, PLAZO_ORIGINAL + 30n);
    expect((await validar(4n, hashP1)).estado).to.equal(ESTADO.Valida);

    const hashP2 = await subir("Ampliacion con plazo inflado", "ampliacion");
    await verificacion
      .connect(residente)
      .presentarAmpliacion(hashP2, 10n, PLAZO_ORIGINAL + 60n);
    expect((await validar(5n, hashP2)).estado).to.equal(ESTADO.Inconsistente);

    expect(await verificacion.montoVigente()).to.equal(
      MONTO_ORIGINAL + 5n * UN_PORCIENTO,
    );
    expect(await verificacion.plazoVigente()).to.equal(PLAZO_ORIGINAL + 30n);
  });

  it("5. Registra la liquidación coherente con lo pactado y cierra la obra", async function () {
    const [, , residente] = firmantes;
    hashLiquidacion = await subir("Liquidacion final E2E", "liquidacion");
    await verificacion
      .connect(residente)
      .presentarLiquidacion(hashLiquidacion, MONTO_ORIGINAL + 5n * UN_PORCIENTO);

    expect((await validar(6n, hashLiquidacion)).estado).to.equal(ESTADO.Valida);
    expect(await verificacion.obraLiquidada()).to.equal(true);
  });

  it("6. El órgano de control reconstruye el historial y verifica cada documento del repositorio", async function () {
    const [, , , , organo] = firmantes;
    const eventos = [
      ...(await eventosDe(notarizacion)),
      ...(await eventosDe(verificacion)),
    ];
    const nombres = eventos.map((evento) => evento.eventName);
    expect(nombres.filter((nombre) => nombre === "ContratoFirmado")).to.have.length(3);
    expect(nombres.filter((nombre) => nombre === "InconsistenciaRegistrada")).to.have.length(2);
    expect(nombres.filter((nombre) => nombre === "ModificacionValida")).to.have.length(4);

    const documentos = repositorio
      .obtenerObra(CODIGO)!
      .documentos.filter((documento) => documento.tipo !== "autorizacion");
    expect(documentos).to.have.length(7);
    for (const documento of documentos) {
      const hash = await revisar(documento.hash);
      const enContrato = await notarizacion.connect(organo).verificarDocumento(hash);
      let enModificacion = false;
      for (let id = 1n; id <= 6n && !enModificacion; id++) {
        enModificacion = await verificacion.connect(organo).verificarDocumento(id, hash);
      }
      expect(enContrato || enModificacion, documento.tipo).to.equal(true);
    }
  });

  it("7. Detecta un documento alterado después de su notarización", async function () {
    writeFileSync(
      join(repositorio.carpetaArchivos, hashLiquidacion.slice(2)),
      "Liquidacion final E2E con un monto cambiado",
    );

    const hashActual = await revisar(hashLiquidacion);

    expect(hashActual).to.not.equal(hashLiquidacion);
    expect(await verificacion.verificarDocumento(6n, hashActual)).to.equal(false);
    expect(await verificacion.verificarDocumento(6n, hashLiquidacion)).to.equal(true);
  });

  it("8. Los nombres de los actores solo están en el repositorio, no en la cadena", async function () {
    const eventos = [
      ...(await eventosDe(controlAcceso)),
      ...(await eventosDe(notarizacion)),
      ...(await eventosDe(verificacion)),
    ];
    const textoEnCadena = JSON.stringify(
      eventos.map((evento) => evento.args.map(String)),
    );

    for (const nombre of NOMBRES) {
      expect(textoEnCadena).to.not.include(nombre);
    }
    expect(textoEnCadena).to.include(CODIGO);
    expect(repositorio.obtenerObra(CODIGO)?.actores.map((actor) => actor.nombre)).to.have.members(NOMBRES);
  });
});
