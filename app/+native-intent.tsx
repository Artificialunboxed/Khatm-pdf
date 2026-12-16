import { shortcutDestination } from "@/utils/shortcut";
export function redirectSystemPath({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) {
  // The import handler consumes file intents separately. Reject malformed
  // escapes before the router's permissive query decoder can retry them.
  if (!path || path.length > 2048 || /^(content|file):/i.test(path)) return "/";
  if (path.endsWith("://expo-sharing") || path === "/expo-sharing") return "/";
  // Warm shortcuts are handled once by the native URL listener in Incoming.
  const destination = shortcutDestination(path);
  if (destination) return initial ? destination : null;
  try {
    const decoded = decodeURIComponent(path);
    if (
      [...decoded].some(
        (c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127,
      ) ||
      decoded.includes("%")
    )
      return "/";
    return path;
  } catch {
    return "/";
  }
}
