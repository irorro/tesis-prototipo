// Lectura de la red local: cada bloque, sus transacciones y sus eventos, traducidos con las ABI de
// los contratos. Los nombres de las personas vienen del repositorio documental, no de la cadena.
import { Interface, JsonRpcProvider, Network } from "ethers";
import { useEffect, useState } from "react";
import contratos from "./generado/contratos.json";
import despliegue from "./generado/despliegue.json";

export { despliegue };

export const proveedor = new JsonRpcProvider(
  new URL("/rpc", window.location.href).href,
  Network.from(despliegue.chainId),
  { staticNetwork: true },
);

const interfaces = Object.fromEntries(
  Object.entries(contratos).map(([nombre, { abi }]) => [nombre, new Interface(abi)]),
);

export const ACTORES = [
  { clave: "Administrador", nombre: "Administrador" },
  { clave: "Representante", nombre: "Representante" },
  { clave: "Residente", nombre: "Residente" },
  { clave: "Supervisor", nombre: "Supervisor" },
  { clave: "OrganoControl", nombre: "Órgano de control" },
  { clave: "Otra", nombre: "Otras cuentas" },
];

export const CONTRATOS = [
  { clave: "ControlAcceso", nombre: "Control de acceso", capa: "Capa de supervisión" },
  { clave: "NotarizacionObra", nombre: "Notarización", capa: "Capa por obra" },
  { clave: "VerificacionObra", nombre: "Verificación SLA", capa: "Capa por obra" },
];

export const RESULTADOS = [
  { clave: "despliegue", nombre: "Despliegue y vínculo", color: "#8d8d8d" },
  { clave: "registro", nombre: "Registro", color: "#78a9ff" },
  { clave: "firma", nombre: "Firma", color: "#3ddbd9" },
  { clave: "aprobacion", nombre: "Aprobación", color: "#42be65" },
  { clave: "observacion", nombre: "Observación", color: "#fa4d56" },
  { clave: "anulacion", nombre: "Anulación", color: "#f1c21b" },
];

export const COLOR_RESULTADO = Object.fromEntries(RESULTADOS.map((r) => [r.clave, r.color]));

const CATEGORIA_EVENTO = {
  ObraRegistrada: "registro",
  OrganoControlRegistrado: "registro",
  NotarizacionVinculada: "despliegue",
  VerificacionVinculada: "despliegue",
  ContratoRegistrado: "registro",
  ModificacionPresentada: "registro",
  AutorizacionRegistrada: "registro",
  ContratoFirmado: "firma",
  ContratoVigente: "aprobacion",
  ModificacionValida: "aprobacion",
  InconsistenciaRegistrada: "observacion",
  ContratoAnulado: "anulacion",
};

/** Si una transacción emite varios eventos, su resultado es el más significativo. */
const PRIORIDAD = ["observacion", "aprobacion", "firma", "anulacion", "registro", "despliegue"];

const TIPO_MODIFICACION = ["adicional", "deductivo", "ampliación de plazo", "liquidación"];
const MOTIVO = [
  "",
  "falta la autorización de la gestión administrativa",
  "falta la autorización del titular",
  "falta la autorización previa de la Contraloría",
  "supera el límite legal del 50 %",
  "la reducción supera a su adicional",
  "plazo no sustentado",
  "el monto no coincide con lo pactado",
];

export function describirEvento(nombre, a) {
  switch (nombre) {
    case "ObraRegistrada":
      return `Obra ${a.codigo} registrada`;
    case "OrganoControlRegistrado":
      return "Cuenta del órgano de control registrada";
    case "NotarizacionVinculada":
      return `Notarización vinculada a la obra ${a.idObra}`;
    case "VerificacionVinculada":
      return `Verificación vinculada a la obra ${a.idObra}`;
    case "ContratoRegistrado":
      return `Contrato registrado por ${soles(a.montoOriginal)} y ${a.plazoOriginal} días`;
    case "ContratoFirmado":
      return `Firma del ${["", "representante", "residente", "supervisor"][Number(a.rol)]}`;
    case "ContratoVigente":
      return "Contrato vigente con las tres firmas";
    case "ContratoAnulado":
      return "Registro pendiente anulado";
    case "ModificacionPresentada":
      return `Modificación N.° ${a.idModificacion} presentada: ${TIPO_MODIFICACION[Number(a.tipo)]}`;
    case "AutorizacionRegistrada":
      return `Autorización para la modificación N.° ${a.idModificacion}`;
    case "ModificacionValida":
      return `Modificación N.° ${a.idModificacion} aprobada`;
    case "InconsistenciaRegistrada":
      return `Modificación N.° ${a.idModificacion} observada: ${MOTIVO[Number(a.motivo)]}`;
    default:
      return nombre;
  }
}

export function soles(centimos) {
  const valor = BigInt(centimos);
  return `S/ ${(valor / 100n).toLocaleString("es-PE")}.${String(valor % 100n).padStart(2, "0")}`;
}

export function abreviar(texto, inicio = 8, fin = 6) {
  return texto ? `${texto.slice(0, inicio)}…${texto.slice(-fin)}` : "—";
}

const FUNCIONES = {
  registrarObra: "Registrar obra",
  registrarOrganoControl: "Registrar órgano de control",
  vincularNotarizacion: "Vincular notarización",
  vincularVerificacion: "Vincular verificación",
  registrarContrato: "Registrar contrato",
  firmarContrato: "Firmar contrato",
  anularRegistroPendiente: "Anular registro pendiente",
  presentarAdicional: "Presentar adicional",
  presentarDeductivo: "Presentar deductivo",
  presentarAmpliacion: "Presentar ampliación",
  presentarLiquidacion: "Presentar liquidación",
  registrarAutorizacion: "Registrar autorización",
  validarModificacion: "Validar modificación",
};

/** Nombre en español de una función del contrato. */
function nombreLegible(funcion) {
  return FUNCIONES[funcion] ?? funcion;
}

/** Directorio de contratos y personas conocidas, leído del repositorio documental. */
async function cargarDirectorio() {
  const [obras, actores] = await Promise.all([
    fetch("/api/obras").then((r) => r.json()),
    fetch("/api/actores").then((r) => r.json()),
  ]);
  const contratosConocidos = {
    [despliegue.controlAcceso.toLowerCase()]: { tipo: "ControlAcceso", obra: null },
  };
  for (const obra of obras) {
    contratosConocidos[obra.notarizacion] = { tipo: "NotarizacionObra", obra: obra.codigo };
    contratosConocidos[obra.verificacion] = { tipo: "VerificacionObra", obra: obra.codigo };
  }
  const personas = {
    [despliegue.administrador.toLowerCase()]: { rol: "Administrador", nombre: "Administración del sistema" },
  };
  for (const actor of actores) {
    personas[actor.cuenta] = { rol: actor.rol, nombre: actor.nombre };
  }
  return { contratos: contratosConocidos, personas, obras: obras.length };
}

function decodificarTransaccion(tx, recibo, directorio) {
  const desde = tx.from.toLowerCase();
  const persona = directorio.personas[desde];
  const destino = (tx.to ?? recibo.contractAddress ?? "").toLowerCase();
  const info = directorio.contratos[destino];
  const tipo = info?.tipo ?? null;

  let funcion = "Operación desconocida";
  if (!tx.to) {
    const nombre = CONTRATOS.find((c) => c.clave === tipo)?.nombre ?? "Contrato";
    funcion = `Desplegar ${nombre.charAt(0).toLowerCase()}${nombre.slice(1)}`;
  } else if (tipo) {
    const llamada = interfaces[tipo].parseTransaction({ data: tx.data });
    if (llamada) {
      funcion = nombreLegible(llamada.name);
    }
  }

  const eventos = recibo.logs
    .map((log) => {
      const origen = directorio.contratos[log.address.toLowerCase()];
      if (!origen) {
        return null;
      }
      try {
        const evento = interfaces[origen.tipo].parseLog(log);
        return evento && { nombre: evento.name, texto: describirEvento(evento.name, evento.args) };
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  const categorias = eventos.map((evento) => CATEGORIA_EVENTO[evento.nombre]).filter(Boolean);
  const resultado = !tx.to
    ? "despliegue"
    : (PRIORIDAD.find((categoria) => categorias.includes(categoria)) ?? "registro");

  return {
    hash: tx.hash,
    desde,
    actor: persona?.rol ?? "Otra",
    persona: persona?.nombre ?? abreviar(desde),
    contrato: tipo,
    obra: info?.obra ?? null,
    funcion,
    eventos,
    resultado,
    gas: recibo.gasUsed,
    exito: recibo.status === 1,
  };
}

async function cargarBloque(numero, directorio) {
  const bloque = await proveedor.getBlock(numero, true);
  const transacciones = [];
  for (const tx of bloque.prefetchedTransactions) {
    const recibo = await proveedor.getTransactionReceipt(tx.hash);
    transacciones.push(decodificarTransaccion(tx, recibo, directorio));
  }
  return {
    numero: bloque.number,
    hash: bloque.hash,
    padre: bloque.parentHash,
    fecha: bloque.timestamp,
    gas: bloque.gasUsed,
    transacciones,
  };
}

/**
 * Sigue la cadena desde el bloque 0 y agrega cada bloque nuevo. Si el nodo se reinicia (la red
 * vuelve a empezar), descarta lo leído y empieza de nuevo.
 */
export function useCadena() {
  const [estado, setEstado] = useState({ bloques: [], conectado: false, sincronizado: false, obras: 0 });

  useEffect(() => {
    let activo = true;
    let leidos = [];
    let directorio = null;
    let temporizador;

    async function ciclo() {
      try {
        const ultimo = await proveedor.getBlockNumber();
        const genesis = leidos[0] && (await proveedor.getBlock(0));
        if (ultimo < leidos.length - 1 || (genesis && genesis.hash !== leidos[0].hash)) {
          leidos = [];
          directorio = null;
        }
        let nuevos = false;
        while (activo && leidos.length <= ultimo) {
          if (!directorio || nuevos) {
            directorio = await cargarDirectorio();
          }
          let bloque = await cargarBloque(leidos.length, directorio);
          if (bloque.transacciones.some((tx) => !tx.contrato)) {
            directorio = await cargarDirectorio();
            bloque = await cargarBloque(leidos.length, directorio);
          }
          leidos = [...leidos, bloque];
          nuevos = true;
        }
        if (activo) {
          setEstado((anterior) => ({
            bloques: nuevos || anterior.bloques.length !== leidos.length ? leidos : anterior.bloques,
            conectado: true,
            sincronizado: true,
            obras: directorio?.obras ?? anterior.obras,
          }));
        }
      } catch {
        if (activo) {
          setEstado((anterior) => ({ ...anterior, conectado: false }));
        }
      }
      if (activo) {
        temporizador = setTimeout(ciclo, 1000);
      }
    }

    ciclo();
    return () => {
      activo = false;
      clearTimeout(temporizador);
    };
  }, []);

  return estado;
}

/** Comprueba que cada bloque guarde la huella del anterior: así se ve que la cadena no fue alterada. */
export function verificarEnlaces(bloques) {
  let verificados = 0;
  for (let i = 1; i < bloques.length; i++) {
    if (bloques[i].padre === bloques[i - 1].hash) {
      verificados++;
    }
  }
  return { verificados, total: Math.max(bloques.length - 1, 0) };
}
