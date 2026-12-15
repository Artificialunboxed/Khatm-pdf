import { Action, Row } from "./Controls";
import { useAppStore } from "@/store/useAppStore";
import { local, persist, shareFiles } from "@/db/files";
import { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
  StyleSheet,
} from "react-native";
import { router, Link, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  Bookmark,
  FileText,
  FolderOpen,
  Plus,
  Search,
  ArrowDownAZ,
} from "lucide-react-native";
import { library, type Document } from "@/db/queries";
import { importPdf } from "@/db/importPdf";
import { colors as c, radius, space as s, type } from "@/theme/tokens";
import { Empty, Page, styles } from "./Paper";

export default function Library({ quick = false }: { quick?: boolean }) {
  const db = useSQLiteContext();
  const docs = useAppStore((v) => v.docs).filter((d) => !quick || d.is_pinned);
  const pro = useAppStore((v) => v.pro);
  const [menu, setMenu] = useState("");
  const [filter, setFilter] = useState("All");
  function open(doc: Document) {
    router.push({ pathname: "/editor/[id]", params: { id: doc.id } });
  }
  async function copy(doc: Document) {
    if (!pro) return router.push("/paywall");
    const copy = await persist(
      db,
      "Copy · " + doc.title,
      await local(doc).bytes(),
      "template_copy",
      "TEMPLATE_COPY",
      false,
      doc.page_count,
    );
    refresh();
    open(copy);
  }

  const [query, setQuery] = useState("");
  const [alpha, setAlpha] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const refresh = useCallback(() => {
    try {
      useAppStore.setState({ docs: library(db).list() });
    } catch {
      setError("Could not read your library.");
    }
  }, [db]);
  useFocusEffect(refresh);
  async function pick() {
    setBusy(true);
    setError("");
    try {
      if (await importPdf(db, quick)) {
        setQuery("");
        refresh();
      }
    } catch {
      setError(
        "Could not import this file. Choose a readable PDF and check available storage.",
      );
    } finally {
      setBusy(false);
    }
  }
  function toggle(doc: Document) {
    setError("");
    try {
      library(db).pin(doc.id, !doc.is_pinned);
      refresh();
    } catch {
      setError("Could not update Quick View. Try again.");
    }
  }
  const shown = docs
    .filter(
      (d) =>
        quick ||
        filter === "All" ||
        (filter === "Signed" && d.is_signed) ||
        (filter === "Converted" && d.source_type === "converted") ||
        (filter === "Recent" && Date.now() - d.updated_at < 7 * 86400000),
    )
    .filter((doc) =>
      doc.title.toLowerCase().includes(query.trim().toLowerCase()),
    );
  if (alpha) shown.sort((a, b) => a.title.localeCompare(b.title));
  return (
    <Page>
      {!docs.length &&
        (quick ? (
          <Empty icon={Bookmark} title="Pinned PDFs">
            Pin your daily forms, invoices, or contracts here for 1-tap access.
          </Empty>
        ) : (
          <Empty icon={FolderOpen} title="Your folder is empty">
            Import your first PDF to keep a copy on this device.
          </Empty>
        ))}
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={pick}
        style={({ pressed }) => [
          ui.button,
          { opacity: busy || pressed ? 0.7 : 1 },
        ]}
      >
        <Plus size={20} color={c.bgSurface} />
        <Text style={ui.action}>
          {busy
            ? "Importing…"
            : quick && !docs.length
              ? "Open Your First PDF"
              : "Import PDF"}
        </Text>
      </Pressable>
      <Action label="Convert to PDF" onPress={() => router.push("/convert")} />
      {!quick && !!docs.length && (
        <Row>
          {["All", "Signed", "Converted", "Recent"].map((f) => (
            <Action
              label={f}
              key={f}
              primary={filter === f}
              onPress={() => setFilter(f)}
            />
          ))}
        </Row>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Text>
      )}
      {!quick && docs.length > 0 && (
        <View style={styles.row}>
          <Search color={c.inkSecondary} size={20} />
          <TextInput
            accessibilityLabel="Search PDFs"
            placeholder="Search PDFs"
            placeholderTextColor={c.inkSecondary}
            style={ui.name}
            value={query}
            onChangeText={setQuery}
          />
          <Pressable
            accessibilityLabel="Sort by name"
            accessibilityState={{ selected: alpha }}
            hitSlop={10}
            onPress={() => setAlpha(!alpha)}
          >
            <ArrowDownAZ color={alpha ? c.accent : c.inkSecondary} />
          </Pressable>
        </View>
      )}
      {docs.length > 0 && (
        <View>
          {!shown.length && <Text style={styles.body}>No matching PDFs</Text>}
          {shown.map((doc) => (
            <View key={doc.id} style={[styles.card, { marginBottom: s.md }]}>
              <View style={styles.row}>
                <Link
                  href={{ pathname: "/editor/[id]", params: { id: doc.id } }}
                  asChild
                >
                  <Pressable style={ui.file}>
                    <FileText color={c.accent} />
                    <Text numberOfLines={2} style={ui.name}>
                      {doc.title}
                    </Text>
                  </Pressable>
                </Link>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    doc.is_pinned
                      ? "Unpin from Quick View"
                      : "Pin to Quick View"
                  }
                  hitSlop={10}
                  onPress={() => toggle(doc)}
                >
                  <Bookmark
                    color={c.accent}
                    fill={doc.is_pinned ? c.accent : "none"}
                  />
                </Pressable>
              </View>
              <Text style={styles.label}>
                {doc.page_count} pages ·{" "}
                {new Date(doc.updated_at).toLocaleString()}
              </Text>
              <Row>
                <Action label="Sign" onPress={() => open(doc)} />
                <Action label="Share" onPress={() => shareFiles(db, [doc])} />
                <Action
                  label="•••"
                  onPress={() => setMenu(menu === doc.id ? "" : doc.id)}
                />
              </Row>
              {menu === doc.id && (
                <>
                  <Action
                    label="Use as Blank Copy (Template)"
                    onPress={() => copy(doc)}
                  />
                  <Action
                    label={doc.is_pinned ? "Unpin" : "Pin"}
                    onPress={() => toggle(doc)}
                  />
                  <Action
                    label="Convert"
                    onPress={() =>
                      router.push({
                        pathname: "/convert",
                        params: { id: doc.id },
                      })
                    }
                  />
                  <Action
                    label="Move to Vault"
                    onPress={() =>
                      router.navigate({
                        pathname: "/vault",
                        params: { move: doc.id },
                      })
                    }
                  />
                  <Action
                    danger
                    label="Delete"
                    onPress={() =>
                      Alert.alert("Delete PDF?", doc.title, [
                        { text: "Cancel" },
                        {
                          text: "Delete",
                          style: "destructive",
                          onPress: () => {
                            try {
                              const file = local(doc);
                              if (file.exists) file.delete();
                              library(db).remove(doc.id);
                              refresh();
                            } catch {
                              setError("Unable to delete file.");
                            }
                          },
                        },
                      ])
                    }
                  />
                </>
              )}
            </View>
          ))}
        </View>
      )}
    </Page>
  );
}
const ui = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: s.sm,
    padding: s.md,
    backgroundColor: c.accent,
    borderRadius: radius.md,
  },
  action: { color: c.bgSurface, ...type.body, fontWeight: "600" },
  file: {
    flexDirection: "row",
    alignItems: "center",
    gap: s.md,
    flex: 1,
    minHeight: 44,
  },
  name: { color: c.inkPrimary, ...type.body, flex: 1 },
});
