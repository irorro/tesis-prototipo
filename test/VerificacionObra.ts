import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

// S/ 1 000 000.00 en céntimos: cada 1 % equivale a 1 000 000 céntimos.
const MONTO_ORIGINAL = 100_000_000n;
const UN_PORCIENTO = MONTO_ORIGINAL / 100n;
const PLAZO_ORIGINAL = 180n;
const HASH_CONTRATO = ethers.sha256(ethers.toUtf8Bytes("Contrato de obra"));

const TIPO = { Adicional: 0n, Deductivo: 1n, Ampliacion: 2n, Liquidacion: 3n };
const ESTADO = { Presentada: 0n, Valida: 1n, Inconsistente: 2n };
const AUTORIZACION = { Gestion: 0, Titular: 1, Contraloria: 2 };
const INCONSISTENCIA = {
  Ninguna: 0n,
  FaltaAutorizacionGestion: 1n,
  FaltaAutorizacionTitular: 2n,
  FaltaAutorizacionContraloria: 3n,
  ExcedeTopeLegal: 4n,
  DeductivoExcedeAdicional: 5n,
  PlazoNoSustentado: 6n,
  MontoLiquidacionDistinto: 7n,
};

function hashDe(texto: string) {
  return ethers.sha256(ethers.toUtf8Bytes(texto));
}

async function contratoPendienteFixture() {
  const [
    administrador,
    representante,
    residente,
    supervisor,
    organoControl,
    ajeno,
  ] = await ethers.getSigners();
  const controlAcceso = await ethers.deployContract("ControlAcceso");
  await controlAcceso.registrarObra(
    "OBRA-PRUEBA-001",
    representante.address,
    residente.address,
    supervisor.address,
  );
  await controlAcceso.registrarOrganoControl(organoControl.address);
  const notarizacion = await ethers.deployContract("NotarizacionObra", [
    await controlAcceso.getAddress(),
    1n,
  ]);
  await controlAcceso.vincularNotarizacion(1n, await notarizacion.getAddress());
  await notarizacion
    .connect(residente)
    .registrarContrato(HASH_CONTRATO, MONTO_ORIGINAL, PLAZO_ORIGINAL);
  const verificacion = await ethers.deployContract("VerificacionObra", [
    await controlAcceso.getAddress(),
    await notarizacion.getAddress(),
  ]);

  return {
    controlAcceso,
    notarizacion,
    verificacion,
    administrador,
    representante,
    residente,
    supervisor,
    organoControl,
    ajeno,
  };
}

async function contratoVigenteFixture() {
  const cuentas = await contratoPendienteFixture();
  for (const firmante of [
    cuentas.residente,
    cuentas.supervisor,
    cuentas.representante,
  ]) {
    await cuentas.notarizacion.connect(firmante).firmarContrato(HASH_CONTRATO);
  }

  return cuentas;
}

type Cuentas = Awaited<ReturnType<typeof contratoVigenteFixture>>;

async function siguienteId(cuentas: Cuentas) {
  return (await cuentas.verificacion.totalModificaciones()) + 1n;
}

/** El residente presenta un adicional, el representante registra sus autorizaciones y el supervisor lo valida. */
async function adicional(
  cuentas: Cuentas,
  monto: bigint,
  tiposAutorizacion: number[],
) {
  const id = await siguienteId(cuentas);
  const hash = hashDe(`Adicional ${id}`);
  await cuentas.verificacion
    .connect(cuentas.residente)
    .presentarAdicional(hash, monto);
  for (const tipo of tiposAutorizacion) {
    await cuentas.verificacion
      .connect(cuentas.representante)
      .registrarAutorizacion(id, tipo, hashDe(`Autorizacion ${id}-${tipo}`));
  }
  await cuentas.verificacion
    .connect(cuentas.supervisor)
    .validarModificacion(id, hash);
  return cuentas.verificacion.obtenerModificacion(id);
}

async function deductivo(cuentas: Cuentas, monto: bigint, idAdicional: bigint) {
  const id = await siguienteId(cuentas);
  const hash = hashDe(`Deductivo ${id}`);
  await cuentas.verificacion
    .connect(cuentas.residente)
    .presentarDeductivo(hash, monto, idAdicional);
  await cuentas.verificacion
    .connect(cuentas.supervisor)
    .validarModificacion(id, hash);
  return cuentas.verificacion.obtenerModificacion(id);
}

async function ampliacion(cuentas: Cuentas, dias: bigint, plazoTotal: bigint) {
  const id = await siguienteId(cuentas);
  const hash = hashDe(`Ampliacion ${id}`);
  await cuentas.verificacion
    .connect(cuentas.residente)
    .presentarAmpliacion(hash, dias, plazoTotal);
  await cuentas.verificacion
    .connect(cuentas.supervisor)
    .validarModificacion(id, hash);
  return cuentas.verificacion.obtenerModificacion(id);
}

async function liquidacion(cuentas: Cuentas, monto: bigint) {
  const id = await siguienteId(cuentas);
  const hash = hashDe(`Liquidacion ${id}`);
  await cuentas.verificacion
    .connect(cuentas.residente)
    .presentarLiquidacion(hash, monto);
  await cuentas.verificacion
    .connect(cuentas.supervisor)
    .validarModificacion(id, hash);
  return cuentas.verificacion.obtenerModificacion(id);
}

describe("VerificacionObra", function () {
  describe("Despliegue y vínculo", function () {
    it("Queda unida a la notarización y a la obra", async function () {
      const { controlAcceso, notarizacion, verificacion } =
        await networkHelpers.loadFixture(contratoVigenteFixture);

      expect(await verificacion.controlAcceso()).to.equal(
        await controlAcceso.getAddress(),
      );
      expect(await verificacion.notarizacion()).to.equal(
        await notarizacion.getAddress(),
      );
      expect(await verificacion.idObra()).to.equal(1n);
      expect(await verificacion.montoVigente()).to.equal(MONTO_ORIGINAL);
      expect(await verificacion.plazoVigente()).to.equal(PLAZO_ORIGINAL);
    });

    it("Solo el administrador la despliega, y con una notarización de su capa de supervisión", async function () {
      const {
        controlAcceso,
        notarizacion,
        verificacion,
        residente,
        representante,
        supervisor,
      } = await networkHelpers.loadFixture(contratoVigenteFixture);

      await expect(
        ethers.deployContract(
          "VerificacionObra",
          [await controlAcceso.getAddress(), await notarizacion.getAddress()],
          residente,
        ),
      )
        .to.be.revertedWithCustomError(verificacion, "NoEsAdministrador")
        .withArgs(residente.address);

      const otroControl = await ethers.deployContract("ControlAcceso");
      await otroControl.registrarObra(
        "OBRA-PRUEBA-001",
        representante.address,
        residente.address,
        supervisor.address,
      );
      const notarizacionAjena = await ethers.deployContract(
        "NotarizacionObra",
        [await otroControl.getAddress(), 1n],
      );
      await expect(
        ethers.deployContract("VerificacionObra", [
          await controlAcceso.getAddress(),
          await notarizacionAjena.getAddress(),
        ]),
      )
        .to.be.revertedWithCustomError(verificacion, "NotarizacionInvalida")
        .withArgs(await notarizacionAjena.getAddress());
    });

    it("El administrador la vincula a la obra una sola vez y se emite el evento", async function () {
      const { controlAcceso, notarizacion, verificacion, administrador } =
        await networkHelpers.loadFixture(contratoVigenteFixture);
      const direccion = await verificacion.getAddress();
      const fecha = (await networkHelpers.time.latest()) + 100;
      await networkHelpers.time.setNextBlockTimestamp(fecha);

      await expect(controlAcceso.vincularVerificacion(1n, direccion))
        .to.emit(controlAcceso, "VerificacionVinculada")
        .withArgs(1n, direccion, administrador.address, fecha);
      expect(await controlAcceso.verificacionDeObra(1n)).to.equal(direccion);

      const otra = await ethers.deployContract("VerificacionObra", [
        await controlAcceso.getAddress(),
        await notarizacion.getAddress(),
      ]);
      await expect(
        controlAcceso.vincularVerificacion(1n, await otra.getAddress()),
      )
        .to.be.revertedWithCustomError(controlAcceso, "VerificacionYaVinculada")
        .withArgs(1n);
    });

    it("Exige la notarización vinculada y rechaza una verificación de otra notarización", async function () {
      const {
        controlAcceso,
        notarizacion,
        verificacion,
        representante,
        residente,
        supervisor,
      } = await networkHelpers.loadFixture(contratoVigenteFixture);
      await controlAcceso.registrarObra(
        "OBRA-PRUEBA-002",
        representante.address,
        residente.address,
        supervisor.address,
      );
      const notarizacion2 = await ethers.deployContract("NotarizacionObra", [
        await controlAcceso.getAddress(),
        2n,
      ]);
      const verificacion2 = await ethers.deployContract("VerificacionObra", [
        await controlAcceso.getAddress(),
        await notarizacion2.getAddress(),
      ]);

      await expect(
        controlAcceso.vincularVerificacion(2n, await verificacion2.getAddress()),
      )
        .to.be.revertedWithCustomError(controlAcceso, "NotarizacionNoVinculada")
        .withArgs(2n);

      const otraNotarizacion = await ethers.deployContract("NotarizacionObra", [
        await controlAcceso.getAddress(),
        1n,
      ]);
      const verificacionDeOtra = await ethers.deployContract(
        "VerificacionObra",
        [
          await controlAcceso.getAddress(),
          await otraNotarizacion.getAddress(),
        ],
      );
      const direccion = await verificacionDeOtra.getAddress();
      await expect(controlAcceso.vincularVerificacion(1n, direccion))
        .to.be.revertedWithCustomError(controlAcceso, "ContratoPorObraInvalido")
        .withArgs(direccion);

      expect(await controlAcceso.notarizacionDeObra(1n)).to.equal(
        await notarizacion.getAddress(),
      );
      expect(await controlAcceso.verificacionDeObra(1n)).to.equal(
        ethers.ZeroAddress,
      );
      expect(await verificacion.notarizacion()).to.equal(
        await notarizacion.getAddress(),
      );
    });

    it("Solo el administrador puede vincularla", async function () {
      const { controlAcceso, verificacion, residente } =
        await networkHelpers.loadFixture(contratoVigenteFixture);

      await expect(
        controlAcceso
          .connect(residente)
          .vincularVerificacion(1n, await verificacion.getAddress()),
      )
        .to.be.revertedWithCustomError(controlAcceso, "NoEsAdministrador")
        .withArgs(residente.address);
    });
  });

  describe("SLA-01: contrato vigente", function () {
    it("No admite modificaciones mientras el contrato esté pendiente", async function () {
      const { verificacion, residente } = await networkHelpers.loadFixture(
        contratoPendienteFixture,
      );

      await expect(
        verificacion
          .connect(residente)
          .presentarAdicional(hashDe("Adicional"), UN_PORCIENTO),
      ).to.be.revertedWithCustomError(verificacion, "ContratoNoVigente");
      await expect(
        verificacion
          .connect(residente)
          .presentarAmpliacion(hashDe("Ampliacion"), 10n, PLAZO_ORIGINAL + 10n),
      ).to.be.revertedWithCustomError(verificacion, "ContratoNoVigente");
    });
  });

  describe("RF07 y SLA-02: firmas de residente y supervisor", function () {
    it("Solo el residente presenta modificaciones", async function () {
      const {
        verificacion,
        administrador,
        representante,
        supervisor,
        organoControl,
        ajeno,
      } = await networkHelpers.loadFixture(contratoVigenteFixture);

      for (const cuenta of [
        administrador,
        representante,
        supervisor,
        organoControl,
        ajeno,
      ]) {
        await expect(
          verificacion
            .connect(cuenta)
            .presentarAdicional(hashDe("Adicional"), UN_PORCIENTO),
        )
          .to.be.revertedWithCustomError(verificacion, "NoEsResidente")
          .withArgs(cuenta.address);
      }
    });

    it("Solo el supervisor valida, y sin su firma la modificación no se evalúa", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      const { verificacion, residente, representante, ajeno } = cuentas;
      const hash = hashDe("Adicional sin validar");
      await verificacion.connect(residente).presentarAdicional(hash, UN_PORCIENTO);
      await verificacion
        .connect(representante)
        .registrarAutorizacion(1n, AUTORIZACION.Gestion, hashDe("Autorizacion"));

      for (const cuenta of [residente, representante, ajeno]) {
        await expect(verificacion.connect(cuenta).validarModificacion(1n, hash))
          .to.be.revertedWithCustomError(verificacion, "NoEsSupervisor")
          .withArgs(cuenta.address);
      }

      const modificacion = await verificacion.obtenerModificacion(1n);
      expect(modificacion.estado).to.equal(ESTADO.Presentada);
      expect(await verificacion.modificacionesPendientes()).to.equal(1n);
      expect(await verificacion.montoVigente()).to.equal(MONTO_ORIGINAL);
    });

    it("El supervisor debe enviar el hash presentado y no puede validar dos veces", async function () {
      const { verificacion, residente, supervisor } =
        await networkHelpers.loadFixture(contratoVigenteFixture);
      const hash = hashDe("Ampliacion");
      await verificacion
        .connect(residente)
        .presentarAmpliacion(hash, 10n, PLAZO_ORIGINAL + 10n);
      const hashAlterado = hashDe("Ampliacion alterada");

      await expect(
        verificacion.connect(supervisor).validarModificacion(1n, hashAlterado),
      )
        .to.be.revertedWithCustomError(verificacion, "HashNoCoincide")
        .withArgs(hashAlterado);

      await verificacion.connect(supervisor).validarModificacion(1n, hash);
      await expect(verificacion.connect(supervisor).validarModificacion(1n, hash))
        .to.be.revertedWithCustomError(verificacion, "ModificacionYaEvaluada")
        .withArgs(1n);
      await expect(verificacion.connect(supervisor).validarModificacion(9n, hash))
        .to.be.revertedWithCustomError(verificacion, "ModificacionInexistente")
        .withArgs(9n);
    });

    it("Se emiten los eventos de presentación y validación con autor y fecha", async function () {
      const { verificacion, residente, representante, supervisor } =
        await networkHelpers.loadFixture(contratoVigenteFixture);
      const hash = hashDe("Adicional");
      const fecha = (await networkHelpers.time.latest()) + 100;
      await networkHelpers.time.setNextBlockTimestamp(fecha);

      await expect(
        verificacion.connect(residente).presentarAdicional(hash, UN_PORCIENTO),
      )
        .to.emit(verificacion, "ModificacionPresentada")
        .withArgs(
          1n,
          1n,
          TIPO.Adicional,
          hash,
          UN_PORCIENTO,
          0n,
          residente.address,
          fecha,
        );

      await networkHelpers.time.setNextBlockTimestamp(fecha + 10);
      const hashAutorizacion = hashDe("Autorizacion");
      await expect(
        verificacion
          .connect(representante)
          .registrarAutorizacion(1n, AUTORIZACION.Gestion, hashAutorizacion),
      )
        .to.emit(verificacion, "AutorizacionRegistrada")
        .withArgs(
          1n,
          1n,
          AUTORIZACION.Gestion,
          hashAutorizacion,
          representante.address,
          fecha + 10,
        );

      await networkHelpers.time.setNextBlockTimestamp(fecha + 20);
      await expect(verificacion.connect(supervisor).validarModificacion(1n, hash))
        .to.emit(verificacion, "ModificacionValida")
        .withArgs(1n, 1n, TIPO.Adicional, supervisor.address, fecha + 20);

      const modificacion = await verificacion.obtenerModificacion(1n);
      expect(modificacion.presentadoPor).to.equal(residente.address);
      expect(modificacion.fechaPresentacion).to.equal(fecha);
      expect(modificacion.validadoPor).to.equal(supervisor.address);
      expect(modificacion.fechaEvaluacion).to.equal(fecha + 20);
      expect(
        await verificacion.hashAutorizacion(1n, AUTORIZACION.Gestion),
      ).to.equal(hashAutorizacion);
    });

    it("Rechaza hash vacío, monto cero y días cero", async function () {
      const { verificacion, residente } = await networkHelpers.loadFixture(
        contratoVigenteFixture,
      );
      const comoResidente = verificacion.connect(residente);

      await expect(
        comoResidente.presentarAdicional(ethers.ZeroHash, UN_PORCIENTO),
      ).to.be.revertedWithCustomError(verificacion, "HashInvalido");
      await expect(
        comoResidente.presentarAdicional(hashDe("Adicional"), 0n),
      ).to.be.revertedWithCustomError(verificacion, "MontoInvalido");
      await expect(
        comoResidente.presentarAmpliacion(hashDe("Ampliacion"), 0n, PLAZO_ORIGINAL),
      ).to.be.revertedWithCustomError(verificacion, "DiasInvalidos");
      await expect(
        comoResidente.presentarLiquidacion(hashDe("Liquidacion"), 0n),
      ).to.be.revertedWithCustomError(verificacion, "MontoInvalido");
    });
  });

  describe("RF04: autorizaciones de los adicionales", function () {
    it("Solo el representante registra autorizaciones", async function () {
      const { verificacion, residente, supervisor, ajeno } =
        await networkHelpers.loadFixture(contratoVigenteFixture);
      await verificacion
        .connect(residente)
        .presentarAdicional(hashDe("Adicional"), UN_PORCIENTO);

      for (const cuenta of [residente, supervisor, ajeno]) {
        await expect(
          verificacion
            .connect(cuenta)
            .registrarAutorizacion(1n, AUTORIZACION.Gestion, hashDe("A")),
        )
          .to.be.revertedWithCustomError(verificacion, "NoEsRepresentante")
          .withArgs(cuenta.address);
      }
    });

    it("No se repiten, no aplican a otras modificaciones ni a un adicional ya evaluado", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      const { verificacion, residente, representante } = cuentas;
      await verificacion
        .connect(residente)
        .presentarAdicional(hashDe("Adicional 1"), UN_PORCIENTO);
      const comoRepresentante = verificacion.connect(representante);
      await comoRepresentante.registrarAutorizacion(
        1n,
        AUTORIZACION.Gestion,
        hashDe("Autorizacion"),
      );

      await expect(
        comoRepresentante.registrarAutorizacion(
          1n,
          AUTORIZACION.Gestion,
          hashDe("Otra autorizacion"),
        ),
      )
        .to.be.revertedWithCustomError(verificacion, "AutorizacionYaRegistrada")
        .withArgs(1n, AUTORIZACION.Gestion);
      await expect(
        comoRepresentante.registrarAutorizacion(
          1n,
          AUTORIZACION.Titular,
          ethers.ZeroHash,
        ),
      ).to.be.revertedWithCustomError(verificacion, "HashInvalido");

      await cuentas.verificacion
        .connect(cuentas.supervisor)
        .validarModificacion(1n, hashDe("Adicional 1"));
      await expect(
        comoRepresentante.registrarAutorizacion(
          1n,
          AUTORIZACION.Titular,
          hashDe("Tardia"),
        ),
      )
        .to.be.revertedWithCustomError(verificacion, "ModificacionYaEvaluada")
        .withArgs(1n);

      await verificacion
        .connect(residente)
        .presentarAmpliacion(hashDe("Ampliacion"), 5n, PLAZO_ORIGINAL + 5n);
      await expect(
        comoRepresentante.registrarAutorizacion(
          2n,
          AUTORIZACION.Titular,
          hashDe("Autorizacion"),
        ),
      )
        .to.be.revertedWithCustomError(verificacion, "AutorizacionNoAplicable")
        .withArgs(2n);
    });
  });

  describe("SLA-03: hasta el 15 %", function () {
    it("Con la autorización de la gestión administrativa es válido, incluso en el 15 % exacto", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const resultado = await adicional(cuentas, 15n * UN_PORCIENTO, [
        AUTORIZACION.Gestion,
      ]);

      expect(resultado.estado).to.equal(ESTADO.Valida);
      expect(resultado.porcentajeAcumuladoBps).to.equal(1500n);
      expect(await cuentas.verificacion.totalAdicionalesValidos()).to.equal(
        15n * UN_PORCIENTO,
      );
    });

    it("Sin esa autorización queda como inconsistencia y no suma al monto", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const resultado = await adicional(cuentas, 5n * UN_PORCIENTO, []);

      expect(resultado.estado).to.equal(ESTADO.Inconsistente);
      expect(resultado.inconsistencia).to.equal(
        INCONSISTENCIA.FaltaAutorizacionGestion,
      );
      expect(await cuentas.verificacion.montoVigente()).to.equal(MONTO_ORIGINAL);
    });
  });

  describe("SLA-04: más del 15 % y hasta el 30 %", function () {
    it("Un céntimo sobre el 15 % ya exige la autorización del titular", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const resultado = await adicional(cuentas, 15n * UN_PORCIENTO + 1n, [
        AUTORIZACION.Gestion,
      ]);

      expect(resultado.estado).to.equal(ESTADO.Inconsistente);
      expect(resultado.inconsistencia).to.equal(
        INCONSISTENCIA.FaltaAutorizacionTitular,
      );
    });

    it("Con la autorización del titular es válido, incluso en el 30 % exacto", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const resultado = await adicional(cuentas, 30n * UN_PORCIENTO, [
        AUTORIZACION.Titular,
      ]);

      expect(resultado.estado).to.equal(ESTADO.Valida);
      expect(resultado.porcentajeAcumuladoBps).to.equal(3000n);
    });
  });

  describe("SLA-05: más del 30 % y hasta el 50 %", function () {
    it("Con el titular y sin la Contraloría queda como inconsistencia", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const resultado = await adicional(cuentas, 30n * UN_PORCIENTO + 1n, [
        AUTORIZACION.Titular,
      ]);

      expect(resultado.inconsistencia).to.equal(
        INCONSISTENCIA.FaltaAutorizacionContraloria,
      );
    });

    it("Con la Contraloría y sin el titular queda como inconsistencia", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const resultado = await adicional(cuentas, 40n * UN_PORCIENTO, [
        AUTORIZACION.Contraloria,
      ]);

      expect(resultado.inconsistencia).to.equal(
        INCONSISTENCIA.FaltaAutorizacionTitular,
      );
    });

    it("Con ambas autorizaciones es válido, incluso en el 50 % exacto", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const resultado = await adicional(cuentas, 50n * UN_PORCIENTO, [
        AUTORIZACION.Titular,
        AUTORIZACION.Contraloria,
      ]);

      expect(resultado.estado).to.equal(ESTADO.Valida);
      expect(resultado.porcentajeAcumuladoBps).to.equal(5000n);
    });
  });

  describe("SLA-06: más del 50 %", function () {
    it("Excede el tope legal aunque tenga todas las autorizaciones", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const resultado = await adicional(cuentas, 50n * UN_PORCIENTO + 1n, [
        AUTORIZACION.Gestion,
        AUTORIZACION.Titular,
        AUTORIZACION.Contraloria,
      ]);

      expect(resultado.estado).to.equal(ESTADO.Inconsistente);
      expect(resultado.inconsistencia).to.equal(INCONSISTENCIA.ExcedeTopeLegal);
      expect(await cuentas.verificacion.totalAdicionalesValidos()).to.equal(0n);
    });
  });

  describe("RF05: tramos acumulativos", function () {
    it("El tramo se calcula con el acumulado de los adicionales válidos", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      await adicional(cuentas, 10n * UN_PORCIENTO, [AUTORIZACION.Gestion]);

      const segundo = await adicional(cuentas, 10n * UN_PORCIENTO, [
        AUTORIZACION.Gestion,
      ]);

      expect(segundo.porcentajeAcumuladoBps).to.equal(2000n);
      expect(segundo.inconsistencia).to.equal(
        INCONSISTENCIA.FaltaAutorizacionTitular,
      );
    });

    it("Un adicional inconsistente no cuenta en el acumulado", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      await adicional(cuentas, 20n * UN_PORCIENTO, []);

      const segundo = await adicional(cuentas, 10n * UN_PORCIENTO, [
        AUTORIZACION.Gestion,
      ]);

      expect(segundo.estado).to.equal(ESTADO.Valida);
      expect(segundo.porcentajeAcumuladoBps).to.equal(1000n);
    });
  });

  describe("Deductivos vinculados", function () {
    it("Restan del acumulado de adicionales y del monto vigente", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      await adicional(cuentas, 20n * UN_PORCIENTO, [AUTORIZACION.Titular]);

      const resultado = await deductivo(cuentas, 10n * UN_PORCIENTO, 1n);
      expect(resultado.estado).to.equal(ESTADO.Valida);
      expect(resultado.idAdicional).to.equal(1n);
      expect(await cuentas.verificacion.deductivosDeAdicional(1n)).to.equal(
        10n * UN_PORCIENTO,
      );

      const tercero = await adicional(cuentas, 5n * UN_PORCIENTO, [
        AUTORIZACION.Gestion,
      ]);
      expect(tercero.estado).to.equal(ESTADO.Valida);
      expect(tercero.porcentajeAcumuladoBps).to.equal(1500n);
      expect(await cuentas.verificacion.montoVigente()).to.equal(
        MONTO_ORIGINAL + 15n * UN_PORCIENTO,
      );
    });

    it("No pueden superar el monto del adicional al que se vinculan", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      await adicional(cuentas, 10n * UN_PORCIENTO, [AUTORIZACION.Gestion]);
      await deductivo(cuentas, 6n * UN_PORCIENTO, 1n);

      const exceso = await deductivo(cuentas, 4n * UN_PORCIENTO + 1n, 1n);

      expect(exceso.estado).to.equal(ESTADO.Inconsistente);
      expect(exceso.inconsistencia).to.equal(
        INCONSISTENCIA.DeductivoExcedeAdicional,
      );
      expect(await cuentas.verificacion.totalDeductivosValidos()).to.equal(
        6n * UN_PORCIENTO,
      );
    });

    it("Solo se vinculan a un adicional válido", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      const { verificacion, residente } = cuentas;
      await adicional(cuentas, 5n * UN_PORCIENTO, []);
      await ampliacion(cuentas, 5n, PLAZO_ORIGINAL + 5n);

      for (const idAdicional of [0n, 1n, 2n, 9n]) {
        await expect(
          verificacion
            .connect(residente)
            .presentarDeductivo(hashDe("Deductivo"), UN_PORCIENTO, idAdicional),
        )
          .to.be.revertedWithCustomError(verificacion, "AdicionalNoValido")
          .withArgs(idAdicional);
      }
    });
  });

  describe("RF06 y SLA-07: ampliaciones de plazo", function () {
    it("Se registra si el plazo total es el original más las ampliaciones aprobadas", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const primera = await ampliacion(cuentas, 30n, PLAZO_ORIGINAL + 30n);
      const segunda = await ampliacion(cuentas, 15n, PLAZO_ORIGINAL + 45n);

      expect(primera.estado).to.equal(ESTADO.Valida);
      expect(segunda.estado).to.equal(ESTADO.Valida);
      expect(await cuentas.verificacion.totalDiasAprobados()).to.equal(45n);
      expect(await cuentas.verificacion.plazoVigente()).to.equal(
        PLAZO_ORIGINAL + 45n,
      );
    });

    it("Un plazo total no sustentado queda como inconsistencia y no suma días", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      await ampliacion(cuentas, 30n, PLAZO_ORIGINAL + 30n);

      const resultado = await ampliacion(cuentas, 15n, PLAZO_ORIGINAL + 60n);

      expect(resultado.estado).to.equal(ESTADO.Inconsistente);
      expect(resultado.inconsistencia).to.equal(
        INCONSISTENCIA.PlazoNoSustentado,
      );
      expect(resultado.plazoDeclarado).to.equal(PLAZO_ORIGINAL + 60n);
      expect(await cuentas.verificacion.plazoVigente()).to.equal(
        PLAZO_ORIGINAL + 30n,
      );
    });
  });

  describe("RF09 y SLA-08: liquidación", function () {
    it("Se registra si su monto es el original más adicionales válidos menos deductivos", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      await adicional(cuentas, 20n * UN_PORCIENTO, [AUTORIZACION.Titular]);
      await deductivo(cuentas, 5n * UN_PORCIENTO, 1n);
      await adicional(cuentas, 3n * UN_PORCIENTO, []);

      const resultado = await liquidacion(
        cuentas,
        MONTO_ORIGINAL + 15n * UN_PORCIENTO,
      );

      expect(resultado.estado).to.equal(ESTADO.Valida);
      expect(await cuentas.verificacion.obraLiquidada()).to.equal(true);
      expect(await cuentas.verificacion.liquidacionPendiente()).to.equal(false);
    });

    it("Un monto distinto queda como inconsistencia y admite otra liquidación", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);

      const distinta = await liquidacion(cuentas, MONTO_ORIGINAL + 1n);
      expect(distinta.estado).to.equal(ESTADO.Inconsistente);
      expect(distinta.inconsistencia).to.equal(
        INCONSISTENCIA.MontoLiquidacionDistinto,
      );
      expect(await cuentas.verificacion.obraLiquidada()).to.equal(false);

      const correcta = await liquidacion(cuentas, MONTO_ORIGINAL);
      expect(correcta.estado).to.equal(ESTADO.Valida);
    });

    it("No se presenta con modificaciones pendientes ni admite otras mientras está en curso", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      const { verificacion, residente, supervisor } = cuentas;
      await verificacion
        .connect(residente)
        .presentarAmpliacion(hashDe("Ampliacion"), 5n, PLAZO_ORIGINAL + 5n);

      await expect(
        verificacion
          .connect(residente)
          .presentarLiquidacion(hashDe("Liquidacion"), MONTO_ORIGINAL),
      )
        .to.be.revertedWithCustomError(verificacion, "ModificacionesPendientes")
        .withArgs(1n);

      await verificacion
        .connect(supervisor)
        .validarModificacion(1n, hashDe("Ampliacion"));
      await verificacion
        .connect(residente)
        .presentarLiquidacion(hashDe("Liquidacion"), MONTO_ORIGINAL);
      await expect(
        verificacion
          .connect(residente)
          .presentarAdicional(hashDe("Adicional"), UN_PORCIENTO),
      ).to.be.revertedWithCustomError(verificacion, "LiquidacionEnCurso");
    });

    it("Una obra liquidada no admite más modificaciones", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      await liquidacion(cuentas, MONTO_ORIGINAL);

      await expect(
        cuentas.verificacion
          .connect(cuentas.residente)
          .presentarAmpliacion(hashDe("Ampliacion"), 5n, PLAZO_ORIGINAL + 5n),
      ).to.be.revertedWithCustomError(cuentas.verificacion, "ObraYaLiquidada");
    });
  });

  describe("RF08: inconsistencias", function () {
    it("Se emite el evento con su motivo y el registro se conserva", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      const { verificacion, residente, supervisor } = cuentas;
      const hash = hashDe("Adicional excesivo");
      await verificacion
        .connect(residente)
        .presentarAdicional(hash, 60n * UN_PORCIENTO);
      const fecha = (await networkHelpers.time.latest()) + 100;
      await networkHelpers.time.setNextBlockTimestamp(fecha);

      await expect(verificacion.connect(supervisor).validarModificacion(1n, hash))
        .to.emit(verificacion, "InconsistenciaRegistrada")
        .withArgs(
          1n,
          1n,
          TIPO.Adicional,
          INCONSISTENCIA.ExcedeTopeLegal,
          supervisor.address,
          fecha,
        );

      const registro = await verificacion.obtenerModificacion(1n);
      expect(registro.monto).to.equal(60n * UN_PORCIENTO);
      expect(registro.hashDocumento).to.equal(hash);
      expect(registro.inconsistencia).to.equal(INCONSISTENCIA.ExcedeTopeLegal);
    });
  });

  describe("RF10: verificación de documentos de las modificaciones", function () {
    it("Coincide el documento evaluado y no coincide uno alterado ni uno pendiente", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      const { verificacion, residente, organoControl } = cuentas;
      await ampliacion(cuentas, 10n, PLAZO_ORIGINAL + 10n);
      await verificacion
        .connect(residente)
        .presentarAmpliacion(hashDe("Ampliacion 2"), 5n, PLAZO_ORIGINAL + 15n);
      const comoOrgano = verificacion.connect(organoControl);

      expect(
        await comoOrgano.verificarDocumento(1n, hashDe("Ampliacion 1")),
      ).to.equal(true);
      expect(
        await comoOrgano.verificarDocumento(1n, hashDe("Ampliacion 1 alterada")),
      ).to.equal(false);
      expect(
        await comoOrgano.verificarDocumento(2n, hashDe("Ampliacion 2")),
      ).to.equal(false);
      expect(
        await comoOrgano.verificarDocumento(9n, hashDe("Ampliacion 1")),
      ).to.equal(false);
    });
  });

  describe("RNF03: inmutabilidad", function () {
    it("La interfaz no expone funciones para editar o borrar modificaciones", async function () {
      const { verificacion } = await networkHelpers.loadFixture(
        contratoVigenteFixture,
      );
      const funcionesQueEscriben = verificacion.interface.fragments
        .filter(
          (fragmento) =>
            fragmento.type === "function" &&
            !(fragmento as unknown as { constant: boolean }).constant,
        )
        .map((fragmento) => (fragmento as unknown as { name: string }).name)
        .sort();

      expect(funcionesQueEscriben).to.deep.equal([
        "presentarAdicional",
        "presentarAmpliacion",
        "presentarDeductivo",
        "presentarLiquidacion",
        "registrarAutorizacion",
        "validarModificacion",
      ]);
    });

    it("Una modificación evaluada conserva su estado y sus datos", async function () {
      const cuentas = await networkHelpers.loadFixture(contratoVigenteFixture);
      await adicional(cuentas, 5n * UN_PORCIENTO, []);

      await expect(
        cuentas.verificacion
          .connect(cuentas.supervisor)
          .validarModificacion(1n, hashDe("Adicional 1")),
      ).to.be.revertedWithCustomError(
        cuentas.verificacion,
        "ModificacionYaEvaluada",
      );
      const registro = await cuentas.verificacion.obtenerModificacion(1n);
      expect(registro.estado).to.equal(ESTADO.Inconsistente);
      expect(registro.monto).to.equal(5n * UN_PORCIENTO);
    });
  });
});
