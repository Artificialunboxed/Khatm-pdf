import type { Stamp } from "@/db/queries";
export function canSaveMark(
  pro: boolean,
  assets: Stamp[],
  type: Stamp["type"],
) {
  return (
    pro ||
    !assets.some(
      (a) => (a.type === "company_stamp") === (type === "company_stamp"),
    )
  );
}
export function freeMarks(assets: Stamp[], pro: boolean) {
  if (pro) return assets;
  return assets.filter((a, i) =>
    canSaveMark(false, assets.slice(0, i), a.type),
  );
}
export function promotionDue(pro: boolean, count: number, dismissed: number) {
  return (
    !pro && count >= 10 && Math.floor(count / 10) > Math.floor(dismissed / 10)
  );
}
