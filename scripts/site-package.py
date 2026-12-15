"""Create a self-contained demo and a static site deployment ZIP."""
from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re
import sys

root = Path(__file__).resolve().parents[1] / "launch/site"
output = Path(sys.argv[1] if len(sys.argv) > 1 else "dist")
output.mkdir(parents=True, exist_ok=True)

def data(path, kind):
    return "data:" + kind + ";base64," + b64encode((root / path).read_bytes()).decode()

css = re.sub(r"url\((fonts/[\w.-]+\.woff2)\)", lambda match:
             "url(" + data(match[1], "font/woff2") + ")", (root / "style.css").read_text())
html = (root / "index.html").read_text().replace("icon.svg", data("icon.svg", "image/svg+xml"))
html = html.replace('<link rel="stylesheet" href="style.css" />', '<style>' + css + '</style>')
html = html.replace('<script defer src="demo.js"></script>', '')
html = html.replace('href="index.html"', 'href="#top"').replace('<body>', '<body id="top">')
privacy = (root / "privacy.html").read_text().split("<main>")[1].split("</main>")[0]
html = html.replace('href="privacy.html"', 'href="#privacy"')
html = html.replace('</main>', '</main><div id="privacy" class="legal wrap">' + privacy + '</div>')
html = html.replace('</body>', '<script>' + (root / "demo.js").read_text() + '</script></body>')
for notice in (root / "fonts").glob('*.txt'):
    html += '<!--' + notice.read_text().replace('--','—') + '-->'
(output / "Khatm-PDF.html").write_text(html)
archive = output / "Khatm-PDF-site.zip"
with ZipFile(archive, "w", ZIP_DEFLATED) as package:
    for path in sorted(root.rglob("*")):
        if path.is_file():
            package.write(path, path.relative_to(root))
with ZipFile(archive) as package:
    assert package.testzip() is None
    assert set(["index.html", "style.css", "demo.js", "privacy.html"]) <= set(package.namelist())
