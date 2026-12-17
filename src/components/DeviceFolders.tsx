import { checkImportSize } from "@/utils/importSize";
import { tr } from "@/theme/locale";
import { Directory, File } from "expo-file-system";
import { useState } from "react";
import { Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { router } from "expo-router";
import { persist } from "@/db/files";
import { Action, Field, Row } from "./Controls";
import { usePaper } from "./Paper";
export function DeviceFolders() {
  const styles = usePaper();
  const db = useSQLiteContext();
  const [stack, set] = useState<Directory[]>([]),
    [list, show] = useState<(Directory | File)[]>([]),
    [filter, search] = useState("");
  function browse(next: Directory[]) {
    const items =
      next
        .at(-1)
        ?.list()
        .filter((i) => i instanceof Directory || /\.pdf$/i.test(i.name)) || [];
    show(items.sort((a, b) => a.name.localeCompare(b.name)));
    set(next);
    search("");
  }
  const matches = list.filter((i) =>
    i.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <View style={{ gap: 8 }}>
      <Action
        label="Browse device folders"
        onPress={async () => {
          try {
            const directory = await Directory.pickDirectoryAsync();
            if (directory) browse([directory]);
          } catch (e) {
            if (!/cancel/i.test(String(e)))
              throw Error("Choose an accessible folder on your device.");
          }
        }}
      />
      {!!stack.length && (
        <View style={styles.card}>
          <Text style={styles.heading}>
            {stack.map((i) => i.name).join(" / ")}
          </Text>
          <Field
            placeholder="Filter files and folders"
            value={filter}
            onChangeText={search}
          />
          <Row>
            {stack.length > 1 && (
              <Action
                label="Parent folder"
                onPress={() => browse(stack.slice(0, -1))}
              />
            )}
            <Action label="Close" onPress={() => browse([])} />
          </Row>
          {!matches.length && (
            <Text style={styles.body}>
              {tr("No matching folders or PDFs.")}
            </Text>
          )}
          {matches.map((i) => (
            <Action
              key={i.uri}
              label={(i instanceof Directory ? "▸ " : "") + i.name}
              onPress={async () => {
                if (i instanceof Directory) return browse([...stack, i]);
                checkImportSize(i.size);
                const doc = await persist(
                  db,
                  i.name,
                  await i.bytes(),
                  "imported",
                  "IMPORT",
                );
                router.push({
                  pathname: "/editor/[id]",
                  params: { id: doc.id },
                });
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}
