import { useState } from "react";
import { Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { useSQLiteContext } from "expo-sqlite";
import { router } from "expo-router";
import { records, library } from "@/db/queries";
import { useAppStore } from "@/store/useAppStore";
import { Page, styles } from "@/components/Paper";
import { Action, Field } from "@/components/Controls";
import { colors } from "@/theme/tokens";
export default function History() {
  const db = useSQLiteContext(),
    pro = useAppStore((v) => v.pro);
  const [query, setQuery] = useState("");
  const events = records(db).history();
  const ids = new Set(
    library(db)
      .list()
      .map((d) => d.id),
  );
  return (
    <Page>
      <Field
        placeholder="Search history"
        value={query}
        onChangeText={setQuery}
      />
      <Action
        label="Export full history"
        onPress={async () => {
          if (!pro) return router.push("/paywall");
          const file = new File(Paths.cache, "vellum-history.json");
          file.create({ overwrite: true });
          file.write(JSON.stringify(events, null, 2));
          await shareAsync(file.uri);
        }}
      />
      {!events.length && <Text>No activity yet</Text>}
      {events
        .filter((e) =>
          [e.action, e.document_title, e.details]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
        .map((e) => (
          <View key={e.id} style={styles.card}>
            <Text
              style={[
                styles.label,
                {
                  backgroundColor: colors.accentSoft,
                  borderRadius: 12,
                  padding: 8,
                  alignSelf: "flex-start",
                },
              ]}
            >
              {e.action}
            </Text>
            <Text style={styles.body}>{e.document_title}</Text>
            <Text>{new Date(e.created_at).toLocaleString()}</Text>
            {!!e.details && <Text>{e.details}</Text>}
            {!!e.document_id && ids.has(e.document_id) && (
              <Action
                label="Open PDF"
                onPress={() =>
                  router.push({
                    pathname: "/editor/[id]",
                    params: { id: e.document_id! },
                  })
                }
              />
            )}
          </View>
        ))}
    </Page>
  );
}
