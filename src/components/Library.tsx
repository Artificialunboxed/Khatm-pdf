import { DeviceFolders } from "./DeviceFolders";
import { records } from "@/db/queries";
import { promotionDue } from "@/engines/access";
import { tr } from "@/theme/locale";
import { Thumbnail } from "./Thumbnail";
import { Action, Row, Field } from "./Controls";
import { useAppStore } from "@/store/useAppStore";
import { local, persist, shareFiles } from "@/db/files";
import { useCallback, useState, useEffect, useMemo } from "react";
import {
  Alert,
  Pressable,
  Text,
  TextInput,
  ScrollView,
  View,
  StyleSheet,
} from "react-native";
import { router, Link, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  Bookmark,
  Camera,
  FolderOpen,
  Plus,
  PenLine,
  Share2,
  Ellipsis,
  ArrowRightLeft,
  Search,
  ArrowDownAZ,
} from "lucide-react-native";
import { library, type Document } from "@/db/queries";
import { importWithId } from "@/db/importPdf";
import { themed, useColors, radius, space as s, type } from "@/theme/tokens";
import { Empty, Page, usePaper } from "./Paper";

export default function Library({ quick = false }: { quick?: boolean }) {
  const c = useColors();
  const styles = usePaper();
  const ui = useSheet();
  const db = useSQLiteContext();
  const all = useAppStore((v) => v.docs);
  const [work, setWork] = useState<
    {
      id: string;
      editing: number;
      collection: string;
      expiry: string;
      opened: number;
    }[]
  >([]);
  const byId = useMemo(() => new Map(work.map((w) => [w.id, w])), [work]);
  const recent = useMemo(() => {
    if (!quick) return [];
    const index = new Map(all.map((d) => [d.id, d]));
    const recent: Document[] = [];
    for (const w of work) {
      const doc = index.get(w.id);
      if (doc && w.opened) recent.push(doc);
      if (recent.length === 8) break;
    }
    return recent;
  }, [all, work, quick]);
  const docs = useMemo(
    () => (quick ? all.filter((d) => d.is_pinned) : all),
    [all, quick],
  );
  const [collection, group] = useState("");
  const pro = useAppStore((v) => v.pro);
  const prefs = records(db);
  const [total, setTotal] = useState(0);
  const [dismissed, dismiss] = useState(() =>
    Number(prefs.setting("lastPromo") || 0),
  );
  const [menu, setMenu] = useState("");
  const [rename, setRename] = useState<string>();
  const [filter, setFilter] = useState("All");
  function open(doc: Document) {
    router.push({
      pathname: "/editor/[id]",
      params: { id: doc.id, quick: quick ? "1" : "0" },
    });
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
      setWork(
        db.getAllSync(
          "SELECT id,opened,collection,expiry,draft IS NOT NULL AS editing FROM document_work ORDER BY editing DESC,opened DESC",
        ),
      );
      setTotal(Number(records(db).setting("processedPDFs") || 0));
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
      const id = await importWithId(db, quick);
      if (id) {
        if (quick)
          router.push({ pathname: "/editor/[id]", params: { id, quick: "1" } });
        setQuery("");
        setFilter("All");
        setAlpha(false);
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
      setError("Could not update Quick Edit. Try again.");
    }
  }
  const term = query.trim().toLowerCase();
  const [limit, setLimit] = useState(24);
  const [matches, setMatches] = useState<{ term: string; ids: Set<string> }>();
  useEffect(() => {
    setLimit(24);
  }, [term, filter, collection, alpha]);
  useEffect(() => {
    if (!term) return;
    let active = true;
    const timer = setTimeout(() => {
      db.getAllAsync<{ document_id: string }>(
        "SELECT DISTINCT document_id FROM ocr_pages WHERE instr(lower(content),lower(?))>0",
        term,
      )
        .then((rows) => {
          if (active)
            setMatches({
              term,
              ids: new Set(rows.map((row) => row.document_id)),
            });
        })
        .catch(() => {
          if (active) setError(tr("Could not search scanned text."));
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [db, term, all]);
  const shown = useMemo(() => {
    const shown = docs
      .filter((d) => !collection || byId.get(d.id)?.collection === collection)
      .filter(
        (d) =>
          quick ||
          filter === "All" ||
          (filter === "Signed" && d.is_signed) ||
          (filter === "Converted" && d.source_type === "converted") ||
          (filter === "Recent" && Date.now() - d.updated_at < 7 * 86400000),
      )
      .filter(
        (doc) =>
          (matches?.term === term && matches.ids.has(doc.id)) ||
          doc.title.toLowerCase().includes(term),
      );
    if (alpha) shown.sort((a, b) => a.title.localeCompare(b.title));
    return shown;
  }, [docs, byId, collection, quick, filter, matches, term, alpha]);

  return (
    <Page title={quick ? "Quick Edit" : "Folder"} offline>
      {quick && (
        <Text style={styles.body}>{tr("Sign it. Stamp it. Done.")}</Text>
      )}
      <Action
        primary
        icon={Camera}
        label="Scan document"
        onPress={() => router.push("/scan")}
      />
      {!quick && <DeviceFolders />}
      {quick && promotionDue(pro, total, dismissed) && (
        <View style={styles.card}>
          <Text style={styles.meta}>{tr("Khatm PDF Pro")}</Text>
          <Text style={styles.body}>
            {tr(
              "Add password protection, compression and unlimited signatures.",
            )}
          </Text>
          <Row>
            <Action
              label="View Pro plans"
              onPress={() => router.push("/paywall")}
            />
            <Action
              label="Dismiss"
              onPress={() => {
                prefs.set("lastPromo", String(total));
                dismiss(total);
              }}
            />
          </Row>
        </View>
      )}
      {quick && !!recent.length && (
        <>
          <Text style={styles.heading}>{tr("Continue working")}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 14 }}
          >
            {recent.map((d) => (
              <Pressable
                key={d.id}
                onPress={() => open(d)}
                style={{ width: 112, gap: 6 }}
              >
                <Thumbnail doc={d} width={106} />
                <Text numberOfLines={2} style={styles.meta}>
                  {byId.get(d.id)?.editing ? tr("Draft · ") : ""}
                  {d.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}
      {!quick && (
        <Row>
          {Array.from(
            new Set(work.map((w) => w.collection).filter(Boolean)),
          ).map((name) => (
            <Action
              key={name}
              quiet={collection !== name}
              label={name}
              onPress={() => group(name === collection ? "" : name)}
            />
          ))}
        </Row>
      )}
      {!docs.length &&
        (quick ? (
          <Empty icon={Bookmark} title="Your everyday PDFs">
            Import a PDF here or bookmark one in Folder to keep it close.
          </Empty>
        ) : (
          <Empty icon={FolderOpen} title="Your folder is empty">
            Import your first PDF to keep a copy on this device.
          </Empty>
        ))}
      <View style={docs.length ? ui.tools : { gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={pick}
          style={({ pressed }) => [
            ui.button,
            !!docs.length && { flex: 1 },
            { opacity: busy || pressed ? 0.7 : 1 },
          ]}
        >
          <Plus size={20} color={c.bgSurface} />
          <Text style={ui.action}>
            {busy
              ? tr("Importing…")
              : quick && !docs.length
                ? tr("Open Your First PDF")
                : tr("Import PDF")}
          </Text>
        </Pressable>
        <Action
          icon={ArrowRightLeft}
          quiet={!docs.length}
          label={docs.length ? "Convert" : "Convert to PDF"}
          onPress={() => router.push("/convert")}
        />
      </View>
      {!quick && !!docs.length && (
        <View style={ui.filters}>
          {["All", "Signed", "Converted", "Recent"].map((f) => (
            <Pressable
              key={tr(f)}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === f }}
              onPress={() => setFilter(f)}
              style={[ui.filter, filter === f && ui.active]}
            >
              <Text
                style={[
                  styles.meta,
                  filter === f && { color: c.accent, fontWeight: "700" },
                ]}
              >
                {tr(f)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Text>
      )}
      {!quick && docs.length > 0 && (
        <View style={ui.search}>
          <Search color={c.inkSecondary} size={20} />
          <TextInput
            accessibilityLabel={tr("Search PDFs")}
            clearButtonMode="while-editing"
            placeholder={tr("Search titles and scanned text")}
            placeholderTextColor={c.inkSecondary}
            style={ui.name}
            value={query}
            onChangeText={setQuery}
          />
          <Pressable
            accessibilityLabel={tr("Sort by name")}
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
          {!shown.length ? (
            <View style={styles.card}>
              <Text style={styles.body}>{tr("No matching PDFs")}</Text>
              <Action
                label="Clear search and filters"
                onPress={() => {
                  setFilter("All");
                  setQuery("");
                }}
              />
            </View>
          ) : (
            <Text style={[styles.label, { marginBottom: 12 }]}>
              {quick ? tr("PINNED") : tr("DOCUMENTS")} · {shown.length}
            </Text>
          )}
          {shown.slice(0, limit).map((doc) => (
            <View key={doc.id} style={[styles.card, { marginBottom: s.md }]}>
              <View style={ui.tools}>
                <Link
                  href={{
                    pathname: "/editor/[id]",
                    params: { id: doc.id, quick: quick ? "1" : "0" },
                  }}
                  asChild
                >
                  <Pressable
                    style={ui.file}
                    onLongPress={() => setMenu(doc.id)}
                  >
                    <Thumbnail doc={doc} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text
                        numberOfLines={2}
                        style={{
                          ...type.body,
                          fontWeight: "600",
                          color: c.inkPrimary,
                        }}
                      >
                        {doc.title}
                      </Text>
                      <Text style={styles.meta}>
                        {byId.get(doc.id)?.collection
                          ? byId.get(doc.id)?.collection + " · "
                          : ""}
                        {byId.get(doc.id)?.expiry
                          ? "Due " + byId.get(doc.id)?.expiry + " · "
                          : ""}
                        {doc.page_count === 1
                          ? "1 page"
                          : doc.page_count + " pages"}{" "}
                        ·{" "}
                        {new Date(doc.updated_at).toLocaleDateString(
                          undefined,
                          { day: "numeric", month: "short", year: "numeric" },
                        )}
                      </Text>
                    </View>
                  </Pressable>
                </Link>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    doc.is_pinned
                      ? "Unpin from Quick Edit"
                      : "Pin to Quick Edit"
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
              <View style={ui.footer}>
                <Action
                  quiet
                  label={pro ? "Tools" : "Merge / split"}
                  onPress={() =>
                    router.push({
                      pathname: pro ? "/tools" : "/organize",
                      params: { id: doc.id },
                    })
                  }
                />
                <Action
                  quiet
                  icon={PenLine}
                  label="Sign"
                  onPress={() => open(doc)}
                />
                <Action
                  quiet
                  icon={Share2}
                  label="Share"
                  onPress={() => shareFiles(db, [doc])}
                />
                <Pressable
                  style={ui.more}
                  accessibilityRole="button"
                  accessibilityLabel={"More options for " + doc.title}
                  accessibilityState={{ expanded: menu === doc.id }}
                  onPress={() => {
                    setRename(undefined);
                    setMenu(menu === doc.id ? "" : doc.id);
                  }}
                >
                  <Ellipsis size={22} color={c.inkPrimary} />
                </Pressable>
              </View>
              {menu === doc.id && (
                <>
                  {rename === undefined ? (
                    <Action
                      label="Rename"
                      onPress={() =>
                        setRename(doc.title.replace(/\.pdf$/i, ""))
                      }
                    />
                  ) : (
                    <>
                      <Field
                        accessibilityLabel={tr("File name")}
                        value={rename}
                        onChangeText={setRename}
                        maxLength={150}
                        autoFocus
                      />
                      <Row>
                        <Action
                          label="Cancel"
                          onPress={() => setRename(undefined)}
                        />
                        <Action
                          primary
                          label="Save name"
                          disabled={!rename.trim()}
                          onPress={() => {
                            library(db).rename(doc.id, rename);
                            refresh();
                            setMenu("");
                            setRename(undefined);
                            setQuery("");
                          }}
                        />
                      </Row>
                    </>
                  )}
                  <Action label="Duplicate PDF" onPress={() => copy(doc)} />
                  <Action
                    label={doc.is_pinned ? "Unpin" : "Pin"}
                    onPress={() => toggle(doc)}
                  />
                  <Action
                    label="Convert"
                    onPress={() =>
                      router.push({
                        pathname: "/convert",
                        params: { id: doc.id, quick: quick ? "1" : "0" },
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
                      Alert.alert(tr("Delete PDF?"), doc.title, [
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
          {shown.length > limit && (
            <Action label="Show more" onPress={() => setLimit((v) => v + 24)} />
          )}
        </View>
      )}
    </Page>
  );
}
const useSheet = themed((c) =>
  StyleSheet.create({
    tools: { flexDirection: "row", alignItems: "center", gap: s.sm },
    search: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: s.md,
      backgroundColor: c.bgSubtle,
      minHeight: 48,
      borderRadius: radius.md,
    },
    filters: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
    filter: {
      paddingHorizontal: 10,
      minHeight: 42,
      justifyContent: "center",
      borderRadius: radius.pill,
    },
    active: { backgroundColor: c.accentSoft },
    fileIcon: {
      backgroundColor: c.accentSoft,
      padding: 10,
      borderRadius: radius.md,
    },
    footer: {
      flexWrap: "wrap",
      flexDirection: "row",
      gap: s.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.border,
      paddingTop: 4,
      marginBottom: -8,
    },
    more: {
      alignItems: "center",
      justifyContent: "center",
      marginLeft: "auto",
      width: 44,
      height: 44,
    },
    button: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: s.sm,
      padding: s.md,
      backgroundColor: c.accent,
      borderRadius: radius.md,
    },
    action: {
      flexShrink: 1,
      textAlign: "center",
      color: c.bgSurface,
      ...type.body,
      fontWeight: "600",
    },
    file: {
      flexDirection: "row",
      alignItems: "center",
      gap: s.md,
      flex: 1,
      minHeight: 44,
    },
    name: { color: c.inkPrimary, ...type.body, flex: 1 },
  }),
);
