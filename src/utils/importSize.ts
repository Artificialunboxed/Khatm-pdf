// Entire documents cross the JS bridge before PDF inspection.
export function checkImportSize(size: number) {
  if (size > 100 * 1024 * 1024) throw Error("Choose a PDF of 100 MiB or less.");
}
