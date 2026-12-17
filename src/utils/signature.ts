export type Point = { x: number; y: number };
export type Contact = {
  identifier: string | number;
  pageX: number;
  pageY: number;
  locationX: number;
  locationY: number;
};
export function startStroke(t: Contact) {
  return {
    id: t.identifier,
    offsetX: t.pageX - t.locationX,
    offsetY: t.pageY - t.locationY,
  };
}
// Child targets and their locationX/Y may change as the SVG redraws.
// The pad is stationary during the gesture. Use the original finger and origin.
export function padPoint(
  start: ReturnType<typeof startStroke>,
  touches: readonly Contact[],
  bounds: { width: number; height: number },
): Point | null {
  const t = touches.find((t) => t.identifier === start.id);
  if (!t) return null;
  const x = t.pageX - start.offsetX,
    y = t.pageY - start.offsetY;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 ||
    y < 0 ||
    x > bounds.width ||
    y > bounds.height
  )
    return null;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}
