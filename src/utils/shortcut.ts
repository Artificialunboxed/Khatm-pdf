const destinations = {
  scan: "/scan",
  insert: "/insert",
  folder: "/folder",
} as const;
export function shortcutDestination(url: string) {
  const match = /^(?:khatmpdf|vellum):\/{2,3}(scan|insert|folder)\/?$/i.exec(url);
  return match
    ? destinations[match[1].toLowerCase() as keyof typeof destinations]
    : undefined;
}
