import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

const CODIGO_OBRA = "OBRA-PRUEBA-001";
const DOCUMENTO = "Contrato de obra de prueba";
const HASH_DOCUMENTO = ethers.sha256(ethers.toUtf8Bytes(DOCUMENTO));
const MONTO_ORIGINAL = 2_548_031_900n;
const PLAZO_ORIGINAL = 180n;
const ESTADO = { SinRegistrar: 0n, Pendiente: 1n, Vigente: 2n };
const ROL = { Representante: 1n, Residente: 2n, Supervisor: 3n };

async function desplegarFixture() {
  const [
    administrador,
    representante,
    residente,
    supervisor,
    organoControl,
    ajeno,
    actorOtraObra,
  ] = await ethers.getSigners();
  const controlAcceso = await ethers.deployContract("ControlAcceso");
  await controlAcceso.registrarObra(
    CODIGO_OBRA,
    representante.address,
    residente.address,
    supervisor.address,
  );
  await controlAcceso.registrarObra(
    "OBRA-PRUEBA-002",
    representante.address,
    actorOtraObra.address,
    supervisor.address,
  );
  await controlAcceso.registrarOrganoControl(organoControl.address);
  const notarizacion = await ethers.deployContract("NotarizacionObra", [
    await controlAcceso.getAddress(),
    1n,
  ]);

  return {
    controlAcceso,
    notarizacion,
    administrador,
    representante,
    residente,
    supervisor,
    organoControl,
    ajeno,
    actorOtraObra,
  };
}

async function contratoRegistradoFixture() {
  const cuentas = await desplegarFixture();
  await cuentas.notarizacion
    .connect(cuentas.residente)
    .registrarContrato(HASH_DOCUMENTO, MONTO_ORIGINAL, PLAZO_ORIGINAL);

  return cuentas;
}

async function contratoVigenteFixture() {
  const cuentas = await contratoRegistradoFixture();
  for (const firmante of [
    cuentas.residente,
    cuentas.supervisor,
    cuentas.representante,
  ]) {
    await cuentas.notarizacion.connect(firmante).firmarContrato(HASH_DOCUMENTO);
  }

  return cuentas;
}

describe("NotarizacionObra", function () {
  describe("Despliegue", function () {
    it("Queda vinculado a la capa de supervisión y a su obra, sin contrato registrado", async function () {
      const { controlAcceso, notarizacion } =
        await networkHelpers.loadFixture(desplegarFixture);

      expect(await notarizacion.controlAcceso()).to.equal(
        await controlAcceso.getAddress(),
      );
      expect(await notarizacion.idObra()).to.equal(1n);
      expect(await notarizacion.estado()).to.equal(ESTADO.SinRegistrar);
      await expect(
        notarizacion.obtenerContrato(),
      ).to.be.revertedWithCustomError(notarizacion, "ContratoNoRegistrado");
    });

    it("Solo el administrador puede desplegarlo", async function () {
      const { controlAcceso, notarizacion, residente } =
        await networkHelpers.loadFixture(desplegarFixture);

      await expect(
        ethers.deployContract(
          "NotarizacionObra",
          [await controlAcceso.getAddress(), 1n],
          residente,
        ),
      )
        .to.be.revertedWithCustomError(notarizacion, "NoEsAdministrador")
        .withArgs(residente.address);
    });

    it("Rechaza una obra inexistente", async function () {
      const { controlAcceso } =
        await networkHelpers.loadFixture(desplegarFixture);

      await expect(
        ethers.deployContract("NotarizacionObra", [
          await controlAcceso.getAddress(),
          99n,
        ]),
      )
        .to.be.revertedWithCustomError(controlAcceso, "ObraInexistente")
        .withArgs(99n);
    });
  });

  describe("Vínculo con la capa de supervisión", function () {
    it("El administrador vincula la notarización y se emite el evento con autor y fecha", async function () {
      const { controlAcceso, notarizacion, administrador } =
        await networkHelpers.loadFixture(desplegarFixture);
      const direccion = await notarizacion.getAddress();
      const fecha = (await networkHelpers.time.latest()) + 100;
      await networkHelpers.time.setNextBlockTimestamp(fecha);

      await expect(controlAcceso.vincularNotarizacion(1n, direccion))
        .to.emit(controlAcceso, "NotarizacionVinculada")
        .withArgs(1n, direccion, administrador.address, fecha);

      expect(await controlAcceso.notarizacionDeObra(1n)).to.equal(direccion);
      expect(await controlAcceso.notarizacionDeObra(2n)).to.equal(
        ethers.ZeroAddress,
      );
    });

    it("El vínculo no puede cambiarse", async function () {
      const { controlAcceso, notarizacion } =
        await networkHelpers.loadFixture(desplegarFixture);
      const direccion = await notarizacion.getAddress();
      await controlAcceso.vincularNotarizacion(1n, direccion);
      const otra = await ethers.deployContract("NotarizacionObra", [
        await controlAcceso.getAddress(),
        1n,
      ]);

      await expect(
        controlAcceso.vincularNotarizacion(1n, await otra.getAddress()),
      )
        .to.be.revertedWithCustomError(controlAcceso, "NotarizacionYaVinculada")
        .withArgs(1n);
      expect(await controlAcceso.notarizacionDeObra(1n)).to.equal(direccion);
    });

    it("Solo el administrador puede vincular", async function () {
      const { controlAcceso, notarizacion, residente } =
        await networkHelpers.loadFixture(desplegarFixture);

      await expect(
        controlAcceso
          .connect(residente)
          .vincularNotarizacion(1n, await notarizacion.getAddress()),
      )
        .to.be.revertedWithCustomError(controlAcceso, "NoEsAdministrador")
        .withArgs(residente.address);
    });

    it("Rechaza una obra inexistente, una cuenta sin código y un contrato de otra obra", async function () {
      const { controlAcceso, notarizacion, ajeno } =
        await networkHelpers.loadFixture(desplegarFixture);
      const direccion = await notarizacion.getAddress();

      await expect(controlAcceso.vincularNotarizacion(99n, direccion))
        .to.be.revertedWithCustomError(controlAcceso, "ObraInexistente")
        .withArgs(99n);
      await expect(controlAcceso.vincularNotarizacion(1n, ajeno.address))
        .to.be.revertedWithCustomError(controlAcceso, "ContratoPorObraInvalido")
        .withArgs(ajeno.address);
      await expect(controlAcceso.vincularNotarizacion(2n, direccion))
        .to.be.revertedWithCustomError(controlAcceso, "ContratoPorObraInvalido")
        .withArgs(direccion);
    });

    it("Rechaza un contrato de otra capa de supervisión", async function () {
      const { controlAcceso, residente, representante, supervisor } =
        await networkHelpers.loadFixture(desplegarFixture);
      const otroControl = await ethers.deployContract("ControlAcceso");
      await otroControl.registrarObra(
        CODIGO_OBRA,
        representante.address,
        residente.address,
        supervisor.address,
      );
      const ajena = await ethers.deployContract("NotarizacionObra", [
        await otroControl.getAddress(),
        1n,
      ]);
      const direccion = await ajena.getAddress();

      await expect(controlAcceso.vincularNotarizacion(1n, direccion))
        .to.be.revertedWithCustomError(controlAcceso, "ContratoPorObraInvalido")
        .withArgs(direccion);
    });
  });

  describe("RF02: registro del contrato", function () {
    it("El residente registra hash, monto y plazo, y el contrato queda pendiente", async function () {
      const { notarizacion, residente } =
        await networkHelpers.loadFixture(desplegarFixture);
      const fecha = (await networkHelpers.time.latest()) + 100;
      await networkHelpers.time.setNextBlockTimestamp(fecha);

      await expect(
        notarizacion
          .connect(residente)
          .registrarContrato(HASH_DOCUMENTO, MONTO_ORIGINAL, PLAZO_ORIGINAL),
      )
        .to.emit(notarizacion, "ContratoRegistrado")
        .withArgs(
          1n,
          HASH_DOCUMENTO,
          MONTO_ORIGINAL,
          PLAZO_ORIGINAL,
          residente.address,
          fecha,
        );

      const contrato = await notarizacion.obtenerContrato();
      expect(contrato.hashDocumento).to.equal(HASH_DOCUMENTO);
      expect(contrato.montoOriginal).to.equal(MONTO_ORIGINAL);
      expect(contrato.plazoOriginal).to.equal(PLAZO_ORIGINAL);
      expect(contrato.registradoPor).to.equal(residente.address);
      expect(contrato.fechaRegistro).to.equal(fecha);
      expect(contrato.fechaVigencia).to.equal(0n);
      expect(await notarizacion.estado()).to.equal(ESTADO.Pendiente);
      expect(await notarizacion.totalFirmas()).to.equal(0n);
    });

    it("Ninguna otra cuenta puede registrar el contrato", async function () {
      const {
        notarizacion,
        administrador,
        representante,
        supervisor,
        organoControl,
        ajeno,
        actorOtraObra,
      } = await networkHelpers.loadFixture(desplegarFixture);

      for (const cuenta of [
        administrador,
        representante,
        supervisor,
        organoControl,
        ajeno,
        actorOtraObra,
      ]) {
        await expect(
          notarizacion
            .connect(cuenta)
            .registrarContrato(HASH_DOCUMENTO, MONTO_ORIGINAL, PLAZO_ORIGINAL),
        )
          .to.be.revertedWithCustomError(notarizacion, "NoEsResidente")
          .withArgs(cuenta.address);
      }

      expect(await notarizacion.estado()).to.equal(ESTADO.SinRegistrar);
    });

    it("Rechaza un hash vacío, un monto cero y un plazo cero", async function () {
      const { notarizacion, residente } =
        await networkHelpers.loadFixture(desplegarFixture);
      const comoResidente = notarizacion.connect(residente);

      await expect(
        comoResidente.registrarContrato(
          ethers.ZeroHash,
          MONTO_ORIGINAL,
          PLAZO_ORIGINAL,
        ),
      ).to.be.revertedWithCustomError(notarizacion, "HashInvalido");
      await expect(
        comoResidente.registrarContrato(HASH_DOCUMENTO, 0n, PLAZO_ORIGINAL),
      ).to.be.revertedWithCustomError(notarizacion, "MontoInvalido");
      await expect(
        comoResidente.registrarContrato(HASH_DOCUMENTO, MONTO_ORIGINAL, 0n),
      ).to.be.revertedWithCustomError(notarizacion, "PlazoInvalido");
    });
  });

  describe("RF03 y SLA-01: firmas del contrato", function () {
    it("Con una o dos firmas el contrato sigue pendiente", async function () {
      const { notarizacion, residente, supervisor } =
        await networkHelpers.loadFixture(contratoRegistradoFixture);

      await notarizacion.connect(residente).firmarContrato(HASH_DOCUMENTO);
      expect(await notarizacion.estado()).to.equal(ESTADO.Pendiente);
      expect(await notarizacion.totalFirmas()).to.equal(1n);

      await notarizacion.connect(supervisor).firmarContrato(HASH_DOCUMENTO);
      expect(await notarizacion.estado()).to.equal(ESTADO.Pendiente);
      expect(await notarizacion.totalFirmas()).to.equal(2n);
      expect(await notarizacion.verificarDocumento(HASH_DOCUMENTO)).to.equal(
        false,
      );
    });

    it("Queda vigente con las tres firmas, en cualquier orden, y emite los eventos", async function () {
      const { notarizacion, representante, residente, supervisor } =
        await networkHelpers.loadFixture(contratoRegistradoFixture);

      await notarizacion.connect(representante).firmarContrato(HASH_DOCUMENTO);
      await notarizacion.connect(supervisor).firmarContrato(HASH_DOCUMENTO);
      const fecha = (await networkHelpers.time.latest()) + 100;
      await networkHelpers.time.setNextBlockTimestamp(fecha);

      await expect(notarizacion.connect(residente).firmarContrato(HASH_DOCUMENTO))
        .to.emit(notarizacion, "ContratoFirmado")
        .withArgs(1n, HASH_DOCUMENTO, ROL.Residente, residente.address, fecha)
        .and.to.emit(notarizacion, "ContratoVigente")
        .withArgs(1n, HASH_DOCUMENTO, residente.address, fecha);

      expect(await notarizacion.estado()).to.equal(ESTADO.Vigente);
      expect(await notarizacion.totalFirmas()).to.equal(3n);
      expect((await notarizacion.obtenerContrato()).fechaVigencia).to.equal(
        fecha,
      );
      expect(await notarizacion.fechaFirma(residente.address)).to.equal(fecha);
      for (const firmante of [representante, residente, supervisor]) {
        expect(await notarizacion.haFirmado(firmante.address)).to.equal(true);
      }
    });

    it("Registrar el contrato no cuenta como firma del residente", async function () {
      const { notarizacion, residente } = await networkHelpers.loadFixture(
        contratoRegistradoFixture,
      );

      expect(await notarizacion.haFirmado(residente.address)).to.equal(false);
    });

    it("Una cuenta no puede firmar dos veces", async function () {
      const { notarizacion, residente } = await networkHelpers.loadFixture(
        contratoRegistradoFixture,
      );
      await notarizacion.connect(residente).firmarContrato(HASH_DOCUMENTO);

      await expect(
        notarizacion.connect(residente).firmarContrato(HASH_DOCUMENTO),
      )
        .to.be.revertedWithCustomError(notarizacion, "FirmaYaRegistrada")
        .withArgs(residente.address);
      expect(await notarizacion.totalFirmas()).to.equal(1n);
    });

    it("Rechaza la firma de un documento distinto al registrado", async function () {
      const { notarizacion, supervisor } = await networkHelpers.loadFixture(
        contratoRegistradoFixture,
      );
      const hashAlterado = ethers.sha256(
        ethers.toUtf8Bytes(`${DOCUMENTO} alterado`),
      );

      await expect(notarizacion.connect(supervisor).firmarContrato(hashAlterado))
        .to.be.revertedWithCustomError(notarizacion, "HashNoCoincide")
        .withArgs(hashAlterado);
      expect(await notarizacion.haFirmado(supervisor.address)).to.equal(false);
    });

    it("No se puede firmar un contrato sin registrar", async function () {
      const { notarizacion, supervisor } =
        await networkHelpers.loadFixture(desplegarFixture);

      await expect(
        notarizacion.connect(supervisor).firmarContrato(HASH_DOCUMENTO),
      ).to.be.revertedWithCustomError(notarizacion, "ContratoNoRegistrado");
    });

    it("Rechaza firmas de cuentas sin rol en la obra, incluidas las de otra obra", async function () {
      const { notarizacion, administrador, organoControl, ajeno, actorOtraObra } =
        await networkHelpers.loadFixture(contratoRegistradoFixture);

      for (const cuenta of [administrador, organoControl, ajeno, actorOtraObra]) {
        await expect(
          notarizacion.connect(cuenta).firmarContrato(HASH_DOCUMENTO),
        )
          .to.be.revertedWithCustomError(notarizacion, "NoEsFirmante")
          .withArgs(cuenta.address);
      }

      expect(await notarizacion.totalFirmas()).to.equal(0n);
    });
  });

  describe("RF10: verificación de documentos", function () {
    it("El documento original coincide con su versión notarizada", async function () {
      const { notarizacion, organoControl } = await networkHelpers.loadFixture(
        contratoVigenteFixture,
      );

      expect(
        await notarizacion
          .connect(organoControl)
          .verificarDocumento(ethers.sha256(ethers.toUtf8Bytes(DOCUMENTO))),
      ).to.equal(true);
    });

    it("Un documento alterado en un solo carácter no coincide", async function () {
      const { notarizacion } = await networkHelpers.loadFixture(
        contratoVigenteFixture,
      );
      const hashAlterado = ethers.sha256(
        ethers.toUtf8Bytes(DOCUMENTO.replace("obra", "obrA")),
      );

      expect(await notarizacion.verificarDocumento(hashAlterado)).to.equal(
        false,
      );
    });

    it("Un contrato pendiente aún no valida ningún documento", async function () {
      const { notarizacion } = await networkHelpers.loadFixture(
        contratoRegistradoFixture,
      );

      expect(await notarizacion.verificarDocumento(HASH_DOCUMENTO)).to.equal(
        false,
      );
    });
  });

  describe("Anulación de un registro pendiente", function () {
    it("El residente anula un registro sin firmas, se emite el evento y puede registrar otro", async function () {
      const { notarizacion, residente } = await networkHelpers.loadFixture(
        contratoRegistradoFixture,
      );
      const fecha = (await networkHelpers.time.latest()) + 100;
      await networkHelpers.time.setNextBlockTimestamp(fecha);

      await expect(notarizacion.connect(residente).anularRegistroPendiente())
        .to.emit(notarizacion, "ContratoAnulado")
        .withArgs(1n, HASH_DOCUMENTO, residente.address, fecha);
      expect(await notarizacion.estado()).to.equal(ESTADO.SinRegistrar);
      await expect(
        notarizacion.obtenerContrato(),
      ).to.be.revertedWithCustomError(notarizacion, "ContratoNoRegistrado");

      const hashCorregido = ethers.sha256(
        ethers.toUtf8Bytes(`${DOCUMENTO} corregido`),
      );
      await notarizacion
        .connect(residente)
        .registrarContrato(hashCorregido, MONTO_ORIGINAL, PLAZO_ORIGINAL);
      expect((await notarizacion.obtenerContrato()).hashDocumento).to.equal(
        hashCorregido,
      );
    });

    it("No se puede anular un registro que ya tiene una firma o está vigente", async function () {
      const { notarizacion, residente, supervisor } =
        await networkHelpers.loadFixture(contratoRegistradoFixture);
      await notarizacion.connect(supervisor).firmarContrato(HASH_DOCUMENTO);

      await expect(notarizacion.connect(residente).anularRegistroPendiente())
        .to.be.revertedWithCustomError(notarizacion, "ContratoConFirmas")
        .withArgs(1n);

      const vigente = await networkHelpers.loadFixture(contratoVigenteFixture);
      await expect(
        vigente.notarizacion.connect(vigente.residente).anularRegistroPendiente(),
      )
        .to.be.revertedWithCustomError(vigente.notarizacion, "ContratoConFirmas")
        .withArgs(3n);
      expect(await vigente.notarizacion.estado()).to.equal(ESTADO.Vigente);
    });

    it("Solo el residente anula, y solo si hay un registro", async function () {
      const { notarizacion, supervisor, representante, residente } =
        await networkHelpers.loadFixture(contratoRegistradoFixture);

      for (const cuenta of [supervisor, representante]) {
        await expect(notarizacion.connect(cuenta).anularRegistroPendiente())
          .to.be.revertedWithCustomError(notarizacion, "NoEsResidente")
          .withArgs(cuenta.address);
      }

      const sinRegistro = await networkHelpers.loadFixture(desplegarFixture);
      await expect(
        sinRegistro.notarizacion.connect(residente).anularRegistroPendiente(),
      ).to.be.revertedWithCustomError(
        sinRegistro.notarizacion,
        "ContratoNoRegistrado",
      );
    });
  });

  describe("RNF03: inmutabilidad", function () {
    it("La interfaz no expone funciones para editar o borrar registros", async function () {
      const { notarizacion } =
        await networkHelpers.loadFixture(desplegarFixture);
      const funcionesQueEscriben = notarizacion.interface.fragments
        .filter(
          (fragmento) =>
            fragmento.type === "function" &&
            !(fragmento as unknown as { constant: boolean }).constant,
        )
        .map((fragmento) => (fragmento as unknown as { name: string }).name)
        .sort();

      expect(funcionesQueEscriben).to.deep.equal([
        "anularRegistroPendiente",
        "firmarContrato",
        "registrarContrato",
      ]);
    });

    it("Un contrato registrado no se puede registrar de nuevo, ni pendiente ni vigente", async function () {
      const { notarizacion, residente } = await networkHelpers.loadFixture(
        contratoRegistradoFixture,
      );
      const otroHash = ethers.sha256(ethers.toUtf8Bytes("Otro contrato"));
      const intentar = () =>
        notarizacion
          .connect(residente)
          .registrarContrato(otroHash, MONTO_ORIGINAL * 2n, PLAZO_ORIGINAL * 2n);

      await expect(intentar()).to.be.revertedWithCustomError(
        notarizacion,
        "ContratoYaRegistrado",
      );

      const vigente = await networkHelpers.loadFixture(contratoVigenteFixture);
      await expect(
        vigente.notarizacion
          .connect(vigente.residente)
          .registrarContrato(otroHash, MONTO_ORIGINAL * 2n, PLAZO_ORIGINAL * 2n),
      ).to.be.revertedWithCustomError(
        vigente.notarizacion,
        "ContratoYaRegistrado",
      );
      const contrato = await vigente.notarizacion.obtenerContrato();
      expect(contrato.hashDocumento).to.equal(HASH_DOCUMENTO);
      expect(contrato.montoOriginal).to.equal(MONTO_ORIGINAL);
      expect(contrato.plazoOriginal).to.equal(PLAZO_ORIGINAL);
    });

    it("Un contrato vigente no admite más firmas", async function () {
      const { notarizacion, representante } = await networkHelpers.loadFixture(
        contratoVigenteFixture,
      );

      await expect(
        notarizacion.connect(representante).firmarContrato(HASH_DOCUMENTO),
      )
        .to.be.revertedWithCustomError(notarizacion, "FirmaYaRegistrada")
        .withArgs(representante.address);
      expect(await notarizacion.totalFirmas()).to.equal(3n);
    });
  });

  describe("Separación entre obras", function () {
    it("El contrato de una obra no afecta al de otra", async function () {
      const { controlAcceso, notarizacion, actorOtraObra } =
        await networkHelpers.loadFixture(contratoVigenteFixture);
      const otraObra = await ethers.deployContract("NotarizacionObra", [
        await controlAcceso.getAddress(),
        2n,
      ]);

      expect(await otraObra.estado()).to.equal(ESTADO.SinRegistrar);
      await otraObra
        .connect(actorOtraObra)
        .registrarContrato(HASH_DOCUMENTO, MONTO_ORIGINAL, PLAZO_ORIGINAL);
      expect(await otraObra.estado()).to.equal(ESTADO.Pendiente);
      expect(await notarizacion.estado()).to.equal(ESTADO.Vigente);
    });
  });
});
