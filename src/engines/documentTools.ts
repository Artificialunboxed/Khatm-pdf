import { PDFDocument, PDFCheckBox, PDFTextField, degrees } from "pdf-lib";
import {
  displaySize,
  type NormalizedRect,
  screenRect,
  type Size,
} from "@/utils/coordinates";
import type { Database } from "@/db/schema";

export const fields = [
  "Name",
  "Company",
  "Tax ID",
  "Title",
  "Address",
  "Email",
  "Phone",
  "Date",
] as const;
export type Profile = Partial<Record<(typeof fields)[number], string>>;
const localizedFields: [keyof Profile, string[]][] = [
  ["Name", ["nombre completo", "الاسم الكامل", "الاسم", "पूरा नाम", "नाम"]],
  ["Company", ["empresa", "razón social", "اسم الشركة", "कंपनी का नाम"]],
  ["Email", ["correo electrónico", "البريد الإلكتروني", "ईमेल"]],
  ["Address", ["dirección", "العنوان", "पता"]],
  ["Phone", ["teléfono", "رقم الهاتف", "फ़ोन", "मोबाइल नंबर"]],
  ["Tax ID", ["nif", "الرقم الضريبي", "जीएसटीआईएन"]],
  ["Title", ["cargo", "المسمى الوظيفي", "पद"]],
  ["Date", ["fecha de firma", "تاريخ التوقيع", "हस्ताक्षर की तारीख"]],
];
export function fieldKey(name: string) {
  const label = name.normalize("NFKC").trim().toLowerCase()
    .replace(/[_:：]+/gu, " ").replace(/\s+/gu, " ").trim();
  for (const [key, names] of localizedFields) {
    if (names.includes(label)) return key;
  }
  // Never discard a qualifier in a different script (for example a birth date).
  if (/[^a-z0-9 ._'’:-]/i.test(name)) return;
  const words = name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();
  for (const [key, pattern] of [
    ["Email", /^(e ?mail|email address)$/],
    ["Phone", /^(mobile|phone|telephone|tel)( number)?$/],
    ["Tax ID", /^(tax id|gstin|vat number)$/],
    ["Title", /^(job title|position)$/],
    ["Company", /^(company|organisation|organization|business)( name)?$/],
    ["Address", /^(street |mailing |business )?address( line one)?$/],
    ["Date", /^(today s |signing |signature )?date$/],
    ["Name", /^(full |legal |your |applicant |customer |contact )?name$/],
  ] as const)
    if (pattern.test(words)) return key;
}
export async function fillForm(
  bytes: Uint8Array,
  profile: Profile,
  approved?: string[],
) {
  const pdf = await PDFDocument.load(bytes);
  const matches: { name: string; value: string; checkbox?: boolean }[] = [];
  for (const field of pdf.getForm().getFields()) {
    if (field instanceof PDFCheckBox) {
      if (!field.isReadOnly() && !field.isChecked()) {
        const name = field.getName();
        matches.push({ name, value: "Check box", checkbox: true });
        if (approved?.includes(name)) field.check();
      }
      continue;
    }
    if (
      !(field instanceof PDFTextField) ||
      field.isReadOnly() ||
      field.isPassword() ||
      field.getText()
    )
      continue;
    const name = field.getName(),
      key = fieldKey(name.split(".").pop()!);
    const value = key && profile[key]?.trim();
    if (!value || value.length > (field.getMaxLength() ?? Infinity)) continue;
    matches.push({ name, value });
    if (approved?.includes(name)) field.setText(value);
  }
  return { matches, data: approved?.length ? await pdf.save() : undefined };
}

export type Leaf = { id: string; index: number; rotation: number };
export async function organize(
  plan: Leaf[],
  read: (id: string) => Promise<Uint8Array>,
) {
  if (!plan.length) throw Error("Keep at least one page.");
  const output = await PDFDocument.create();
  const order = Array.from(new Set(plan.map((p) => p.id)));
  if (order.length > 20) throw Error("Choose 1–20 PDFs.");
  const copied = new Map<number, ReturnType<PDFDocument["getPage"]>>();
  for (const id of order) {
    const src = await PDFDocument.load(await read(id));
    const selected = plan
      .map((p, i) => ({ ...p, i }))
      .filter((p) => p.id === id);
    const pages = await output.copyPages(
      src,
      selected.map((p) => p.index),
    );
    pages.forEach((page, i) => {
      page.setRotation(
        degrees((page.getRotation().angle + selected[i].rotation) % 360),
      );
      copied.set(selected[i].i, page);
    });
  }
  plan.forEach((_, i) => output.addPage(copied.get(i)!));
  return output.save();
}
export async function rasterCopy(
  sizes: Size[],
  raster: (index: number) => Promise<Uint8Array>,
  png = false,
) {
  if (!sizes.length) throw Error("No pages to process.");
  const out = await PDFDocument.create();
  for (const [i, size] of sizes.entries()) {
    const data = await raster(i);
    const image = png ? await out.embedPng(data) : await out.embedJpg(data);
    // Flush each decoded PNG before processing the next page.
    await image.embed();
    out
      .addPage([size.width, size.height])
      .drawImage(image, { ...size, x: 0, y: 0 });
  }
  return out.save();
}
export function blackout(
  bytes: Uint8Array,
  size: Size,
  areas: NormalizedRect[],
) {
  const { width, height } = size;
  if (bytes.length !== width * height * 4)
    throw Error("Unexpected raster size.");
  for (const area of areas) {
    const b = screenRect(area, size);
    if (
      ![b.left, b.top, b.width, b.height].every(Number.isFinite) ||
      b.left < 0 ||
      b.top < 0 ||
      b.width <= 0 ||
      b.height <= 0 ||
      b.left + b.width > width + 0.001 ||
      b.top + b.height > height + 0.001
    )
      throw Error("Invalid redaction area.");
    const right = Math.min(width, Math.ceil(b.left + b.width) + 1);
    for (
      let y = Math.max(0, Math.floor(b.top) - 1);
      y < Math.min(height, Math.ceil(b.top + b.height) + 1);
      y++
    ) {
      for (let x = Math.max(0, Math.floor(b.left) - 1); x < right; x++) {
        const offset = (y * width + x) * 4;
        bytes[offset] = bytes[offset + 1] = bytes[offset + 2] = 0;
        bytes[offset + 3] = 255;
      }
    }
  }
  return bytes;
}

export function saveIndex(
  db: Database,
  id: string,
  uri: string,
  pages: string[],
) {
  db.execSync("BEGIN IMMEDIATE");
  try {
    if (
      !db.getFirstSync(
        "SELECT id FROM documents WHERE id=? AND file_uri=?",
        id,
        uri,
      )
    )
      throw Error("This file has changed. Reopen it to scan again.");
    db.runSync("DELETE FROM ocr_pages WHERE document_id=?", id);
    pages.forEach((text, index) =>
      db.runSync("INSERT INTO ocr_pages VALUES(?,?,?)", id, index + 1, text),
    );
    db.execSync("COMMIT");
  } catch (e) {
    db.execSync("ROLLBACK");
    throw e;
  }
}
export async function pageSizes(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes);
  return pdf
    .getPages()
    .map((page) =>
      displaySize({ ...page.getCropBox(), rotation: page.getRotation().angle }),
    );
}
