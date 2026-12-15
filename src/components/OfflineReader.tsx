/* eslint-disable @typescript-eslint/no-require-imports -- Metro static binary assets are loaded only for explicit language selection. */
import { useRef, useState, useEffect } from "react";
import { View } from "react-native";
import { Asset } from "expo-asset";
import { File } from "expo-file-system";
import WebView from "react-native-webview";

export const languages = ["Automatic", "العربية", "हिन्दी", "Español"] as const;
export type Language = (typeof languages)[number];
const packs = {
  العربية: () => require("../../assets/ocr/ara.bin"),
  हिन्दी: () => require("../../assets/ocr/hin.bin"),
  Español: () => require("../../assets/ocr/spa.bin"),
};
async function bundled(module: number) {
  const asset = await Asset.fromModule(module).downloadAsync();
  if (!asset.localUri) throw Error("OCR resources unavailable.");
  return new File(asset.localUri);
}
type Job = {
  file: File;
  language: keyof typeof packs;
  resolve: (s: string) => void;
  reject: (e: Error) => void;
};
export function useReader() {
  const [job, setJob] = useState<Job>();
  function read(file: File, language: keyof typeof packs) {
    return new Promise<string>((resolve, reject) =>
      setJob({ file, language, resolve, reject }),
    ).finally(() => setJob(undefined));
  }
  return { read, worker: job ? <Reader key={job.file.uri} job={job} /> : null };
}
// Only trusted bundled code runs here. CSP disables network access and image data stays in the WASM filesystem.
function Reader({ job }: { job: Job }) {
  const ref = useRef<WebView>(null);
  const [source, set] = useState<{ html: string }>();
  useEffect(() => {
    const fail = () =>
      job.reject(
        Error("Offline reader unavailable. Try a clearer or smaller page."),
      );
    const timer = setTimeout(fail, 120000);
    async function prepare() {
      const engine = await (
        await bundled(require("../../assets/ocr/core.bin"))
      ).text();
      const data = await (await bundled(packs[job.language]())).base64();
      const html =
        "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'\"><script>" +
        engine +
        "\n" +
        `
 const bytes=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
 const post=s=>window.ReactNativeWebView.postMessage(JSON.stringify(s));
 let input="";
 async function run(){
 try{
 const t=await TesseractCore(),api=new t.TessBaseAPI();
 t.FS.writeFile('/local.traineddata',bytes("${data}"));
 if(api.Init('/','local',1))throw Error();
 t.FS.writeFile('/input',bytes(input));input="";
 if(api.SetImageFile(1,0))throw Error();
 const text=api.GetUTF8Text();api.End();t.destroy(api);post({text});
 }catch{post({error:true})}}
 </script>`;
      set({ html });
    }
    prepare().catch(fail);
    return () => {
      clearTimeout(timer);
      job.reject(Error("OCR cancelled."));
    };
  }, [job]);
  return source ? (
    <View
      style={{ width: 1, height: 1, position: "absolute", opacity: 0 }}
      pointerEvents="none"
    >
      <WebView
        ref={ref}
        source={source}
        originWhitelist={["*"]}
        allowFileAccess={false}
        domStorageEnabled={false}
        incognito
        onShouldStartLoadWithRequest={(r) =>
          r.url === "about:blank" || r.url.startsWith("data:text/html")
        }
        onLoadEnd={async () => {
          try {
            const raw = await job.file.base64();
            for (let i = 0; i < raw.length; i += 96000)
              ref.current?.injectJavaScript(
                "input+='" + raw.slice(i, i + 96000) + "';true;",
              );
            ref.current?.injectJavaScript("run();true;");
          } catch {
            job.reject(Error("Unreadable page."));
          }
        }}
        onMessage={(e) => {
          try {
            const { text } = JSON.parse(e.nativeEvent.data);
            if (typeof text !== "string") throw Error();
            job.resolve(text);
          } catch {
            job.reject(Error("Text recognition failed."));
          }
        }}
      />
    </View>
  ) : null;
}
