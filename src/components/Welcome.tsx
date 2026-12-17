import { tr } from "@/theme/locale";
import { router } from "expo-router";
import { GlassIcon } from "./Launch";
import { useState } from "react";
import { Modal, Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScanLine, Signature, ShieldCheck } from "lucide-react-native";
import { records } from "@/db/queries";
import { useColors } from "@/theme/tokens";
import { Brand } from "./Brand";
import { Page, usePaper } from "./Paper";
import { Action } from "./Controls";
const slides = [
  [
    ScanLine,
    "Sign it. Stamp it. Done.",
    "Scan a receipt or import a document. Recognize text offline to find it again in Folder.",
  ],
  [
    Signature,
    "Your signature, ready.",
    "Draw or upload a signature and create your default stamp. You can change both in Edit.",
  ],
  [
    ShieldCheck,
    "Keep private work private.",
    "Lock a PDF in Vault. For a copy you can safely share, use Permanent redaction in Tools and review the result.",
  ],
] as const;
export function Welcome() {
  const c = useColors();
  const styles = usePaper();
  const db = useSQLiteContext(),
    prefs = records(db);
  const [index, go] = useState(() =>
    prefs.setting("intro") ||
    prefs.assets().length ||
    db.getFirstSync("SELECT 1 FROM edit_history LIMIT 1")
      ? 3
      : 0,
  );
  function finish() {
    prefs.set("intro", "done");
    go(3);
  }
  if (index >= slides.length) return null;
  const [Icon, title, body] = slides[index];
  return (
    <Modal visible onRequestClose={finish}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bgCanvas }}>
        <Page>
          <View style={styles.head}>
            <Brand />
            <Action quiet label="Skip" onPress={finish} />
          </View>
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              gap: 24,
              paddingVertical: 16,
            }}
          >
            {index === 0 ? (
              <GlassIcon />
            ) : (
              <View
                style={{
                  backgroundColor: c.accentSoft,
                  borderRadius: 48,
                  width: 96,
                  height: 96,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon color={c.accent} size={46} strokeWidth={1.4} />
              </View>
            )}
            <Text style={styles.title}>{tr(title)}</Text>
            <Text style={styles.body}>{tr(body)}</Text>
          </View>
          {index === 0 && (
            <>
              <Action
                label="Create or upload signature"
                onPress={() => {
                  finish();
                  router.navigate({
                    pathname: "/insert",
                    params: { setup: "signature" },
                  });
                }}
              />
              <Action
                label="Create or upload stamp"
                onPress={() => {
                  finish();
                  router.navigate({
                    pathname: "/insert",
                    params: { setup: "stamp" },
                  });
                }}
              />
            </>
          )}
          <Text style={styles.meta}>
            {index + 1}
            {tr("/ 3 · No account required")}
          </Text>
          <Action
            primary
            label={index === 2 ? "Get started" : "Continue"}
            onPress={() => (index === 2 ? finish() : go(index + 1))}
          />
          {index > 0 && (
            <Action quiet label="Back" onPress={() => go(index - 1)} />
          )}
        </Page>
      </SafeAreaView>
    </Modal>
  );
}
