import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

const CODIGO_OBRA = "OBRA-PRUEBA-001";
const ROL = { Ninguno: 0n, Representante: 1n, Residente: 2n, Supervisor: 3n };

async function desplegarFixture() {
  const [
    administrador,
    representante,
    residente,
    supervisor,
    organoControl,
    ajeno,
  ] = await ethers.getSigners();
  const controlAcceso = await ethers.deployContract("ControlAcceso");

  return {
    controlAcceso,
    administrador,
    representante,
    residente,
    supervisor,
    organoControl,
    ajeno,
  };
}

async function obraRegistradaFixture() {
  const cuentas = await desplegarFixture();
  await cuentas.controlAcceso.registrarObra(
    CODIGO_OBRA,
    cuentas.representante.address,
    cuentas.residente.address,
    cuentas.supervisor.address,
  );

  return cuentas;
}

describe("ControlAcceso", function () {
  describe("Despliegue", function () {
    it("La cuenta que despliega queda como administradora", async function () {
      const { controlAcceso, administrador } =
        await networkHelpers.loadFixture(desplegarFixture);

      expect(await controlAcceso.administrador()).to.equal(
        administrador.address,
      );
      expect(await controlAcceso.totalObras()).to.equal(0n);
    });
  });

  describe("RF01: registro de obras", function () {
    it("Registra la obra con sus actores y emite el evento con autor y fecha", async function () {
      const {
        controlAcceso,
        administrador,
        representante,
        residente,
        supervisor,
      } = await networkHelpers.loadFixture(desplegarFixture);
      const fecha = (await networkHelpers.time.latest()) + 100;
      await networkHelpers.time.setNextBlockTimestamp(fecha);

      await expect(
        controlAcceso.registrarObra(
          CODIGO_OBRA,
          representante.address,
          residente.address,
          supervisor.address,
        ),
      )
        .to.emit(controlAcceso, "ObraRegistrada")
        .withArgs(
          1n,
          CODIGO_OBRA,
          representante.address,
          residente.address,
          supervisor.address,
          administrador.address,
          fecha,
        );

      const obra = await controlAcceso.obtenerObra(1n);
      expect(obra.codigo).to.equal(CODIGO_OBRA);
      expect(obra.representante).to.equal(representante.address);
      expect(obra.residente).to.equal(residente.address);
      expect(obra.supervisor).to.equal(supervisor.address);
      expect(obra.fechaRegistro).to.equal(fecha);
      expect(await controlAcceso.totalObras()).to.equal(1n);
    });

    it("Asigna identificadores consecutivos y permite una misma cuenta en varias obras", async function () {
      const { controlAcceso, representante, residente, supervisor } =
        await networkHelpers.loadFixture(obraRegistradaFixture);

      await controlAcceso.registrarObra(
        "OBRA-PRUEBA-002",
        supervisor.address,
        residente.address,
        representante.address,
      );

      expect(await controlAcceso.totalObras()).to.equal(2n);
      expect(await controlAcceso.rolEnObra(1n, supervisor.address)).to.equal(
        ROL.Supervisor,
      );
      expect(await controlAcceso.rolEnObra(2n, supervisor.address)).to.equal(
        ROL.Representante,
      );
    });

    it("Rechaza un código de obra vacío", async function () {
      const { controlAcceso, representante, residente, supervisor } =
        await networkHelpers.loadFixture(desplegarFixture);

      await expect(
        controlAcceso.registrarObra(
          "",
          representante.address,
          residente.address,
          supervisor.address,
        ),
      ).to.be.revertedWithCustomError(controlAcceso, "CodigoObraVacio");
    });

    it("Rechaza un código de obra ya registrado", async function () {
      const { controlAcceso, representante, residente, supervisor } =
        await networkHelpers.loadFixture(obraRegistradaFixture);

      await expect(
        controlAcceso.registrarObra(
          CODIGO_OBRA,
          representante.address,
          residente.address,
          supervisor.address,
        ),
      )
        .to.be.revertedWithCustomError(controlAcceso, "ObraYaRegistrada")
        .withArgs(CODIGO_OBRA);
    });

    it("Rechaza la dirección cero en cualquier actor", async function () {
      const { controlAcceso, representante, residente, supervisor } =
        await networkHelpers.loadFixture(desplegarFixture);
      const combinaciones = [
        [ethers.ZeroAddress, residente.address, supervisor.address],
        [representante.address, ethers.ZeroAddress, supervisor.address],
        [representante.address, residente.address, ethers.ZeroAddress],
      ];

      for (const [cuentaA, cuentaB, cuentaC] of combinaciones) {
        await expect(
          controlAcceso.registrarObra(CODIGO_OBRA, cuentaA, cuentaB, cuentaC),
        )
          .to.be.revertedWithCustomError(controlAcceso, "CuentaInvalida")
          .withArgs(ethers.ZeroAddress);
      }
    });

    it("Rechaza al administrador como actor de una obra", async function () {
      const { controlAcceso, administrador, residente, supervisor } =
        await networkHelpers.loadFixture(desplegarFixture);

      await expect(
        controlAcceso.registrarObra(
          CODIGO_OBRA,
          administrador.address,
          residente.address,
          supervisor.address,
        ),
      )
        .to.be.revertedWithCustomError(controlAcceso, "CuentaInvalida")
        .withArgs(administrador.address);
    });

    it("Rechaza una misma cuenta en dos roles de la obra", async function () {
      const { controlAcceso, representante, residente, supervisor } =
        await networkHelpers.loadFixture(desplegarFixture);
      const combinaciones = [
        [representante.address, representante.address, supervisor.address],
        [representante.address, residente.address, representante.address],
        [representante.address, residente.address, residente.address],
      ];

      for (const [cuentaA, cuentaB, cuentaC] of combinaciones) {
        await expect(
          controlAcceso.registrarObra(CODIGO_OBRA, cuentaA, cuentaB, cuentaC),
        ).to.be.revertedWithCustomError(controlAcceso, "CuentasRepetidas");
      }
    });
  });

  describe("Roles por obra", function () {
    it("Cada actor tiene solo su rol en la obra", async function () {
      const { controlAcceso, representante, residente, supervisor } =
        await networkHelpers.loadFixture(obraRegistradaFixture);

      expect(
        await controlAcceso.tieneRol(
          1n,
          representante.address,
          ROL.Representante,
        ),
      ).to.equal(true);
      expect(
        await controlAcceso.tieneRol(1n, residente.address, ROL.Residente),
      ).to.equal(true);
      expect(
        await controlAcceso.tieneRol(1n, supervisor.address, ROL.Supervisor),
      ).to.equal(true);
      expect(
        await controlAcceso.tieneRol(1n, residente.address, ROL.Supervisor),
      ).to.equal(false);
    });

    it("Una cuenta sin asignar no tiene ningún rol en la obra", async function () {
      const { controlAcceso, ajeno, administrador } =
        await networkHelpers.loadFixture(obraRegistradaFixture);

      for (const cuenta of [ajeno.address, administrador.address]) {
        expect(await controlAcceso.rolEnObra(1n, cuenta)).to.equal(ROL.Ninguno);
        expect(
          await controlAcceso.tieneRol(1n, cuenta, ROL.Residente),
        ).to.equal(false);
      }
    });

    it("Consultar Rol.Ninguno siempre devuelve false", async function () {
      const { controlAcceso, ajeno } = await networkHelpers.loadFixture(
        obraRegistradaFixture,
      );

      expect(
        await controlAcceso.tieneRol(1n, ajeno.address, ROL.Ninguno),
      ).to.equal(false);
    });

    it("El rol en una obra no da permisos en otra", async function () {
      const { controlAcceso, residente, ajeno, organoControl, supervisor } =
        await networkHelpers.loadFixture(obraRegistradaFixture);

      await controlAcceso.registrarObra(
        "OBRA-PRUEBA-002",
        ajeno.address,
        organoControl.address,
        supervisor.address,
      );

      expect(
        await controlAcceso.tieneRol(2n, residente.address, ROL.Residente),
      ).to.equal(false);
    });

    it("En una obra inexistente nadie tiene rol y su consulta se rechaza", async function () {
      const { controlAcceso, residente } = await networkHelpers.loadFixture(
        obraRegistradaFixture,
      );

      expect(
        await controlAcceso.tieneRol(99n, residente.address, ROL.Residente),
      ).to.equal(false);
      for (const idObra of [0n, 99n]) {
        await expect(controlAcceso.obtenerObra(idObra))
          .to.be.revertedWithCustomError(controlAcceso, "ObraInexistente")
          .withArgs(idObra);
      }
    });
  });

  describe("Órgano de control", function () {
    it("El administrador registra la cuenta y se emite el evento con autor y fecha", async function () {
      const { controlAcceso, administrador, organoControl } =
        await networkHelpers.loadFixture(desplegarFixture);
      const fecha = (await networkHelpers.time.latest()) + 100;
      await networkHelpers.time.setNextBlockTimestamp(fecha);

      await expect(controlAcceso.registrarOrganoControl(organoControl.address))
        .to.emit(controlAcceso, "OrganoControlRegistrado")
        .withArgs(organoControl.address, administrador.address, fecha);

      expect(
        await controlAcceso.esOrganoControl(organoControl.address),
      ).to.equal(true);
    });

    it("Rechaza una cuenta ya registrada, la dirección cero y al administrador", async function () {
      const { controlAcceso, administrador, organoControl } =
        await networkHelpers.loadFixture(desplegarFixture);
      await controlAcceso.registrarOrganoControl(organoControl.address);

      await expect(controlAcceso.registrarOrganoControl(organoControl.address))
        .to.be.revertedWithCustomError(
          controlAcceso,
          "OrganoControlYaRegistrado",
        )
        .withArgs(organoControl.address);
      await expect(controlAcceso.registrarOrganoControl(ethers.ZeroAddress))
        .to.be.revertedWithCustomError(controlAcceso, "CuentaInvalida")
        .withArgs(ethers.ZeroAddress);
      await expect(controlAcceso.registrarOrganoControl(administrador.address))
        .to.be.revertedWithCustomError(controlAcceso, "CuentaInvalida")
        .withArgs(administrador.address);
    });

    it("Una cuenta no registrada no es órgano de control", async function () {
      const { controlAcceso, ajeno } =
        await networkHelpers.loadFixture(desplegarFixture);

      expect(await controlAcceso.esOrganoControl(ajeno.address)).to.equal(
        false,
      );
    });
  });

  describe("Intentos de cuentas no autorizadas", function () {
    it("Ninguna otra cuenta puede registrar obras, ni siquiera los actores", async function () {
      const {
        controlAcceso,
        representante,
        residente,
        supervisor,
        organoControl,
        ajeno,
      } = await networkHelpers.loadFixture(obraRegistradaFixture);
      await controlAcceso.registrarOrganoControl(organoControl.address);

      for (const cuenta of [
        representante,
        residente,
        supervisor,
        organoControl,
        ajeno,
      ]) {
        await expect(
          controlAcceso
            .connect(cuenta)
            .registrarObra(
              "OBRA-NO-AUTORIZADA",
              representante.address,
              residente.address,
              supervisor.address,
            ),
        )
          .to.be.revertedWithCustomError(controlAcceso, "NoEsAdministrador")
          .withArgs(cuenta.address);
      }

      expect(await controlAcceso.totalObras()).to.equal(1n);
    });

    it("Ninguna otra cuenta puede registrar órganos de control", async function () {
      const { controlAcceso, residente, ajeno } =
        await networkHelpers.loadFixture(obraRegistradaFixture);

      await expect(
        controlAcceso.connect(residente).registrarOrganoControl(ajeno.address),
      )
        .to.be.revertedWithCustomError(controlAcceso, "NoEsAdministrador")
        .withArgs(residente.address);
      await expect(
        controlAcceso.connect(ajeno).registrarOrganoControl(ajeno.address),
      )
        .to.be.revertedWithCustomError(controlAcceso, "NoEsAdministrador")
        .withArgs(ajeno.address);

      expect(await controlAcceso.esOrganoControl(ajeno.address)).to.equal(
        false,
      );
    });
  });

  describe("RNF03: inmutabilidad", function () {
    it("La interfaz no expone funciones para editar o borrar registros", async function () {
      const { controlAcceso } =
        await networkHelpers.loadFixture(desplegarFixture);
      const funcionesQueEscriben = controlAcceso.interface.fragments
        .filter(
          (fragmento) =>
            fragmento.type === "function" &&
            !(fragmento as unknown as { constant: boolean }).constant,
        )
        .map((fragmento) => (fragmento as unknown as { name: string }).name)
        .sort();

      expect(funcionesQueEscriben).to.deep.equal([
        "registrarObra",
        "registrarOrganoControl",
        "vincularNotarizacion",
        "vincularVerificacion",
      ]);
    });

    it("Un intento fallido de registrar de nuevo no altera la obra", async function () {
      const { controlAcceso, residente, supervisor, ajeno } =
        await networkHelpers.loadFixture(obraRegistradaFixture);

      await expect(
        controlAcceso.registrarObra(
          CODIGO_OBRA,
          ajeno.address,
          residente.address,
          supervisor.address,
        ),
      ).to.be.revertedWithCustomError(controlAcceso, "ObraYaRegistrada");

      expect(await controlAcceso.rolEnObra(1n, ajeno.address)).to.equal(
        ROL.Ninguno,
      );
    });
  });
});
