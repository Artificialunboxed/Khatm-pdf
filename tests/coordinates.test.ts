import {
  toPdfLibCoords,
  transform,
  pdfPlacement,
  screenRect,
} from "@/utils/coordinates";
const rect = {
  pageIndex: 0,
  xRatio: 0.125,
  yRatio: 0.25,
  wRatio: 0.5,
  hRatio: 0.125,
};
test.each([
  [0, 600, 800, 75, 500, 300, 100],
  [1, 800, 600, 100, 375, 400, 75],
  [2, 400, 400, 50, 250, 200, 50],
])(
  "maps page %i using its own dimensions",
  (pageIndex, width, height, x, y, w, h) => {
    expect(toPdfLibCoords({ ...rect, pageIndex }, width, height)).toEqual({
      x,
      y,
      width: w,
      height: h,
    });
  },
);
test("rotated crop origin and dimensions", () => {
  expect(
    pdfPlacement(rect, { x: 10, y: 20, width: 600, height: 800, rotation: 90 }),
  ).toEqual({ x: 235, y: 120, width: 400, height: 75 });
});
test("clamps drag and resize to page bounds", () => {
  const size = { width: 400, height: 800 };
  const moved = transform(rect, size, -200, 1000, false);
  expect(screenRect(moved, size)).toEqual({
    left: 0,
    top: 700,
    width: 200,
    height: 100,
  });
  expect(transform(moved, size, 800, 800, true)).toMatchObject({
    wRatio: 1,
    hRatio: 0.125,
  });
});

test("out-of-page ratios clamp to the visible area", () => {
  expect(
    toPdfLibCoords(
      { ...rect, xRatio: -1, wRatio: 1.1, yRatio: 0.5, hRatio: 0.9 },
      600,
      800,
    ),
  ).toEqual({ x: 0, y: 0, width: 600, height: 400 });
});
