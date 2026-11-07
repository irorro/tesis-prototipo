// Levanta el repositorio documental en http://127.0.0.1:3001 (o el puerto de REPOSITORIO_PUERTO).
import { fileURLToPath } from "node:url";
import { abrirRepositorio, crearServidor } from "./repositorio.js";

const directorio =
  process.env.REPOSITORIO_DIR ?? fileURLToPath(new URL("./datos", import.meta.url));
const puerto = Number(process.env.REPOSITORIO_PUERTO ?? 3001);

const repositorio = abrirRepositorio(directorio);
crearServidor(repositorio).listen(puerto, "127.0.0.1", () => {
  console.log(`Repositorio documental en http://127.0.0.1:${puerto} (datos en ${directorio})`);
});
