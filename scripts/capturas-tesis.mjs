// Toma las capturas de la interfaz y del monitor para la tesis, con Microsoft Edge sin ventana.
// Requiere el prototipo en marcha con la obra real y su simulación de control (ver
// docs/tesis/caso-real-gore-cusco.md): nodo, despliegue con DATOS_OBRAS=datos/obras-gore-cusco.json,
// repositorio, scripts/caso-real.ts, scripts/demostracion.ts con OBRA_INDICE=1, interfaz (5173) y monitor (5174).
// Uso: node scripts/capturas-tesis.mjs
// Las capturas se guardan en docs/tesis/capturas a doble resolución.
import { spawn } from "node:child_process";
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SALIDA = join(RAIZ, "docs", "tesis", "capturas");
mkdirSync(SALIDA, { recursive: true });

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PUERTO = 9333;
const INTERFAZ = "http://127.0.0.1:5173/";
const MONITOR = "http://127.0.0.1:5174/";

// Cuentas de prueba del nodo local (ver README): 0 administrador, 1 a 3 representante, residente y
// supervisor de la obra real, 4 órgano de control, 5 una cuenta sin papel y 6 a 8 representante,
// residente y supervisor de la obra de simulación.
const CUENTA = {
  administrador: "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
  representante: "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
  residente: "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc",
  supervisor: "0x90f79bf6eb2c4f870365e785982e1f101e93b906",
  organo: "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65",
  sinRol: "0x9965507d1a55bcc2695c58ba16fb37d819b0a4dc",
  representanteSim: "0x976ea74026e726554db657fa54763abd0c3a0aa9",
  supervisorSim: "0x23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f",
};

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const perfil = mkdtempSync(join(tmpdir(), "capturas-edge-"));
const edge = spawn(EDGE, [
  "--headless=new",
  `--remote-debugging-port=${PUERTO}`,
  `--user-data-dir=${perfil}`,
  "--hide-scrollbars",
  "--no-first-run",
  "about:blank",
]);

let paginas;
for (let i = 0; i < 40 && !paginas; i++) {
  try {
    paginas = await (await fetch(`http://127.0.0.1:${PUERTO}/json/list`)).json();
  } catch {
    await espera(250);
  }
}
const ws = new WebSocket(paginas.find((p) => p.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));

let siguiente = 0;
const pendientes = new Map();
ws.addEventListener("message", (evento) => {
  const mensaje = JSON.parse(evento.data);
  if (mensaje.id && pendientes.has(mensaje.id)) {
    const { ok, falla } = pendientes.get(mensaje.id);
    pendientes.delete(mensaje.id);
    mensaje.error ? falla(new Error(JSON.stringify(mensaje.error))) : ok(mensaje.result);
  }
});
function cdp(metodo, parametros = {}) {
  const id = ++siguiente;
  ws.send(JSON.stringify({ id, method: metodo, params: parametros }));
  return new Promise((ok, falla) => pendientes.set(id, { ok, falla }));
}
async function evaluar(expresion) {
  const { result, exceptionDetails } = await cdp("Runtime.evaluate", {
    expression: expresion,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.text + " " + expresion);
  return result.value;
}
async function esperarQue(expresion, maximo = 15000) {
  const limite = Date.now() + maximo;
  while (Date.now() < limite) {
    if (await evaluar(`Boolean(${expresion})`)) return;
    await espera(200);
  }
  throw new Error(`No se cumplió: ${expresion}`);
}

async function abrir(url, { ancho = 1280, alto = 900, cuenta } = {}) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: 2, mobile: false });
  await cdp("Page.navigate", { url });
  await esperarQue("document.readyState === 'complete'");
  if (url.startsWith(INTERFAZ)) {
    await evaluar(`localStorage.setItem('tesis-prototipo:cuenta', ${JSON.stringify(cuenta ?? "")}); location.reload(); true`);
    await espera(300);
    await esperarQue("document.readyState === 'complete'");
    await esperarQue("!/Cargando/.test(document.querySelector('main')?.innerText ?? 'Cargando')");
  }
  await evaluar("document.fonts.ready.then(() => true)");
  await espera(700);
}

/** Captura la unión de los elementos indicados, o la vista completa si no se indica ninguno. */
async function capturar(nombre, selectores) {
  let clip;
  if (selectores) {
    const rect = await evaluar(`(() => {
      const elementos = ${JSON.stringify(selectores)}.map((s) => document.querySelector(s));
      if (elementos.some((e) => !e)) return null;
      const r = elementos.map((e) => e.getBoundingClientRect());
      const x = Math.min(...r.map((a) => a.left)), y = Math.min(...r.map((a) => a.top));
      const fx = Math.max(...r.map((a) => a.right)), fy = Math.max(...r.map((a) => a.bottom));
      const izquierda = Math.max(x - 12, 0), derecha = Math.min(fx + 12, document.documentElement.clientWidth);
      return { x: izquierda + scrollX, y: Math.max(y + scrollY - 12, 0), width: derecha - izquierda, height: fy - y + 24 };
    })()`);
    if (!rect) throw new Error(`Falta un elemento para ${nombre}: ${selectores}`);
    clip = { ...rect, x: Math.max(rect.x, 0), y: Math.max(rect.y, 0), scale: 1 };
  }
  const { data } = await cdp("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: Boolean(clip),
    ...(clip && { clip }),
  });
  writeFileSync(join(SALIDA, `${nombre}.png`), Buffer.from(data, "base64"));
  console.log("captura:", nombre);
}

async function elegirArchivo(ruta) {
  const { root } = await cdp("DOM.getDocument", { depth: -1 });
  const { nodeId } = await cdp("DOM.querySelector", { nodeId: root.nodeId, selector: "input[type=file]" });
  await cdp("DOM.setFileInputFiles", { nodeId, files: [ruta] });
}

await cdp("Page.enable");
await cdp("Runtime.enable");
await cdp("DOM.enable");

// 1. Inicio: elección del perfil.
await abrir(INTERFAZ);
await capturar("01-eleccion-de-perfil", ["header", "main"]);

// 2. Residente: la obra, sus etapas y lo que le toca hacer.
await abrir(INTERFAZ, { cuenta: CUENTA.residente });
await capturar("02-residente-obra-y-tareas", ["header", "main > section:nth-of-type(1)", ".tareas"]);
await capturar("03-residente-presentar-modificacion", ["#presentar"]);

// 3. Supervisor: el contrato con sus firmas y las modificaciones evaluadas.
await abrir(INTERFAZ, { cuenta: CUENTA.supervisor });
await capturar("04-contrato-firmas-y-constancia", ["#contrato"]);
await capturar("05-modificaciones-y-tramos", ["#modificaciones .rejilla-datos", ".medidor"]);
await capturar("06-modificaciones-evaluadas", ["#modificaciones .modificaciones"]);

// 4. Obra de simulación: modificaciones observadas y autorización de un adicional en revisión.
await abrir(INTERFAZ, { cuenta: CUENTA.supervisorSim });
await capturar("17-simulacion-modificaciones-observadas", ["#modificaciones .rejilla-datos", ".medidor", "#modificaciones .modificaciones"]);
await abrir(INTERFAZ, { cuenta: CUENTA.representanteSim });
await capturar("07-representante-autorizacion", [".modificacion-revision"]);

// 5. Órgano de control: tablero, alertas, verificación e historia.
await abrir(INTERFAZ, { cuenta: CUENTA.organo });
await esperarQue("document.querySelector('.tabla') && document.querySelector('.alertas')");
await capturar("08-tablero-de-fiscalizacion", ['[aria-labelledby="titulo-tablero"]']);
await capturar("18-alertas-obra-real", ['[aria-labelledby="titulo-obra-elegida"]']);

// Se verifica el documento del contrato, copiado con un nombre legible.
const base = new DatabaseSync(join(RAIZ, "repositorio", "datos", "repositorio.sqlite"), { readOnly: true });
const { hash } = base.prepare("SELECT hash FROM documentos WHERE tipo = 'contrato' AND codigo_obra = 'CONVENIO-001-2022-GR-CUSCO'").get();
base.close();
const original = join(perfil, "COI.004.2022.pdf");
copyFileSync(join(RAIZ, "repositorio", "datos", "archivos", hash.slice(2)), original);
await elegirArchivo(original);
await evaluar("[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Verificar el documento')).click(), true");
await esperarQue("document.querySelector('.resultado-verificacion')");
await espera(500);
await capturar("10-verificacion-documento-autentico", ['[aria-labelledby="titulo-verificar"]']);

const alterado = join(perfil, "COI.004.2022-alterado.pdf");
copyFileSync(original, alterado);
appendFileSync(alterado, " ");
await elegirArchivo(alterado);
await evaluar("[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Verificar el documento')).click(), true");
await esperarQue("document.querySelector('.resultado-verificacion-error')");
await espera(500);
await capturar("11-verificacion-documento-alterado", ['[aria-labelledby="titulo-verificar"]']);

await esperarQue("document.querySelector('.linea-tiempo')");
await capturar("12-historia-de-la-obra", ['[aria-labelledby="titulo-historial"]']);
await evaluar("[...document.querySelectorAll('.filtro')].find((b) => b.textContent.startsWith('Inconsistencias')).click(), true");
await espera(400);
await capturar("13-historia-filtrada-inconsistencias", ['[aria-labelledby="titulo-historial"]']);
// Se elige la obra de simulación para ver sus alertas y su historia filtrada.
await evaluar("[...document.querySelectorAll('.tabla .boton-texto')].find((b) => b.textContent.includes('SIMULACION')).click(), true");
await espera(1500);
await esperarQue("document.querySelector('.alertas') && document.querySelector('.linea-tiempo')");
await capturar("09-indicadores-de-alerta", ['[aria-labelledby="titulo-obra-elegida"]']);
await evaluar("[...document.querySelectorAll('.filtro')].find((b) => b.textContent.startsWith('Inconsistencias')).click(), true");
await espera(400);
await capturar("19-simulacion-historia-inconsistencias", ['[aria-labelledby="titulo-historial"]']);

// 6. Administrador y cuenta sin permisos.
await abrir(INTERFAZ, { cuenta: CUENTA.administrador });
await capturar("14-administrador", ["header", "main"]);
await abrir(INTERFAZ, { cuenta: CUENTA.sinRol });
await capturar("15-cuenta-sin-permisos", ["header", "main"]);

// 7. Monitor de la red, aplicación aparte.
await abrir(MONITOR, { ancho: 1600, alto: 1320 });
await espera(4000);
await capturar("16-monitor-de-la-red");

ws.close();
edge.kill();
console.log("Capturas en", SALIDA);
