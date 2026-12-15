import { press, tilt } from "@/engines/inkRealism";
test("knockout, calibrated ink alpha and seeded tilt", () => {
  const data = Uint8Array.of(255, 255, 255, 255, 20, 29, 52, 255);
  expect(press(data, "Crisp", "a")[3]).toBe(0);
  expect(data[7]).toBe(245);
  expect(tilt("a")).toBe(tilt("a"));
  expect(tilt("a")).not.toBe(tilt("b"));
  expect(Math.abs(tilt("b"))).toBeLessThanOrEqual(1.2);
});
