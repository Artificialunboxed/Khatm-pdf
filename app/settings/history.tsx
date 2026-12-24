import { tr } from "@/theme/locale";
import { useState } from "react";
import { Text, View, Pressable } from "react-native";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { useSQLiteContext } from "expo-sqlite";
import { router } from "expo-router";
import { records, library } from "@/db/queries";
import { useAppStore } from "@/store/useAppStore";
import { Page, usePaper } from "@/components/Paper";
import { Action, Field } from "@/components/Controls";
import { ChevronRight, Download } from "lucide-react-native";
import { useColors } from "@/theme/tokens";
const labels: Record<string, string> = {
  SIGN: "Signed",
  STAMP: "Stamped",
  TEXT_ADD: "Text added",
  TEXT_REMOVE: "Text covered",
  TEXT_EDIT: "Text edited",
  DELETE_BLOCK: "Block removed",
  BATCH_SIGN: "Batch signed",
  SHARE: "Share sheet opened",
  VAULT_LOCK: "Moved to Vault",
  VAULT_WIPED: "Vault erased",
  VAULT_RESTORE: "Restored to Folder",
  IMPORT: "Imported",
  SAVE: "Saved",
  TEMPLATE_COPY: "Template copied",
  CONVERT: "Converted",
};
function describe(value: string | null) {
  if (!value) return "";
  try {
    const detail = JSON.parse(value);
    if (Number.isInteger(detail?.page)) return "Page " + detail.page;
  } catch {
    /* Older entries contain a plain description. */
  }
  return value;
}
export default function History() {
  const colors = useColors();
  const styles = usePaper();
  const db = useSQLiteContext(),
    pro = useAppStore((v) => v.pro);
  const [query, setQuery] = useState("");
  const events = records(db).history();
  const since = Date.now() - 30 * 86400000;
  const counts = { SAVE: 0, SCAN: 0, OCR: 0 };
  for (const { created_at, action } of events) {
    if (created_at >= since && Object.hasOwn(counts, action))
      counts[action as keyof typeof counts]++;
  }
  const ids = new Set(
    library(db)
      .list()
      .map((d) => d.id),
  );
  const shown = events.filter((e) =>
    [labels[e.action], e.action, e.document_title, describe(e.details)]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <Page>
      <Text style={styles.meta}>
        {tr("Last 30 days on this device")} · {tr("Saves")} {counts.SAVE} · {tr("Scans")} {counts.SCAN} · OCR {counts.OCR}
      </Text>
      <Field
        placeholder="Search history"
        value={query}
        onChangeText={setQuery}
      />
      <Action
        icon={Download}
        quiet
        label="Export full history"
        onPress={async () => {
          if (!pro) return router.push("/paywall");
          const file = new File(Paths.cache, "khatm-pdf-history.json");
          file.create({ overwrite: true });
          file.write(JSON.stringify(events, null, 2));
          await shareAsync(file.uri);
        }}
      />
      {!shown.length && (
        <Text style={styles.body}>
          {events.length ? tr("No matching activity") : tr("No activity yet")}
        </Text>
      )}
      <View>
        {shown.map((e) => {
          const openable = !!e.document_id && ids.has(e.document_id);
          const details = describe(e.details);
          return (
            <Pressable
              key={e.id}
              style={styles.row}
              disabled={!openable}
              accessibilityRole={openable ? "button" : "text"}
              onPress={() =>
                router.push({
                  pathname: "/editor/[id]",
                  params: { id: e.document_id! },
                })
              }
            >
              <View style={{ gap: 5, flex: 1 }}>
                <Text style={[styles.label, { color: colors.accent }]}>
                  {labels[e.action] ??
                    e.action.toLowerCase().replace(/_/g, " ")}
                </Text>
                <Text numberOfLines={2} style={styles.heading}>
                  {e.document_title}
                </Text>
                <Text style={styles.meta}>
                  {[details, new Date(e.created_at).toLocaleString()]
                    .filter(Boolean)
                    .join("  ·  ")}
                </Text>
              </View>
              {openable && (
                <ChevronRight size={18} color={colors.inkSecondary} />
              )}
            </Pressable>
          );
        })}
      </View>
    </Page>
  );
}
