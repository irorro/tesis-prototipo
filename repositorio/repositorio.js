// Repositorio documental fuera de la cadena (RF12, RNF04).
// Guarda en SQLite los campos públicos de cada obra, los datos personales de sus actores y el
// índice de documentos; los archivos completos se guardan en una carpeta, nombrados por su hash.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS obras (
    codigo TEXT PRIMARY KEY,
    descripcion TEXT NOT NULL,
    entidad TEXT NOT NULL,
    contratista TEXT NOT NULL,
    monto_contratado INTEGER NOT NULL,
    plazo_dias INTEGER NOT NULL,
    fecha_suscripcion TEXT NOT NULL,
    ficticio INTEGER NOT NULL,
    id_obra INTEGER NOT NULL,
    control_acceso TEXT NOT NULL,
    notarizacion TEXT NOT NULL,
    verificacion TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS actores (
    cuenta TEXT NOT NULL,
    codigo_obra TEXT NOT NULL,
    rol TEXT NOT NULL,
    nombre TEXT NOT NULL,
    cargo TEXT NOT NULL,
    PRIMARY KEY (cuenta, codigo_obra)
  );
  CREATE TABLE IF NOT EXISTS documentos (
    hash TEXT PRIMARY KEY,
    codigo_obra TEXT NOT NULL,
    tipo TEXT NOT NULL,
    nombre_archivo TEXT NOT NULL,
    tamano INTEGER NOT NULL,
    fecha_registro TEXT NOT NULL
  );
`;

/** Código de obra que se usa para los actores sin obra, como el órgano de control. */
export const SIN_OBRA = "*";

/** SHA-256 de un contenido, en el formato bytes32 de la cadena (RNF01). */
export function calcularHash(contenido) {
  return "0x" + createHash("sha256").update(contenido).digest("hex");
}

/** Abre (o crea) el repositorio en un directorio: base SQLite y carpeta de archivos. */
export function abrirRepositorio(directorio) {
  const carpetaArchivos = join(directorio, "archivos");
  mkdirSync(carpetaArchivos, { recursive: true });
  const db = new DatabaseSync(join(directorio, "repositorio.sqlite"));
  db.exec(ESQUEMA);

  function registrarObra(obra, actores) {
    db.exec("BEGIN");
    try {
      db.prepare(
        `INSERT INTO obras VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        obra.codigo,
        obra.descripcion,
        obra.entidad,
        obra.contratista,
        obra.montoContratado,
        obra.plazoDias,
        obra.fechaSuscripcion,
        obra.ficticio ? 1 : 0,
        obra.idObra,
        obra.controlAcceso.toLowerCase(),
        obra.notarizacion.toLowerCase(),
        obra.verificacion.toLowerCase(),
      );
      for (const actor of actores) {
        registrarActor({ ...actor, codigoObra: obra.codigo });
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function registrarActor(actor) {
    db.prepare(`INSERT INTO actores VALUES (?, ?, ?, ?, ?)`).run(
      actor.cuenta.toLowerCase(),
      actor.codigoObra,
      actor.rol,
      actor.nombre,
      actor.cargo,
    );
  }

  function listarObras() {
    return db
      .prepare(`SELECT * FROM obras ORDER BY id_obra`)
      .all()
      .map(aObra);
  }

  function obtenerObra(codigo) {
    const fila = db.prepare(`SELECT * FROM obras WHERE codigo = ?`).get(codigo);
    if (fila === undefined) {
      return undefined;
    }
    return {
      ...aObra(fila),
      actores: db
        .prepare(`SELECT * FROM actores WHERE codigo_obra = ? ORDER BY rol`)
        .all(codigo)
        .map(aActor),
      documentos: db
        .prepare(
          `SELECT * FROM documentos WHERE codigo_obra = ? ORDER BY fecha_registro`,
        )
        .all(codigo)
        .map(aDocumento),
    };
  }

  function listarActores() {
    return db
      .prepare(`SELECT * FROM actores ORDER BY codigo_obra, rol`)
      .all()
      .map(aActor);
  }

  /**
   * Guarda un documento identificado por su SHA-256. Si se envía el hash calculado por el
   * cliente y no coincide con el del contenido recibido, se rechaza. Guardar dos veces el
   * mismo contenido no lo duplica.
   */
  function guardarDocumento(contenido, datos) {
    const hash = calcularHash(contenido);
    if (datos.hashEsperado && datos.hashEsperado.toLowerCase() !== hash) {
      throw new ErrorRepositorio(
        409,
        "El hash calculado por el cliente no coincide con el contenido recibido",
      );
    }
    const existente = db
      .prepare(`SELECT * FROM documentos WHERE hash = ?`)
      .get(hash);
    if (existente !== undefined) {
      return { ...aDocumento(existente), nuevo: false };
    }

    writeFileSync(join(carpetaArchivos, hash.slice(2)), contenido);
    const documento = {
      hash,
      codigoObra: datos.codigoObra,
      tipo: datos.tipo,
      nombreArchivo: datos.nombreArchivo,
      tamano: contenido.length,
      fechaRegistro: new Date().toISOString(),
    };
    db.prepare(`INSERT INTO documentos VALUES (?, ?, ?, ?, ?, ?)`).run(
      documento.hash,
      documento.codigoObra,
      documento.tipo,
      documento.nombreArchivo,
      documento.tamano,
      documento.fechaRegistro,
    );
    return { ...documento, nuevo: true };
  }

  function leerDocumento(hash) {
    const fila = db
      .prepare(`SELECT * FROM documentos WHERE hash = ?`)
      .get(hash.toLowerCase());
    const ruta = join(carpetaArchivos, hash.toLowerCase().slice(2));
    if (fila === undefined || !existsSync(ruta)) {
      return undefined;
    }
    return { documento: aDocumento(fila), contenido: readFileSync(ruta) };
  }

  return {
    directorio,
    carpetaArchivos,
    registrarObra,
    registrarActor,
    listarObras,
    obtenerObra,
    listarActores,
    guardarDocumento,
    leerDocumento,
    cerrar: () => db.close(),
  };
}

export class ErrorRepositorio extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

/** Servidor HTTP del repositorio: la interfaz y las pruebas lo usan por su API. */
export function crearServidor(repositorio) {
  return createServer(async (solicitud, respuesta) => {
    try {
      const url = new URL(solicitud.url, "http://localhost");
      const partes = url.pathname.split("/").filter(Boolean);

      if (partes[0] !== "api") {
        throw new ErrorRepositorio(404, "Ruta inexistente");
      }
      if (solicitud.method === "GET" && partes[1] === "obras" && !partes[2]) {
        return enviarJson(respuesta, 200, repositorio.listarObras());
      }
      if (solicitud.method === "GET" && partes[1] === "obras") {
        const obra = repositorio.obtenerObra(decodeURIComponent(partes[2]));
        if (obra === undefined) {
          throw new ErrorRepositorio(404, "Obra inexistente");
        }
        return enviarJson(respuesta, 200, obra);
      }
      if (solicitud.method === "GET" && partes[1] === "actores") {
        return enviarJson(respuesta, 200, repositorio.listarActores());
      }
      if (solicitud.method === "POST" && partes[1] === "obras") {
        const { obra, actores } = JSON.parse(
          (await leerCuerpo(solicitud)).toString("utf8"),
        );
        repositorio.registrarObra(obra, actores);
        return enviarJson(respuesta, 201, repositorio.obtenerObra(obra.codigo));
      }
      if (solicitud.method === "POST" && partes[1] === "actores") {
        const actor = JSON.parse((await leerCuerpo(solicitud)).toString("utf8"));
        repositorio.registrarActor(actor);
        return enviarJson(respuesta, 201, actor);
      }
      if (solicitud.method === "POST" && partes[1] === "documentos") {
        const datos = {
          codigoObra: url.searchParams.get("obra") ?? "",
          tipo: url.searchParams.get("tipo") ?? "",
          nombreArchivo: url.searchParams.get("nombre") ?? "documento",
          hashEsperado: solicitud.headers["x-sha256"],
        };
        if (!datos.codigoObra || !datos.tipo) {
          throw new ErrorRepositorio(400, "Faltan la obra o el tipo");
        }
        const documento = repositorio.guardarDocumento(
          await leerCuerpo(solicitud),
          datos,
        );
        return enviarJson(respuesta, documento.nuevo ? 201 : 200, documento);
      }
      if (solicitud.method === "GET" && partes[1] === "documentos" && partes[2]) {
        const leido = repositorio.leerDocumento(partes[2]);
        if (leido === undefined) {
          throw new ErrorRepositorio(404, "Documento inexistente");
        }
        respuesta.writeHead(200, {
          "content-type": "application/octet-stream",
          "content-disposition": `attachment; filename="${encodeURIComponent(leido.documento.nombreArchivo)}"`,
        });
        return respuesta.end(leido.contenido);
      }
      throw new ErrorRepositorio(404, "Ruta inexistente");
    } catch (error) {
      const estado = error instanceof ErrorRepositorio ? error.estado : 400;
      enviarJson(respuesta, estado, { error: error.message });
    }
  });
}

function enviarJson(respuesta, estado, cuerpo) {
  respuesta.writeHead(estado, { "content-type": "application/json" });
  respuesta.end(JSON.stringify(cuerpo));
}

async function leerCuerpo(solicitud) {
  const partes = [];
  for await (const parte of solicitud) {
    partes.push(parte);
  }
  return Buffer.concat(partes);
}

function aObra(fila) {
  return {
    codigo: fila.codigo,
    descripcion: fila.descripcion,
    entidad: fila.entidad,
    contratista: fila.contratista,
    montoContratado: fila.monto_contratado,
    plazoDias: fila.plazo_dias,
    fechaSuscripcion: fila.fecha_suscripcion,
    ficticio: fila.ficticio === 1,
    idObra: fila.id_obra,
    controlAcceso: fila.control_acceso,
    notarizacion: fila.notarizacion,
    verificacion: fila.verificacion,
  };
}

function aActor(fila) {
  return {
    cuenta: fila.cuenta,
    codigoObra: fila.codigo_obra,
    rol: fila.rol,
    nombre: fila.nombre,
    cargo: fila.cargo,
  };
}

function aDocumento(fila) {
  return {
    hash: fila.hash,
    codigoObra: fila.codigo_obra,
    tipo: fila.tipo,
    nombreArchivo: fila.nombre_archivo,
    tamano: fila.tamano,
    fechaRegistro: fila.fecha_registro,
  };
}
