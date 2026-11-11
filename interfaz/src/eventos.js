// Descripción en lenguaje claro de cada evento de los contratos. La usan la historia de una obra
// y la página de la red en vivo.
import { aSoles } from "./cadena.js";
import { INCONSISTENCIA, PERFILES, TIPO_AUTORIZACION, TIPO_MODIFICACION } from "./textos.js";

/** @returns {{ texto: string, alerta?: boolean, exito?: boolean }} */
export function describirEvento(nombre, a) {
  const n = a.idModificacion !== undefined ? `N.° ${a.idModificacion}` : "";
  switch (nombre) {
    case "ObraRegistrada":
      return { texto: `Se registró la obra ${a.codigo} con sus responsables` };
    case "OrganoControlRegistrado":
      return { texto: "Se registró a una persona del órgano de control" };
    case "NotarizacionVinculada":
      return { texto: "Se habilitó el registro del contrato de la obra" };
    case "VerificacionVinculada":
      return { texto: "Se habilitó el registro de las modificaciones de la obra" };
    case "ContratoRegistrado":
      return { texto: `Se registró el contrato por ${aSoles(a.montoOriginal)} y ${a.plazoOriginal} días` };
    case "ContratoAnulado":
      return { texto: "Se anuló un registro de contrato que aún no tenía firmas" };
    case "ContratoFirmado":
      return {
        texto: `Firmó el contrato el ${PERFILES[["", "Representante", "Residente", "Supervisor"][Number(a.rol)]].nombre.toLowerCase()}`,
      };
    case "ContratoVigente":
      return { texto: "El contrato quedó vigente con las tres firmas", exito: true };
    case "ModificacionPresentada":
      return { texto: `Se presentó la modificación ${n}: ${TIPO_MODIFICACION[Number(a.tipo)].nombre.toLowerCase()}` };
    case "AutorizacionRegistrada":
      return {
        texto: `Se registró la autorización de ${TIPO_AUTORIZACION[Number(a.tipo)].nombre.toLowerCase()} para la modificación ${n}`,
      };
    case "ModificacionValida":
      return { texto: `La modificación ${n} fue aprobada`, exito: true };
    case "InconsistenciaRegistrada":
      return {
        texto: `La modificación ${n} quedó observada: ${INCONSISTENCIA[Number(a.motivo)].titulo.toLowerCase()}`,
        alerta: true,
      };
    default:
      return { texto: nombre };
  }
}
