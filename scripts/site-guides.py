"""Produce static, crawlable guides without client-side routing."""
from pathlib import Path
from html import escape

site = Path(__file__).resolve().parents[1] / "launch/site"
guides = {
    "scan": ("Scan paperwork into a searchable PDF", "Keep paper receipts and signed pages together on iPhone, iPad or Android.", [
        ("Capture every page", "Open Scan document. Place the page on a darker surface in even light. Keep all four corners in frame, then check the crop before accepting it."),
        ("Read the text", "With Pro, use OCR to recover printed names, dates and totals. Check the results against the scan, especially handwritten amounts and decimal points."),
        ("Make a searchable copy", "In PDF tools, choose Searchable PDF for supported Latin text. Test a distinctive name in your PDF reader. Keep the original until you have checked the copy.")]),
    "sign": ("Sign a PDF on your phone", "Add a handwritten mark to a contract, review it and send a copy.", [
        ("Save a signature", "In Edit, draw with a finger or stylus. Try a pen weight that leaves the loops of your letters open even at small sizes."),
        ("Place the mark", "Open the agreement and choose your saved signature. Drag it onto the line and resize it from the corner. Check the page number and date."),
        ("Choose a signing method", "Save and share sends a visible mark. If the recipient requires a certificate signature, use the certificate export with your own identity and verify trust with the recipient.")]),
    "stamp": ("Create a company stamp for PDFs", "Reuse a circular seal or a cleaned-up photo of your business stamp.", [
        ("Prepare the seal", "In Edit, enter the company details for a circular seal or photograph a clear impression on blank white paper. Use only marks you are authorized to apply."),
        ("Review the impression", "Place it beside the signature. Adjust size, rotation and opacity so names, dates and totals remain readable."),
        ("Reuse a layout", "With Pro, save a One-Tap setup. Review the placement on each page before sharing. A visual company seal alone does not authenticate a file.")]),
    "compress": ("Compress a PDF before sending", "Reduce the size of a scanned document for email and messaging.", [
        ("Check the original", "Start with a copy of the unsigned file. Rewriting a digitally signed PDF can invalidate its signature."),
        ("Compare sizes", "With Pro, open PDF tools and choose Compress. Check whether the result meets the attachment limit. Text-only PDFs may already be small."),
        ("Inspect small print", "Zoom into a receipt total, fine print and any barcodes. Check text selection and search if you need them. Keep the original if resizing made the page less useful.")]),
}
for slug, (title, description, steps) in guides.items():
    body = ''.join(f'<h3>{i}. {escape(label)}</h3><p>{escape(text)}</p>' for i, (label, text) in enumerate(steps, 1))
    (site / f'{slug}.html').write_text(f'''<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} | Khatm PDF</title><meta name="description" content="{description}">
<link rel="icon" href="icon.svg"><link rel="stylesheet" href="style.css"></head>
<body class="legal wrap"><header><a class="brand" href="index.html"><img width="36" height="36" alt="" src="icon.svg">Khatm PDF</a>
<a href="privacy.html">Privacy</a></header><main><section><div class="eyebrow">Field guide · iOS &amp; Android</div>
<h1 style="font-size:clamp(48px,7vw,82px)">{title}</h1><p>{description}</p>{body}
<a class="availability" href="index.html#sample">Try the sample agreement →</a></section></main></body></html>''')
