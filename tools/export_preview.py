"""Build a standalone lesson and five calculated networks from the very same source as the FastAPI app."""
import base64
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.theory import lesson_data
from app.examples import catalog
from app.settings import defaults
from app.coordination import analyse, handoff

SITE = ROOT / "app" / "static"


def uri(relative_path, mime):
    data = base64.b64encode((SITE / relative_path).read_bytes()).decode("ascii")
    return f"data:{mime};base64,{data}"


def bundle():
    html = (SITE / "index.html").read_text(encoding="utf-8")
    css = (SITE / "style.css").read_text(encoding="utf-8")
    for font in (SITE / "fonts").glob("*.ttf"):
        rel = f"fonts/{font.name}"
        css = css.replace(rel, uri(rel, "font/ttf"))
    html = html.replace('<link rel="stylesheet" href="static/style.css">', f"<style>{css}</style>")
    network_css = (SITE / "network.css").read_text(encoding="utf-8")
    html = html.replace('<link rel="stylesheet" href="static/network.css">', f"<style>{network_css}</style>")
    protection_css = (SITE / "protection.css").read_text(encoding="utf-8")
    html = html.replace('<link rel="stylesheet" href="static/protection.css">', f"<style>{protection_css}</style>")
    models = catalog(snapshots=True)
    models["settings"] = defaults(models["examples"]["Base feeder"]).export()
    models["protection"] = {}
    for key, data in models["examples"].items():
        study = defaults(data)
        models["protection"][key] = dict(analysis=analyse(study), applied=handoff(study))
    networks = json.dumps(models, separators=(",", ":"), ensure_ascii=False)
    payload = json.dumps(lesson_data(), separators=(",", ":"), ensure_ascii=False)
    html = html.replace("<body>", f"<body>\n<script>window.bundledLessons={payload};window.bundledNetwork={networks};</script>")
    for name in ["content", "hardware", "exercises", "network_diagrams", "network", "coordination", "protection", "app"]:
        src = (SITE / f"{name}.js").read_text(encoding="utf-8")
        html = html.replace(f'<script src="static/{name}.js"></script>', f"<script>\n{src}\n</script>")
    for name in ["assembly", "rear"]:
        html = html.replace(f"static/images/{name}.webp", uri(f"images/{name}.webp", "image/webp"))
    licenses = "\n".join(p.read_text(encoding="utf-8") for p in sorted((SITE / "fonts").glob("*.txt")))
    return html.replace("</body>", f'<script type="text/plain" id="fontLicenses">{licenses}</script>\n</body>')


if __name__ == "__main__":
    target = ROOT / "dist" / "Recloser_Lab_M3.html"
    target.parent.mkdir(exist_ok=True)
    target.write_text(bundle(), encoding="utf-8")
    print(target)
