// Textos de la interfaz en lenguaje claro, para usuarios que no son de sistemas.

export const PERFILES = {
  Administrador: {
    nombre: "Administrador del sistema",
    hace: "Registra las obras y asigna a las personas responsables de cada una.",
  },
  Representante: {
    nombre: "Representante de la entidad",
    hace: "Firma el contrato y registra las autorizaciones de los adicionales.",
  },
  Residente: {
    nombre: "Residente de obra",
    hace: "Registra el contrato y presenta los adicionales, las ampliaciones y la liquidación.",
  },
  Supervisor: {
    nombre: "Supervisor de obra",
    hace: "Firma el contrato y revisa y valida cada modificación.",
  },
  OrganoControl: {
    nombre: "Órgano de control",
    hace: "Consulta la historia de cualquier obra y comprueba si un documento fue alterado.",
  },
  SinRol: {
    nombre: "Persona sin permisos",
    hace: "Sirve para comprobar que el sistema no deja actuar a quien no tiene un papel asignado.",
  },
};

export const ESTADO_CONTRATO = ["Sin registrar", "Esperando firmas", "Vigente"];

export const TIPO_MODIFICACION = [
  { nombre: "Adicional de obra", ayuda: "Trabajo no previsto que aumenta el monto del contrato." },
  { nombre: "Deductivo", ayuda: "Reducción vinculada a un adicional ya aprobado." },
  { nombre: "Ampliación de plazo", ayuda: "Días adicionales para terminar la obra." },
  { nombre: "Liquidación final", ayuda: "Monto final de la obra al terminarla." },
];

export const ESTADO_MODIFICACION = ["En revisión", "Aprobada", "Observada"];

export const TIPO_AUTORIZACION = [
  { nombre: "Gestión administrativa", tramo: "hasta el 15 %" },
  { nombre: "Titular de la entidad", tramo: "más del 15 % y hasta el 30 %" },
  { nombre: "Previa de la Contraloría", tramo: "más del 30 % y hasta el 50 %" },
];

/** Motivo de cada inconsistencia, con su explicación y base legal (Ley N.° 32069). */
export const INCONSISTENCIA = [
  null,
  {
    titulo: "Falta la autorización de la gestión administrativa",
    explicacion: "Los adicionales que suman hasta el 15 % del monto original necesitan esta autorización (art. 64.2).",
  },
  {
    titulo: "Falta la autorización del titular de la entidad",
    explicacion: "Si los adicionales suman más del 15 % y hasta el 30 %, se necesita la autorización del titular (art. 64.3 a).",
  },
  {
    titulo: "Falta la autorización previa de la Contraloría",
    explicacion: "Si los adicionales suman más del 30 % y hasta el 50 %, se necesita además la autorización previa de la Contraloría (art. 64.3 b).",
  },
  {
    titulo: "Supera el límite legal del 50 %",
    explicacion: "Los adicionales no pueden sumar más del 50 % del monto original (art. 64.3 b).",
  },
  {
    titulo: "La reducción supera a su adicional",
    explicacion: "Un deductivo no puede ser mayor que el adicional al que se refiere.",
  },
  {
    titulo: "Plazo no sustentado",
    explicacion: "El nuevo plazo declarado no es el plazo original más las ampliaciones aprobadas (art. 63.3 c).",
  },
  {
    titulo: "El monto no coincide con lo pactado",
    explicacion: "La liquidación debe ser el monto original más los adicionales aprobados menos los deductivos (art. 58.4).",
  },
];

/** Error de cada contrato traducido a un mensaje que cualquier persona entienda. */
export const ERRORES = {
  NoEsAdministrador: "Solo el administrador del sistema puede hacer esta operación.",
  CodigoObraVacio: "Escriba el código de la obra.",
  ObraYaRegistrada: "Ya existe una obra registrada con ese código.",
  ObraInexistente: "La obra indicada no existe.",
  CuentaInvalida: "La cuenta elegida no puede cumplir ese papel. El administrador no puede ser responsable de una obra.",
  CuentasRepetidas: "Cada papel de la obra debe estar a cargo de una cuenta distinta.",
  OrganoControlYaRegistrado: "Esa cuenta ya pertenece al órgano de control.",
  NotarizacionYaVinculada: "Esta obra ya tiene su registro de contrato.",
  VerificacionYaVinculada: "Esta obra ya tiene su registro de modificaciones.",
  NotarizacionNoVinculada: "No se pudo completar el registro de la obra. Intente registrarla de nuevo.",
  ContratoPorObraInvalido: "No se pudo completar el registro de la obra. Intente registrarla de nuevo.",
  NotarizacionInvalida: "No se pudo completar el registro de la obra. Intente registrarla de nuevo.",
  NoEsResidente: "Solo el residente de esta obra puede hacer esta operación.",
  NoEsSupervisor: "Solo el supervisor de esta obra puede validar modificaciones.",
  NoEsRepresentante: "Solo el representante de la entidad puede registrar autorizaciones.",
  NoEsFirmante: "Su perfil no firma el contrato de esta obra.",
  HashInvalido: "Adjunte el documento antes de continuar.",
  MontoInvalido: "El monto debe ser mayor que cero.",
  PlazoInvalido: "El plazo debe ser de al menos un día.",
  DiasInvalidos: "La ampliación debe ser de al menos un día.",
  ContratoYaRegistrado: "El contrato de esta obra ya fue registrado y no puede cambiarse.",
  ContratoNoRegistrado: "Todavía no se ha registrado el contrato de esta obra.",
  HashNoCoincide: "El documento revisado no es el mismo que se registró, así que no se firmó.",
  FirmaYaRegistrada: "Usted ya firmó este documento.",
  ContratoConFirmas: "El registro ya tiene firmas y no puede anularse.",
  ContratoNoVigente: "El contrato aún no tiene las tres firmas, así que no admite modificaciones.",
  ObraYaLiquidada: "La obra ya fue liquidada y no admite más modificaciones.",
  LiquidacionEnCurso: "Hay una liquidación esperando la validación del supervisor.",
  ModificacionesPendientes: "Antes de presentar la liquidación, el supervisor debe validar las modificaciones en revisión.",
  AdicionalNoValido: "El deductivo debe referirse a un adicional aprobado.",
  ModificacionInexistente: "Esa modificación no existe.",
  ModificacionYaEvaluada: "Esta modificación ya fue evaluada y no puede cambiarse.",
  AutorizacionNoAplicable: "Las autorizaciones solo se registran para adicionales de obra.",
  AutorizacionYaRegistrada: "Esa autorización ya fue registrada para este adicional.",
};

export const GLOSARIO = [
  {
    termino: "Huella digital del documento",
    definicion:
      "Un código único que se calcula a partir del archivo. Si alguien cambia aunque sea una letra del documento, la huella cambia por completo. El sistema guarda la huella, no el documento.",
  },
  {
    termino: "Firma",
    definicion:
      "Cada firma queda registrada con la cuenta de quien la hizo y la fecha, y nadie puede borrarla ni negarla después.",
  },
  {
    termino: "Observada",
    definicion:
      "La modificación no cumple una regla del contrato o de la Ley N.° 32069. Queda registrada para el órgano de control y no cuenta en el monto ni en el plazo.",
  },
  {
    termino: "Registro compartido",
    definicion:
      "Lo registrado no puede editarse ni borrarse. En este prototipo corre en una sola computadora, como demostración.",
  },
];
