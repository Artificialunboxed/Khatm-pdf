import { PDFDocument, degrees } from "pdf-lib";

function selection(input, count, remaining) {
  if (!input.trim()) {
    if (count > remaining) throw Error();
    return Array.from({ length: count }, (_, i) => i);
  }
  const result = [];
  for (const part of input.split(",")) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(part);
    if (!match) throw Error();
    const start = Number(match[1]), end = Number(match[2] ?? start);
    if (start < 1 || end < start || end > count || end - start + 1 > remaining - result.length)
      throw Error();
    for (let n = start; n <= end; n++) result.push(n - 1);
  }
  return result;
}

const form = document.querySelector("#organizer");
if (form) {
  const picker = form.querySelector("input"), list = form.querySelector("ol"),
    status = document.querySelector("[role=status]");
  const rows = new Map();
  function clear() {
    rows.clear();
    list.replaceChildren();
    status.textContent = "";
  }
  form.onreset = clear;
  picker.onchange = () => {
    clear();
    const files = [...picker.files];
    if (files.length > 20 || files.reduce((n, file) => n + file.size, 0) > 50000000) {
      picker.value = "";
      status.textContent = "Choose up to 20 files totaling 50 MB or less.";
      return;
    }
    for (const file of files) {
      const row = document.createElement("li");
      row.innerHTML = '<strong></strong><label>Pages (blank for all)<input type="text" placeholder="1-3, 5" maxlength="2000"></label><label>Rotate clockwise<select><option value="0">Keep orientation</option><option>90</option><option>180</option><option>270</option></select></label><button type="button">Move up</button><button type="button">Move down</button>';
      row.querySelector("strong").textContent = file.name;
      const [up, down] = row.querySelectorAll("button");
      up.onclick = () => {
        if (row.previousElementSibling) list.insertBefore(row, row.previousElementSibling);
        up.focus();
      };
      down.onclick = () => {
        if (row.nextElementSibling) list.insertBefore(row.nextElementSibling, row);
        down.focus();
      };
      rows.set(row, file);
      list.append(row);
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const fields = form.querySelectorAll("fieldset");
    fields.forEach(f => f.disabled = true);
    let current = 0;
    try {
      const output = await PDFDocument.create();
      for (const row of list.children) {
        status.textContent = "Reading file " + (++current) + " of " + rows.size;
        const source = await PDFDocument.load(await rows.get(row).arrayBuffer());
        const indices = selection(row.querySelector("input").value, source.getPageCount(), 500 - output.getPageCount());
        const rotation = Number(row.querySelector("select").value);
        for (const page of await output.copyPages(source, indices)) {
          page.setRotation(degrees((page.getRotation().angle + rotation) % 360));
          output.addPage(page);
        }
      }
      if (!output.getPageCount()) throw Error();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([await output.save()], { type: "application/pdf" }));
      link.download = "Khatm.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      status.textContent = "Download requested · " + output.getPageCount() + " pages";
    } catch {
      status.textContent = "Export failed at file " + current + ". Check page ranges, use unlocked PDFs and keep the result within 500 pages.";
    } finally {
      fields.forEach(f => f.disabled = false);
    }
  };
}
