import { tr } from "@/theme/locale";
import { useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useAppStore } from "@/store/useAppStore";
import { external, review } from "@/engines/aiBridge";
import type { Document } from "@/db/queries";
import { Action } from "./Controls";
import { usePaper } from "./Paper";

export function Review({ doc, close }: { doc: Document; close: () => void }) {
  const styles = usePaper();
  const db = useSQLiteContext(),
    pro = useAppStore((v) => v.pro);
  const [message, setMessage] = useState("");
  return (
    <>
      <Text style={styles.heading}>{tr("Review before signing")}</Text>
      <Text style={styles.body}>
        {tr(
          "External AI copies a prompt and opens your share sheet. Pick an assistant and paste the prompt with the PDF.",
        )}
      </Text>
      <Action
        label="External AI · Gemini or another app"
        onPress={() => external(db, doc)}
      />
      <Text style={styles.body}>
        {tr(
          "In-app review sends up to 25,000 characters of selectable text, including covered content, to the configured service.",
        )}
      </Text>
      <Action
        primary
        label="In-App AI Review · Pro"
        onPress={async () => {
          if (!pro) {
            close();
            router.push("/paywall");
            return;
          }
          try {
            setMessage(await review(db, doc));
          } catch (e) {
            setMessage(
              e instanceof Error ? e.message : "Offline. Use External AI.",
            );
          }
        }}
      />
      {!!message && (
        <Text selectable style={styles.body}>
          {message}
        </Text>
      )}
    </>
  );
}
