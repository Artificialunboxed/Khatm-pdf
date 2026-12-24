import {pack, unpack} from "@/engines/archive";
import {concatBytes} from "@noble/hashes/utils";
import {PDFDocument} from "pdf-lib";
import { snapshotFilter } from "@/engines/snapshot";
test("snapshot sync skips exact repeats, keeps conflicts and ignores unrelated files", async () => {
  const bytes = Uint8Array.of(1, 2);
  const read = jest.fn(async () => bytes);
  const accept = snapshotFilter([
    {title: "Sample", file_size_bytes: 2},
    {title: "Other", file_size_bytes: 3},
  ], read);
  expect(await accept("Sample", Uint8Array.of(1, 2))).toBe(false);
  expect(await accept("Sample", Uint8Array.of(2, 1))).toBe(true);
  expect(await accept("Sample", Uint8Array.of(2, 1))).toBe(false);
  expect(await accept("Other", Uint8Array.of(1, 2))).toBe(true);
  expect(read).toHaveBeenCalledTimes(1);
  expect([...bytes]).toEqual([0, 0]);
});

test("an authenticated snapshot can be merged twice without duplicating changed versions", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage([200, 300]);
  const original = await pdf.save();
  pdf.addPage([300, 400]);
  const changed = await pdf.save();
  const local = [original];
  const chunks: Uint8Array[] = [];
  const password = "synthetic snapshot only";
  const title = "Receipt.pdf";
  await pack(password, new Uint8Array(32), [original, changed].map(data => ({
    title, size: data.length, pinned: false,
  })), async i => [original, changed][i], chunk => chunks.push(chunk));
  const archive = concatBytes(...chunks);
  async function sync() {
    let offset = 0;
    const accept = snapshotFilter(
      local.map(data => ({title, file_size_bytes: data.length, data})),
      async doc => doc.data.slice(),
    );
    await unpack(password, archive.length,
      n => archive.slice(offset, (offset += n)),
      () => { offset = 0; },
      async (entry, data) => {
        if (await accept(entry.title, data)) local.push(data.slice());
      });
  }
  await sync();
  await sync();
  expect(local).toEqual([original, changed]);
  expect((await PDFDocument.load(local[1])).getPageCount()).toBe(2);
}, 90000);
