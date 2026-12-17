import { tr } from "@/theme/locale";
import { useRef, useState, useEffect } from "react";
import { View, Text, Alert } from "react-native";
import WebView from "react-native-webview";
import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";
import { getDocumentAsync } from "expo-document-picker";
import { randomUUID } from "expo-crypto";
import { toByteArray } from "base64-js";
import { useSQLiteContext } from "expo-sqlite";
import { Action, Field } from "./Controls";
import { usePaper } from "./Paper";
import { local, shareFiles } from "@/db/files";
import type { Document } from "@/db/queries";
import { record } from "@/db/editor";
type Job = { html: string; payload: string; sign: boolean };
export function Protect({ doc }: { doc: Document }) {
  const styles = usePaper();
  const db = useSQLiteContext(),
    [password, enter] = useState(""),
    [confirm, repeat] = useState(""),
    [job, set] = useState<Job>();
  const ref = useRef<WebView>(null),
    output = useRef(""),
    sent = useRef(false);
  useEffect(() => {
    if (job) {
      const t = setTimeout(() => {
        set(undefined);
        output.current = "";
        Alert.alert(tr("Export timed out"));
      }, 120000);
      return () => clearTimeout(t);
    }
  }, [job]);
  async function start(sign: boolean) {
    const src = local(doc);
    if (src.size > 25000000)
      throw Error("Compress large files to under 25 MB before secure export.");
    let key: string | undefined;
    if (sign) {
      const choice = await getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });
      if (choice.canceled) return;
      const file = new File(choice.assets[0].uri);
      try {
        if (file.size > 2000000) throw Error("Choose a PKCS#12 certificate.");
        key = await file.base64();
      } finally {
        if (
          file.uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/") &&
          file.exists
        )
          file.delete();
      }
    }
    const asset = await Asset.fromModule(
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- static Metro asset
      require("../../assets/ocr/protect.bin"),
    ).downloadAsync();
    const code = await new File(asset.localUri!).text();
    const html =
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'\"><script>" +
      code +
      "\n</script>";
    const payload = JSON.stringify({ pdf: await src.base64(), key, password });
    sent.current = false;
    output.current = "";
    set({ html, payload, sign });
    enter("");
    repeat("");
  }
  if (!job)
    return (
      <>
        <Text style={styles.meta}>
          {tr(
            "Export a separate copy. Protect it with an opening password, or choose your own .p12 or .pfx certificate and enter its password to sign. Sign last. Subsequent edits can break digital signatures.",
          )}
        </Text>
        <Field
          secureTextEntry
          placeholder="Password"
          value={password}
          onChangeText={enter}
        />
        <Field
          secureTextEntry
          placeholder="Confirm for encryption"
          value={confirm}
          onChangeText={repeat}
        />
        <Action
          label="Export AES-256 PDF"
          disabled={password.length < 8 || password !== confirm}
          onPress={() => start(false)}
        />
        <Text style={styles.meta}>
          {tr(
            "Use at least eight characters for encryption. The certificate option uses only the first field and requires a device with Web Crypto support.",
          )}
        </Text>
        <Action label="Choose certificate & sign" onPress={() => start(true)} />
      </>
    );
  return (
    <>
      <Text style={styles.body}>
        {tr("Processing securely on this device…")}
      </Text>
      <Action
        quiet
        label="Cancel"
        onPress={() => {
          set(undefined);
          output.current = "";
        }}
      />
      <View pointerEvents="none" style={{ width: 1, height: 1, opacity: 0 }}>
        <WebView
          ref={ref}
          incognito
          domStorageEnabled={false}
          allowFileAccess={false}
          originWhitelist={["*"]}
          source={{ html: job.html, baseUrl: "https://localhost/" }}
          onShouldStartLoadWithRequest={(r) =>
            r.url === "about:blank" || r.url === "https://localhost/"
          }
          onLoadEnd={() => {
            if (sent.current) return;
            sent.current = true;
            for (let i = 0; i < job.payload.length; i += 64000)
              ref.current?.injectJavaScript(
                "window.receive(" +
                  JSON.stringify(job.payload.slice(i, i + 64000)) +
                  ");true;",
              );
            ref.current?.injectJavaScript("window.receive(null);true;");
          }}
          onMessage={async (e) => {
            try {
              const m = JSON.parse(e.nativeEvent.data);
              if (m.part) {
                output.current += m.part;
                return;
              }
              if (!m.done || !output.current) throw Error();
              const file = new File(
                Paths.cache,
                "Khatm-export-" + randomUUID() + ".pdf",
              );
              file.create();
              file.write(toByteArray(output.current));
              output.current = "";
              set(undefined);
              record(db, doc, job.sign ? "CERTIFICATE_SIGN" : "ENCRYPT");
              await shareFiles(db, [doc], [file]);
            } catch {
              output.current = "";
              set(undefined);
              Alert.alert(
                tr("Secure export failed"),
                tr(
                  "Check your password, file, certificate and device support.",
                ),
              );
            }
          }}
        />
      </View>
    </>
  );
}
