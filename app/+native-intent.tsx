export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}) {
  return /^(content|file):\/\//i.test(path) ? "/" : path;
}
