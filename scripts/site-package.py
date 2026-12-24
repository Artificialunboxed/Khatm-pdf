"""Create a self-contained demo and a static site deployment ZIP."""
from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re
import sys
import subprocess

root = Path(__file__).resolve().parents[1] / "launch/site"
output = Path(sys.argv[1] if len(sys.argv) > 1 else "dist")
output.mkdir(parents=True, exist_ok=True)

def data(path, kind):
    return "data:" + kind + ";base64," + b64encode((root / path).read_bytes()).decode()

css = re.sub(r"url\((fonts/[\w.-]+\.woff2)\)", lambda match:
             "url(" + data(match[1], "font/woff2") + ")", (root / "style.css").read_text())
index = (root / "index.html").read_text()
stores = subprocess.check_output(["node", str(Path(__file__).with_name("store-links.mjs"))], text=True)
if stores:
    index = re.sub(r'(<details id="availability">.*?</summary>).*?</details>',
                   lambda m: m[1]+'<div class="links">'+stores+'</div></details>',index,flags=re.S)
    index = index.replace("Private beta","Get the app").replace("Check beta availability","Get the app")
html = index.replace("icon.svg", data("icon.svg", "image/svg+xml"))
html = html.replace('href="tools.html"', 'href="#features"').replace("Organize PDFs <", "Explore features <")
html = html.replace('<link rel="stylesheet" href="style.css" />', '<style>' + css + '</style>')
html = html.replace('<script defer src="demo.js"></script>', '')
html = html.replace('href="index.html"', 'href="#top"').replace('<body>', '<body id="top">')
privacy = (root / "privacy.html").read_text().split("<main>")[1].split("</main>")[0]
html = html.replace('href="privacy.html"', 'href="#privacy"')
html = html.replace('</main>', '</main><div id="privacy" class="legal wrap">' + privacy + '</div>')
html = html.replace('</body>', '<script>' + (root / "demo.js").read_text() + '</script></body>')
html = re.sub(r'src="(screens/[\w.-]+\.jpg)"', lambda m:'src="'+data(m[1],'image/jpeg')+'"',html)
for slug in ("scan","sign","stamp","compress"):
    guide = (root / (slug+".html")).read_text().split("<main>")[1].split("</main>")[0]
    guide = guide.replace('index.html#sample','#sample').replace('<h1 ', '<h2 ').replace('</h1>', '</h2>')
    html = html.replace('href="'+slug+'.html"', 'href="#'+slug+'-guide"')
    html = html.replace('</main>', '</main><div id="'+slug+'-guide" class="legal wrap inline-guide">'+guide+'</div>')
html = html.replace('"export.min.js"', '"'+data('export.min.js','text/javascript')+'"')
for notice in (root / "fonts").glob('*.txt'):
    html += '<!--' + notice.read_text().replace('--','—') + '-->'
(output / "Khatm-PDF.html").write_text(html)
# A separate, self-contained organizer keeps its no-network policy offline.
tools = (root / "tools.html").read_text()
tools = tools.replace("default-src 'self'", "default-src 'none'; style-src data:; font-src data:; img-src data:; script-src data:")
tools = tools.replace('href="index.html"', 'href="#organizer"')
tools = tools.replace('src="icon.svg"', 'src="' + data('icon.svg', 'image/svg+xml') + '"')
tools = tools.replace('href="style.css"', 'href="data:text/css;base64,' + b64encode(css.encode()).decode() + '"')
tools = tools.replace('href="tools.css"', 'href="' + data('tools.css', 'text/css') + '"')
tools = tools.replace('src="export.min.js"', 'src="' + data('export.min.js', 'text/javascript') + '"')
(output / "Khatm-Organizer.html").write_text(tools)
archive = output / "Khatm-PDF-site.zip"
with ZipFile(archive, "w", ZIP_DEFLATED) as package:
    for path in sorted(root.rglob("*")):
        if path.is_file():
            if path == root / "index.html":
                package.writestr("index.html",index)
            else:
                package.write(path, path.relative_to(root))
with ZipFile(archive) as package:
    assert package.testzip() is None
    assert set(["index.html", "style.css", "demo.js", "privacy.html"]) <= set(package.namelist())
