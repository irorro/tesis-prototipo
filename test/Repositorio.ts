import { expect } from "chai";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  abrirRepositorio,
  calcularHash,
  crearServidor,
  type Repositorio,
} from "../repositorio/repositorio.js";

const OBRA = {
  codigo: "OBRA-EJEMPLO-001",
  descripcion: "Obra de ejemplo",
  entidad: "Gobierno Regional Cusco",
  contratista: "Contratista de ejemplo S.A.C.",
  montoContratado: 250_000_000,
  plazoDias: 180,
  fechaSuscripcion: "2026-01-15",
  ficticio: true,
  idObra: 1,
  controlAcceso: "0x00000000000000000000000000000000000000A1",
  notarizacion: "0x00000000000000000000000000000000000000B2",
  verificacion: "0x00000000000000000000000000000000000000C3",
};
const ACTORES = [
  {
    cuenta: "0x00000000000000000000000000000000000000D4",
    rol: "Residente",
    nombre: "Residente de ejemplo",
    cargo: "Residente de obra",
  },
];

describe("Repositorio documental", function () {
  let directorio: string;
  let repositorio: Repositorio;

  beforeEach(function () {
    directorio = mkdtempSync(join(tmpdir(), "repositorio-"));
    repositorio = abrirRepositorio(directorio);
  });

  afterEach(function () {
    repositorio.cerrar();
    rmSync(directorio, { recursive: true, force: true });
  });

  describe("RF12: documentos enlazados por su hash", function () {
    it("Guarda el documento con su SHA-256 y lo devuelve intacto", function () {
      const contenido = Buffer.from("Contrato de obra de ejemplo");

      const documento = repositorio.guardarDocumento(contenido, {
        codigoObra: OBRA.codigo,
        tipo: "contrato",
        nombreArchivo: "contrato.pdf",
      });

      expect(documento.hash).to.equal(calcularHash(contenido));
      expect(documento.hash).to.match(/^0x[0-9a-f]{64}$/);
      expect(documento.nuevo).to.equal(true);
      const leido = repositorio.leerDocumento(documento.hash);
      expect(leido?.contenido.equals(contenido)).to.equal(true);
      expect(leido?.documento.nombreArchivo).to.equal("contrato.pdf");
    });

    it("No duplica un contenido ya guardado", function () {
      const contenido = Buffer.from("Mismo contenido");
      const datos = {
        codigoObra: OBRA.codigo,
        tipo: "adicional",
        nombreArchivo: "a.pdf",
      };

      repositorio.guardarDocumento(contenido, datos);
      const segunda = repositorio.guardarDocumento(contenido, datos);

      expect(segunda.nuevo).to.equal(false);
    });

    it("Rechaza un documento cuyo hash enviado no coincide con su contenido", function () {
      expect(() =>
        repositorio.guardarDocumento(Buffer.from("Contenido"), {
          codigoObra: OBRA.codigo,
          tipo: "contrato",
          nombreArchivo: "c.pdf",
          hashEsperado: calcularHash(Buffer.from("Otro contenido")),
        }),
      ).to.throw("no coincide");
    });

    it("Un archivo alterado en la carpeta deja de coincidir con su hash", function () {
      const contenido = Buffer.from("Liquidacion de ejemplo");
      const { hash } = repositorio.guardarDocumento(contenido, {
        codigoObra: OBRA.codigo,
        tipo: "liquidacion",
        nombreArchivo: "l.pdf",
      });

      writeFileSync(
        join(repositorio.carpetaArchivos, hash.slice(2)),
        "Liquidacion alterada",
      );

      const leido = repositorio.leerDocumento(hash);
      expect(calcularHash(leido!.contenido)).to.not.equal(hash);
    });
  });

  describe("RNF04: datos públicos y personales fuera de la cadena", function () {
    it("Registra la obra con sus actores y documentos", function () {
      repositorio.registrarObra(OBRA, ACTORES);
      repositorio.guardarDocumento(Buffer.from("Contrato"), {
        codigoObra: OBRA.codigo,
        tipo: "contrato",
        nombreArchivo: "contrato.pdf",
      });

      const obra = repositorio.obtenerObra(OBRA.codigo);

      expect(obra?.montoContratado).to.equal(OBRA.montoContratado);
      expect(obra?.ficticio).to.equal(true);
      expect(obra?.notarizacion).to.equal(OBRA.notarizacion.toLowerCase());
      expect(obra?.actores[0].nombre).to.equal("Residente de ejemplo");
      expect(obra?.actores[0].cuenta).to.equal(ACTORES[0].cuenta.toLowerCase());
      expect(obra?.documentos).to.have.length(1);
      expect(repositorio.listarObras()).to.have.length(1);
    });

    it("No registra a medias una obra con datos repetidos", function () {
      repositorio.registrarObra(OBRA, ACTORES);

      expect(() =>
        repositorio.registrarObra(
          { ...OBRA, codigo: "OBRA-EJEMPLO-002" },
          [...ACTORES, ...ACTORES],
        ),
      ).to.throw();
      expect(repositorio.obtenerObra("OBRA-EJEMPLO-002")).to.equal(undefined);
    });
  });

  describe("API HTTP", function () {
    it("Recibe y entrega documentos, y rechaza un hash que no coincide", async function () {
      const servidor = crearServidor(repositorio);
      await new Promise<void>((listo) => servidor.listen(0, "127.0.0.1", listo));
      const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
      try {
        const contenido = Buffer.from("Adicional de ejemplo");
        const hash = calcularHash(contenido);

        const subida = await fetch(
          `${base}/api/documentos?obra=${OBRA.codigo}&tipo=adicional&nombre=adicional.pdf`,
          { method: "POST", body: contenido, headers: { "x-sha256": hash } },
        );
        expect(subida.status).to.equal(201);
        expect(((await subida.json()) as { hash: string }).hash).to.equal(hash);

        const descarga = await fetch(`${base}/api/documentos/${hash}`);
        expect(Buffer.from(await descarga.arrayBuffer()).equals(contenido)).to
          .be.true;

        const rechazada = await fetch(
          `${base}/api/documentos?obra=${OBRA.codigo}&tipo=adicional`,
          {
            method: "POST",
            body: Buffer.from("Otro"),
            headers: { "x-sha256": hash },
          },
        );
        expect(rechazada.status).to.equal(409);

        const inexistente = await fetch(`${base}/api/obras/NO-EXISTE`);
        expect(inexistente.status).to.equal(404);
      } finally {
        await new Promise((listo) => servidor.close(listo));
      }
    });
  });
});
