import { requireNativeModule } from "expo";
export function nativePdf() {
  return requireNativeModule<{
    deviceLanguage: () => string;
    lines: (
      uri: string,
    ) => Promise<Omit<import("./intelligence").Line, "pageIndex">[]>;
    recognize: (uri: string) => Promise<string>;
    receive: (uri: string, target: string) => Promise<void>;
    render: (
      uri: string,
      index: number,
      target: string,
      jpg: boolean,
      edge: number,
      quality: number,
    ) => Promise<void>;
    text: (uri: string, limit: number) => Promise<string>;
  }>("VellumPdf");
}
export async function extract(uri: string, limit = 2147483647) {
  const text = (await nativePdf().text(uri, limit)).trim().slice(0, limit);
  if (!text) throw Error("No selectable text found. This PDF may be scanned.");
  return text;
}
