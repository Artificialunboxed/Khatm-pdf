import { canSaveMark, freeMarks, promotionDue } from "@/engines/access";
import { qrPixels } from "@/engines/qr";
import type { Stamp } from "@/db/queries";
const sign = { type: "signature" } as Stamp,
  stamp = { type: "company_stamp" } as Stamp;
test("one signature or name plus one stamp, unlimited with Pro", () => {
  expect(canSaveMark(false, [sign], "handwritten_name")).toBe(false);
  expect(canSaveMark(false, [sign], "company_stamp")).toBe(true);
  expect(canSaveMark(false, [stamp], "company_stamp")).toBe(false);
  expect(canSaveMark(true, [stamp], "company_stamp")).toBe(true);
  expect(freeMarks([sign, sign, stamp], false)).toEqual([sign, stamp]);
});
test("promotion repeats per ten and never blocks files or appears for paid users", () => {
  expect(promotionDue(false, 9, 0)).toBe(false);
  expect(promotionDue(false, 10, 0)).toBe(true);
  expect(promotionDue(false, 19, 10)).toBe(false);
  expect(promotionDue(false, 110, 100)).toBe(true);
  expect(promotionDue(true, 110, 0)).toBe(false);
});
test("QR code supports UTF-8 with a four-module white border", () => {
  const { pixels, size } = qrPixels("ختم");
  expect(pixels.slice(0, size * 32 * 4).every((v) => v === 255)).toBe(true);
  expect(pixels[(32 * size + 32) * 4]).toBe(0);
  expect(() => qrPixels("")).toThrow();
  expect(() => qrPixels("x".repeat(513))).toThrow();
});
test("language selection switches the main routes and pricing to Arabic", () => {
  const { tr, loadLanguage } =
    jest.requireActual<typeof import("@/theme/locale")>("@/theme/locale");
  loadLanguage("ar");
  expect(
    ["Quick Edit", "Edit", "Folder", "Vault", "View Pro plans"].map(tr),
  ).toEqual(["تعديل سريع", "تحرير", "المجلد", "الخزنة", "عرض خطط برو"]);
  loadLanguage("en");
  expect(tr("Edit")).toBe("Edit");
});
