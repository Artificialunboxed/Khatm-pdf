import { PDFDocument } from "pdf-lib";
import {
  fieldKey,
  fillForm,
  organize,
  blackout,
  pageSizes,
  rasterCopy,
} from "@/engines/documentTools";
import { pack, unpack } from "@/engines/archive";
import { concatBytes, utf8ToBytes } from "@noble/hashes/utils";
import { toByteArray } from "base64-js";

test("form preview excludes existing, password, and unknown fields and fills only approved names", async () => {
  const doc = await PDFDocument.create(),
    page = doc.addPage(),
    form = doc.getForm();
  for (const name of [
    "fullName",
    "company_name",
    "email",
    "Phone",
    "birth date",
  ])
    form.createTextField(name).addToPage(page);
  form.getTextField("email").setText("existing");
  form.getTextField("Phone").enablePassword();
  const bytes = await doc.save(),
    profile = {
      Name: "Anna",
      Company: "A",
      Email: "B",
      Phone: "1234",
      Date: "today",
    };
  const preview = await fillForm(bytes, profile);
  expect(preview.data).toBeUndefined();
  expect(preview.matches.map((m) => m.name)).toEqual([
    "fullName",
    "company_name",
  ]);
  const { data } = await fillForm(bytes, profile, ["fullName"]);
  const filled = (await PDFDocument.load(data!)).getForm();
  expect(filled.getTextField("fullName").getText()).toBe("Anna");
  expect(filled.getTextField("company_name").getText()).toBeUndefined();
  expect(filled.getTextField("email").getText()).toBe("existing");
});
test("merge selected pages in order with rotation", async () => {
  const source = await PDFDocument.create();
  source.addPage([100, 200]);
  source.addPage([300, 400]);
  const other = await PDFDocument.create();
  other.addPage([50, 90]);
  const bytes = await organize(
    [
      { id: "a", index: 1, rotation: 90 },
      { id: "b", index: 0, rotation: 0 },
    ],
    (id) => (id === "a" ? source : other).save(),
  );
  expect(await pageSizes(bytes)).toEqual([
    { width: 400, height: 300 },
    { width: 50, height: 90 },
  ]);
  await expect(organize([], () => source.save())).rejects.toThrow();
});
test("mask replaces RGBA bytes, pads edges, and rejects invalid rectangles", () => {
  const size = { width: 10, height: 10 },
    area = { pageIndex: 0, xRatio: 0.2, yRatio: 0.2, wRatio: 0.3, hRatio: 0.3 };
  const pixels = blackout(new Uint8Array(400).fill(128), size, [area]);
  expect([...pixels.slice(44, 48)]).toEqual([0, 0, 0, 255]);
  expect([...pixels.slice(176, 180)]).toEqual([0, 0, 0, 255]);
  expect(pixels[0]).toBe(128);
  expect(() => blackout(pixels, size, [{ ...area, xRatio: 0.99 }])).toThrow();
});
test("fresh raster PDF contains image resources and no fonts or interactive fields", async () => {
  const png = toByteArray(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  );
  const out = await rasterCopy(
    [{ width: 100, height: 120 }],
    async () => png,
    true,
  );
  const doc = await PDFDocument.load(out);
  expect(doc.getForm().getFields()).toHaveLength(0);
  expect(doc.getPage(0).node.Resources()?.toString()).toContain("Image");
  expect(doc.getPage(0).node.Resources()?.toString()).not.toContain(
    "Helvetica",
  );
});
test("archive authenticates all files before restore, rejects wrong passphrase and tampering", async () => {
  const pass = "a long secret phrase",
    chunks: Uint8Array[] = [];
  const entry = { title: "private contract.pdf", pinned: true, size: 4 };
  await pack(
    pass,
    new Uint8Array(32),
    [entry, entry],
    async () => utf8ToBytes("data"),
    (b) => chunks.push(b),
  );
  const archive = concatBytes(...chunks);
  expect(Buffer.from(archive).includes(entry.title)).toBe(false);
  const save = jest.fn(async () => {});
  function restore(password: string) {
    let pos = 0;
    return unpack(
      password,
      archive.length,
      (n) => archive.slice(pos, (pos += n)),
      () => {
        pos = 0;
      },
      save,
    );
  }
  await restore(pass);
  expect(save).toHaveBeenCalledTimes(2);
  save.mockClear();
  await expect(restore(pass + "x")).rejects.toThrow();
  archive[archive.length - 1] ^= 1;
  await expect(restore(pass)).rejects.toThrow();
  expect(save).not.toHaveBeenCalled();
}, 90000);
test("PDF checkbox consent requires explicit approval and skips locked fields", async () => {
  const pdf = await PDFDocument.create(),
    page = pdf.addPage(),
    form = pdf.getForm();
  for (const key of ["consent", "locked", "checked"])
    form.createCheckBox(key).addToPage(page);
  form.getCheckBox("locked").enableReadOnly();
  form.getCheckBox("checked").check();
  const bytes = await pdf.save();
  expect((await fillForm(bytes, {})).matches).toEqual([
    { name: "consent", value: "Check box", checkbox: true },
  ]);
  const { data } = await fillForm(bytes, {}, ["consent", "locked"]);
  const result = (await PDFDocument.load(data!)).getForm();
  expect(result.getCheckBox("consent").isChecked()).toBe(true);
  expect(result.getCheckBox("locked").isChecked()).toBe(false);
});

test.each([
  ["Correo electrónico:", "Email"],
  ["اسم الشركة", "Company"],
  ["पूरा नाम", "Name"],
  ["fecha de nacimiento", undefined],
  ["出生 Date", undefined],
])("recognizes only unambiguous profile labels: %s", (label, key) => {
  expect(fieldKey(label!)).toBe(key);
});

test("rejects 21 sources before any PDF reads", async () => {
  const read = jest.fn();
  await expect(organize(Array.from({length: 21}, (_, i) => ({
    id: String(i), index: 0, rotation: 0
  })), read)).rejects.toThrow();
  expect(read).not.toHaveBeenCalled();
});
