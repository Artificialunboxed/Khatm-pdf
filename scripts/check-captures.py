"""Check synthetic simulator captures independently of Apple Vision (Pillow and Tesseract)."""
from pathlib import Path
from PIL import Image, ImageOps
import io
import subprocess
import sys

def recognize(image, mode):
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    result = subprocess.run(["tesseract", "stdin", "stdout", "--psm", str(mode)],
                            input=buffer.getvalue(), capture_output=True, check=True, timeout=45)
    return " ".join(result.stdout.decode().lower().split())

def action_label(image):
    # Isolate the first wide blue primary action. Full-page OCR can omit reversed text.
    thumb = image.resize((120, round(120 * image.height / image.width))).convert("RGB")
    rows = []
    for y in range(thumb.height):
        blue = 0
        for x in range(thumb.width):
            r, g, b = thumb.getpixel((x, y))
            blue += b > r + 75 and b > g + 50
        if blue > 60:
            rows.append(y)
        elif rows:
            break
    if not rows:
        return ""
    scale = image.height / thumb.height
    left, right = int(image.width * .28), int(image.width * .72)
    top, bottom = round(rows[0] * scale), round((rows[-1] + 1) * scale)
    button = image.crop((left, top, right, bottom))
    return recognize(ImageOps.invert(button.getchannel("R")), 7)

if __name__ == "__main__":
    root = Path(sys.argv[1])
    failures = []
    for family in ("iPhone", "iPad"):
        for route, phrase in {"home": "scan document", "scan": "start scanner",
                              "insert": "signature", "folder": "your folder is empty",
                              "vault": "unlock full editing"}.items():
            path = root / f"{family}-{route}.png"
            with Image.open(path) as image:
                text = action_label(image) if route in ("home", "scan") else recognize(image, 11)
            if phrase not in text:
                failures.append(path.name)
            else:
                print("Verified", path.name)
    if failures:
        sys.exit("Inspect " + ", ".join(failures))
