export type Size = { width: number; height: number };
export interface NormalizedRect {
  pageIndex: number;
  rotationDeg?: number;
  xRatio: number;
  yRatio: number;
  wRatio: number;
  hRatio: number;
}
export type PageBox = Size & { x: number; y: number; rotation: number };

export function displaySize({ width, height, rotation }: PageBox) {
  return rotation % 180 === 0
    ? { width, height }
    : { width: height, height: width };
}

export function fit(page: Size, viewport: Size): Size {
  const scale = Math.min(
    viewport.width / page.width,
    viewport.height / page.height,
  );
  return { width: page.width * scale, height: page.height * scale };
}

export function screenRect(r: NormalizedRect, s: Size) {
  return {
    left: r.xRatio * s.width,
    top: r.yRatio * s.height,
    width: r.wRatio * s.width,
    height: r.hRatio * s.height,
  };
}

export function toPdfLibCoords(
  r: NormalizedRect,
  width: number,
  height: number,
) {
  const xRatio = clamp(r.xRatio, 0, 1),
    yRatio = clamp(r.yRatio, 0, 1);
  const box = screenRect(
    {
      ...r,
      xRatio,
      yRatio,
      wRatio: clamp(r.wRatio, 0, 1 - xRatio),
      hRatio: clamp(r.hRatio, 0, 1 - yRatio),
    },
    { width, height },
  );
  return {
    x: box.left,
    y: height - box.top - box.height,
    width: box.width,
    height: box.height,
  };
}

// Anchor the displayed lower left in unrotated PDF user space.
export function pdfPlacement(r: NormalizedRect, page: PageBox) {
  const size = displaySize(page);
  const b = toPdfLibCoords(r, size.width, size.height);
  const { x, y, width, height, rotation } = page;
  switch (rotation) {
    case 0:
      return { ...b, x: x + b.x, y: y + b.y };
    case 90:
      return { ...b, x: x + width - b.y, y: y + b.x };
    case 180:
      return { ...b, x: x + width - b.x, y: y + height - b.y };
    case 270:
      return { ...b, x: x + b.y, y: y + height - b.x };
    default:
      throw Error("Unsupported page rotation");
  }
}

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
export function transform(
  r: NormalizedRect,
  size: Size,
  dx: number,
  dy: number,
  resize: boolean,
) {
  const u = dx / size.width,
    v = dy / size.height;
  return resize
    ? {
        ...r,
        wRatio: clamp(r.wRatio + u, 0.06, 1 - r.xRatio),
        hRatio: clamp(r.hRatio + v, 0.025, 1 - r.yRatio),
      }
    : {
        ...r,
        xRatio: clamp(r.xRatio + u, 0, 1 - r.wRatio),
        yRatio: clamp(r.yRatio + v, 0, 1 - r.hRatio),
      };
}

export function fontPixels(points: number, page: Size, view: Size) {
  return (points / page.height) * view.height;
}

export function zoomOffset(
  page: Size,
  viewport: Size,
  zoom: number,
  x: number,
  y: number,
) {
  const maxX = Math.max(0, (page.width * zoom - viewport.width) / 2);
  const maxY = Math.max(0, (page.height * zoom - viewport.height) / 2);
  return { x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
}

// Fit ink without stretching and rotate about its center, as React Native does.
export function imagePlacement(
  rect: NormalizedRect,
  page: PageBox,
  image: Size,
) {
  const b = pdfPlacement(rect, page);
  const size = fit(image, b);
  const radians = (angle: number) => (angle * Math.PI) / 180;
  const base = radians(page.rotation),
    angle = radians(page.rotation - (rect.rotationDeg ?? 0));
  return {
    ...size,
    x:
      b.x +
      (b.width * Math.cos(base) -
        b.height * Math.sin(base) -
        size.width * Math.cos(angle) +
        size.height * Math.sin(angle)) /
        2,
    y:
      b.y +
      (b.width * Math.sin(base) +
        b.height * Math.cos(base) -
        size.width * Math.sin(angle) -
        size.height * Math.cos(angle)) /
        2,
    rotation: page.rotation - (rect.rotationDeg ?? 0),
  };
}
