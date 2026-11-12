"""Genera las figuras del capítulo de resultados a partir de la evidencia del prototipo.

Uso: python scripts/figuras-tesis.py <salida de npx hardhat test> <informe JSON de evaluación>
Las figuras van sin título dentro de la imagen (formato APA): el título y la nota se escriben en
el documento de la tesis. Se guardan en docs/tesis/figuras a 300 ppp.
"""
import json
import re
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager
from matplotlib.ticker import FuncFormatter, MaxNLocator

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "docs" / "tesis" / "figuras"
SALIDA.mkdir(parents=True, exist_ok=True)

FUENTES = {f.name for f in font_manager.fontManager.ttflist}
plt.rcParams.update(
    {
        "font.family": next((f for f in ("IBM Plex Sans", "Arial") if f in FUENTES), "sans-serif"),
        "font.size": 10,
        "axes.edgecolor": "#8d8d8d",
        "axes.labelcolor": "#161616",
        "xtick.color": "#525252",
        "ytick.color": "#525252",
        "axes.spines.top": False,
        "axes.spines.right": False,
        "savefig.dpi": 300,
        "savefig.bbox": "tight",
    }
)
AZUL = "#0f62fe"
GRIS = "#e0e0e0"
TEXTO = "#161616"


def guardar(figura, nombre):
    figura.savefig(SALIDA / nombre, facecolor="white")
    plt.close(figura)
    print("figura:", SALIDA / nombre)


def barras_horizontales(etiquetas, valores, eje, nombre, formato):
    figura, ejes = plt.subplots(figsize=(6.3, 0.32 * len(etiquetas) + 0.8))
    posiciones = range(len(etiquetas))[::-1]
    ejes.barh(list(posiciones), valores, color=AZUL, height=0.62)
    ejes.set_yticks(list(posiciones), etiquetas)
    ejes.set_xlabel(eje)
    ejes.xaxis.set_major_locator(MaxNLocator(nbins=5, integer=True))
    ejes.grid(axis="x", color=GRIS, linewidth=0.6)
    ejes.set_axisbelow(True)
    ejes.tick_params(axis="y", length=0)
    limite = max(valores)
    for y, valor in zip(posiciones, valores):
        ejes.text(valor + limite * 0.01, y, formato(valor), va="center", fontsize=8.5, color=TEXTO)
    ejes.set_xlim(0, limite * 1.14)
    ejes.xaxis.set_major_formatter(FuncFormatter(lambda v, _: formato(int(v)) if v == int(v) else ""))
    guardar(figura, nombre)


# 1. Pruebas automatizadas por conjunto.
# Se quitan los códigos de color que Mocha escribe aunque la salida vaya a un archivo.
salida_pruebas = re.sub(
    r"\x1b\[[0-9;]*m", "", Path(sys.argv[1]).read_text(encoding="utf-8", errors="replace")
).splitlines()
conjuntos, actual = {}, None
for linea in salida_pruebas:
    if re.match(r"^  \S", linea) and "passing" not in linea and "failing" not in linea:
        actual = linea.strip()
        conjuntos[actual] = 0
    elif actual and re.match(r"^\s+✔", linea):
        conjuntos[actual] += 1
total = sum(conjuntos.values())
print("pruebas por conjunto:", conjuntos, "total:", total)
barras_horizontales(
    list(conjuntos), list(conjuntos.values()), "Pruebas que pasan", "figura-pruebas-por-conjunto.png", str
)

# 2 y 3. Métricas de los escenarios de evaluación.
informe = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
mediciones = informe["mediciones"]
codigos = [m["escenario"]["codigo"] for m in mediciones]
barras_horizontales(
    codigos,
    [int(m["gas"]) for m in mediciones],
    "Gas usado por escenario",
    "figura-gas-por-escenario.png",
    lambda v: f"{v:,}".replace(",", " "),
)
barras_horizontales(
    codigos,
    [m["transacciones"] for m in mediciones],
    "Transacciones por escenario",
    "figura-transacciones-por-escenario.png",
    str,
)

# 4. Matriz de cobertura: qué regla o requerimiento comprueba cada escenario.
def expandir(texto):
    resultado = []
    for parte in re.split(r",\s*", texto):
        resultado.append(parte.strip())
    return resultado


reglas = sorted(
    {r for m in mediciones for r in expandir(m["escenario"]["atiende"])},
    key=lambda r: (["SLA", "RF", "RNF"].index(re.match(r"[A-Z]+", r).group()), int(re.search(r"\d+", r).group())),
)
figura, ejes = plt.subplots(figsize=(6.3, 0.3 * len(reglas) + 1.0))
for x, m in enumerate(mediciones):
    atendidas = expandir(m["escenario"]["atiende"])
    for y, regla in enumerate(reglas):
        cubierta = regla in atendidas
        ejes.add_patch(
            plt.Rectangle((x + 0.06, y + 0.06), 0.88, 0.88, color=AZUL if cubierta else "#f4f4f4", linewidth=0)
        )
ejes.set_xlim(0, len(mediciones))
ejes.set_ylim(len(reglas), 0)
ejes.set_xticks([i + 0.5 for i in range(len(codigos))], codigos, rotation=90, fontsize=8)
ejes.set_yticks([i + 0.5 for i in range(len(reglas))], reglas, fontsize=8)
ejes.tick_params(length=0)
for lado in ejes.spines.values():
    lado.set_visible(False)
ejes.set_xlabel("Escenario de evaluación")
guardar(figura, "figura-cobertura-reglas.png")

resumen = {
    "pruebas": conjuntos,
    "totalPruebas": total,
    "escenarios": len(mediciones),
    "cumplen": sum(1 for m in mediciones if m["cumple"]),
    "datosFicticios": informe.get("datosFicticios"),
}
(SALIDA / "resumen.json").write_text(json.dumps(resumen, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(resumen, ensure_ascii=False))
