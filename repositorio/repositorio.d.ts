import type { Server } from "node:http";

export const SIN_OBRA: "*";

export interface DatosObra {
  codigo: string;
  descripcion: string;
  entidad: string;
  contratista: string;
  montoContratado: number;
  plazoDias: number;
  fechaSuscripcion: string;
  ficticio: boolean;
}

export interface Obra extends DatosObra {
  idObra: number;
  controlAcceso: string;
  notarizacion: string;
  verificacion: string;
}

export interface Actor {
  cuenta: string;
  codigoObra: string;
  rol: string;
  nombre: string;
  cargo: string;
}

export interface Documento {
  hash: string;
  codigoObra: string;
  tipo: string;
  nombreArchivo: string;
  tamano: number;
  fechaRegistro: string;
}

export interface Repositorio {
  directorio: string;
  carpetaArchivos: string;
  registrarObra(obra: Obra, actores: Omit<Actor, "codigoObra">[]): void;
  registrarActor(actor: Actor): void;
  listarObras(): Obra[];
  obtenerObra(
    codigo: string,
  ): (Obra & { actores: Actor[]; documentos: Documento[] }) | undefined;
  listarActores(): Actor[];
  guardarDocumento(
    contenido: Uint8Array,
    datos: {
      codigoObra: string;
      tipo: string;
      nombreArchivo: string;
      hashEsperado?: string;
    },
  ): Documento & { nuevo: boolean };
  leerDocumento(
    hash: string,
  ): { documento: Documento; contenido: Buffer } | undefined;
  cerrar(): void;
}

export function calcularHash(contenido: Uint8Array): string;
export function abrirRepositorio(directorio: string): Repositorio;
export function crearServidor(repositorio: Repositorio): Server;

export class ErrorRepositorio extends Error {
  estado: number;
  constructor(estado: number, mensaje: string);
}
