import { ProfilePanel } from "@/components/ProfilePanel";
import {
  ChevronLeft,
  ChevronRight,
  Undo2,
  Signature,
  Stamp,
  Type,
  Eraser,
  ArrowRightLeft,
  type LucideIcon,
} from "lucide-react-native";
import { Assets, Presets } from "@/components/Assets";
import { Page, styles as paperStyles } from "@/components/Paper";
import { Review } from "@/components/Review";
import { useAppStore } from "@/store/useAppStore";
import { mark } from "@/engines/marks";
import type { Preset } from "@/engines/inkRealism";
import { PageZoom } from "@/components/PageZoom";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  TextInput,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useNavigation, useLocalSearchParams } from "expo-router";
import { usePreventRemove } from "@react-navigation/native";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { shareAsync, isAvailableAsync } from "expo-sharing";
import { useSQLiteContext } from "expo-sqlite";
import Pdf from "react-native-pdf";
import {
  makeImageFromView,
  ColorType,
  AlphaType,
} from "@shopify/react-native-skia";
import { library } from "@/db/queries";
import { record, saveEdits } from "@/db/editor";
import { EditBlock } from "@/components/EditBlock";
import {
  inspectPages,
  sampleBackground,
  type Overlay,
} from "@/engines/pdfEngine";
import { displaySize, fit, type PageBox } from "@/utils/coordinates";
import { colors as c, space as s, type, radius } from "@/theme/tokens";

function Button({
  label,
  onPress,
  disabled = false,
  icon: Icon,
  dock = false,
  primary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: LucideIcon;
  dock?: boolean;
  primary?: boolean;
}) {
  const color = disabled
    ? c.inkMuted
    : primary
      ? c.bgSurface
      : dock
        ? c.inkPrimary
        : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        opacity: pressed ? 0.55 : 1,
        paddingHorizontal: dock ? 1 : 8,
        flex: dock ? 1 : undefined,
        minWidth: 44,
        minHeight: dock ? 62 : 44,
        justifyContent: "center",
        alignItems: "center",
        gap: 5,
        backgroundColor: primary && !disabled ? c.accent : "transparent",
        borderRadius: 12,
      })}
    >
      {Icon && (
        <Icon
          color={dock && !disabled ? c.accent : color}
          size={dock ? 22 : 21}
          strokeWidth={1.7}
        />
      )}
      {(!Icon || dock) && (
        <Text
          style={{
            ...(dock ? type.caption : type.body),
            color,
            fontWeight: dock ? "500" : "600",
            textAlign: "center",
          }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export default function Editor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const db = useSQLiteContext();
  const ai = useAppStore((v) => v.ai);
  const pro = useAppStore((v) => v.pro);
  const [sheet, setSheet] = useState<"sign" | "stamp" | "review" | "fill">();
  const [preset, setPreset] = useState<Preset>();
  const [doc, setDoc] = useState(() => library(db).get(id));
  const [pages, setPages] = useState<PageBox[]>([]);
  const [zoom, setZoom] = useState(1);
  const [index, setIndex] = useState(0);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [items, setItems] = useState<Overlay[]>([]);
  const [history, setHistory] = useState<Overlay[][]>([]);
  const [selected, select] = useState<string>();
  const deselect = useCallback(() => select(undefined), []);
  const [draft, setDraft] = useState<Extract<Overlay, { kind: "text" }>>();
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const paper = useRef<View>(null);
  const uri = doc ? new File(Paths.document, doc.file_uri).uri : "";
  useEffect(() => {
    let active = true;
    if (uri)
      new File(uri)
        .bytes()
        .then(inspectPages)
        .then((result) => {
          if (active) {
            setPages(result);
            setFailed(!result.length);
          }
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    return () => {
      active = false;
    };
  }, [uri]);
  usePreventRemove(busy || items.length > 0, ({ data }) => {
    if (!busy)
      Alert.alert("Discard unsaved edits?", undefined, [
        { text: "Keep editing", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => navigation.dispatch(data.action),
        },
      ]);
  });
  const active = items.find((i) => i.id === selected);
  const page = pages[index] ? displaySize(pages[index]) : null;
  const view = page ? fit(page, viewport) : null;
  async function change(action: string, item: Overlay, remove = false) {
    if (!doc || busy) return;
    setBusy(true);
    try {
      if (item.kind === "erase" && !item.manual && !remove) {
        try {
          const image = await makeImageFromView(paper);
          if (!image) throw Error();
          try {
            const width = image.width(),
              height = image.height();
            const pixels = image.readPixels(0, 0, {
              width,
              height,
              colorType: ColorType.RGBA_8888,
              alphaType: AlphaType.Unpremul,
            });
            if (!(pixels instanceof Uint8Array)) throw Error();
            item = {
              ...item,
              color: sampleBackground(item, width, height, pixels),
            };
          } finally {
            image.dispose();
          }
        } catch {
          item = { ...item, manual: true, color: c.bgSurface };
        }
      }
      const exists = items.some((i) => i.id === item.id);
      record(db, doc, action, item);
      setHistory([...history, items]);
      setItems(
        remove
          ? items.filter((i) => i.id !== item.id)
          : exists
            ? items.map((i) => (i.id === item.id ? item : i))
            : [...items, item],
      );
      select(remove ? undefined : item.id);
      setDraft(undefined);
    } catch {
      Alert.alert("Edit failed", "Could not record the edit.");
    } finally {
      setBusy(false);
    }
  }
  function add(kind: "erase" | "text", value = "Text") {
    const rect = {
      id: randomUUID(),
      pageIndex: index,
      xRatio: 0.3,
      yRatio: 0.45,
      wRatio: 0.4,
      hRatio: 0.1,
    };
    if (kind === "erase")
      change("TEXT_REMOVE", { ...rect, kind, color: c.bgSurface });
    else
      change("TEXT_ADD", {
        ...rect,
        kind,
        text: value,
        fontSize: 24,
        color: c.inkPrimary,
      });
  }
  function undo() {
    if (!doc || !history.length) return;
    try {
      record(db, doc, "UNDO");
      setItems(history[history.length - 1]);
      setHistory(history.slice(0, -1));
      select(undefined);
    } catch {
      Alert.alert("Could not record undo");
    }
  }
  async function save(share: boolean) {
    if (!doc || busy) return;
    setBusy(true);
    let sharing = false;
    try {
      const saved = items.length ? await saveEdits(db, doc, items) : doc;
      if (saved !== doc) {
        setReady(false);
        setDoc(saved);
        setHistory([]);
        setItems([]);
        select(undefined);
      }
      if (share) {
        sharing = true;
        if (!(await isAvailableAsync())) throw Error();
        await shareAsync(new File(Paths.document, saved.file_uri).uri, {
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
        });
        record(db, saved, "SHARE");
      }
    } catch {
      Alert.alert(
        sharing
          ? "PDF saved. Sharing or history logging failed."
          : "Could not save PDF",
        "Check storage and use text supported by Helvetica.",
      );
    } finally {
      setBusy(false);
    }
  }
  function savedAction(callback: () => void) {
    if (items.length) {
      Alert.alert("Save edits first", "Tap Save to include your changes.");
      return;
    }
    callback();
  }
  function go(next: number) {
    setZoom(1);
    setReady(false);
    select(undefined);
    setIndex(next);
  }
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.bar}>
        <Button
          label="Back"
          icon={ChevronLeft}
          onPress={() => router.back()}
          disabled={busy}
        />
        <Text numberOfLines={1} style={{ ...type.heading, flex: 1 }}>
          {doc?.title}
        </Text>
        <Button
          label="Undo"
          icon={Undo2}
          onPress={undo}
          disabled={busy || !history.length}
        />
        <Button
          primary
          label="Save & Share"
          onPress={() => save(true)}
          disabled={!ready || busy}
        />
      </View>
      {ai && (
        <Button
          label="AI Review"
          disabled={!ready || busy}
          onPress={() => savedAction(() => setSheet("review"))}
        />
      )}
      <View
        style={styles.stage}
        pointerEvents={busy ? "none" : "auto"}
        onLayout={({ nativeEvent: { layout } }) =>
          setViewport({ width: layout.width, height: layout.height })
        }
      >
        {!doc || failed ? (
          <Text>This PDF could not be opened.</Text>
        ) : page && view && view.width > 0 ? (
          <PageZoom
            key={index + ":" + view.width}
            setZoom={setZoom}
            view={view}
            zoom={zoom}
            viewport={viewport}
            deselect={deselect}
          >
            <View
              ref={paper}
              collapsable={false}
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
            >
              <Pdf
                key={uri + ":" + index}
                source={{ uri }}
                page={index + 1}
                singlePage
                fitPolicy={2}
                spacing={0}
                onLoadComplete={() => setReady(true)}
                onError={() => setFailed(true)}
                style={{ flex: 1, backgroundColor: c.bgSurface }}
              />
            </View>

            {items
              .filter((item) => item.pageIndex === index)
              .map((item) => (
                <EditBlock
                  zoom={zoom}
                  key={item.id}
                  item={item}
                  page={page}
                  view={view}
                  selected={selected === item.id}
                  select={() => select(item.id)}
                  edit={() => {
                    if (item.kind === "text") setDraft(item);
                  }}
                  remove={() => change("DELETE_BLOCK", item, true)}
                  commit={(next, action) => change(action, next)}
                />
              ))}
          </PageZoom>
        ) : (
          <Text>Opening PDF…</Text>
        )}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: 6,
            right: 10,
            backgroundColor: c.bgCanvas,
            padding: 6,
            borderRadius: 10,
          }}
        >
          {" "}
          <Text>
            {pages.length ? index + 1 : 0} / {pages.length}
          </Text>
        </View>
      </View>
      <View pointerEvents={busy ? "none" : "auto"}>
        {active?.kind === "erase" && (
          <Text style={styles.note}>
            Visual cover only. Underlying text remains recoverable.
          </Text>
        )}
        {active?.kind === "erase" && (
          <View style={styles.bar}>
            {[c.bgSurface, c.bgCanvas].map((color, i) => (
              <Button
                key={color}
                label={i ? "Warm paper" : "White"}
                onPress={() =>
                  change("COVER_COLOR", { ...active, manual: true, color })
                }
              />
            ))}
            <Button
              label="Replace text"
              onPress={() =>
                change("TEXT_ADD", {
                  ...active,
                  kind: "text",
                  id: randomUUID(),
                  color: c.inkPrimary,
                  fontSize: 18,
                  text: "Text",
                })
              }
            />
          </View>
        )}
        <View style={styles.bar}>
          <Button
            label="Previous"
            icon={ChevronLeft}
            disabled={!index}
            onPress={() => go(index - 1)}
          />
          <Button
            label={zoom + "×"}
            onPress={() => setZoom(zoom >= 3 ? 1 : Math.floor(zoom) + 1)}
          />
          <Button
            label="Save"
            disabled={!items.length}
            onPress={() => save(false)}
          />
          {active?.kind === "text" && (
            <Button label="Edit" onPress={() => setDraft(active)} />
          )}
          <Button
            label="Next"
            icon={ChevronRight}
            disabled={index + 1 >= pages.length}
            onPress={() => go(index + 1)}
          />
        </View>
        <View
          style={[
            styles.bar,
            {
              borderTopWidth: StyleSheet.hairlineWidth,
              borderColor: c.border,
              backgroundColor: c.bgSurface,
            },
          ]}
        >
          <Button
            label="Sign"
            icon={Signature}
            dock
            disabled={!ready}
            onPress={() => setSheet("sign")}
          />
          <Button
            label="Stamp"
            icon={Stamp}
            dock
            disabled={!ready}
            onPress={() => setSheet("stamp")}
          />
          <Button
            label="Autofill"
            icon={Type}
            dock
            disabled={!ready}
            onPress={() => setSheet("fill")}
          />
          <Button
            label="+ Text"
            icon={Type}
            dock
            disabled={!ready}
            onPress={() => add("text")}
          />
          <Button
            label="Cover"
            icon={Eraser}
            dock
            disabled={!ready}
            onPress={() => add("erase")}
          />
          <Button
            label="More"
            icon={ArrowRightLeft}
            dock
            disabled={!ready}
            onPress={() =>
              savedAction(() =>
                router.push({
                  pathname: "/tools",
                  params: { id, page: String(index + 1) },
                }),
              )
            }
          />
        </View>
      </View>
      {sheet && doc && (
        <Modal
          presentationStyle="pageSheet"
          onRequestClose={() => setSheet(undefined)}
        >
          <SafeAreaView style={styles.root}>
            <Button label="Close" onPress={() => setSheet(undefined)} />
            <Page>
              {sheet === "fill" ? (
                <ProfilePanel
                  insert={(value) => {
                    setSheet(undefined);
                    add("text", value);
                  }}
                />
              ) : sheet === "review" ? (
                <Review doc={doc} close={() => setSheet(undefined)} />
              ) : (
                <>
                  <Text style={paperStyles.heading}>
                    {sheet === "sign" ? "Choose signature" : "Choose stamp"}
                  </Text>
                  <Presets
                    value={preset ?? "Natural Press"}
                    choose={(p) => setPreset(p)}
                  />
                  <Assets
                    kind={sheet}
                    onPick={async (a) => {
                      const image = await mark(
                        a,
                        id + index + a.id,
                        index,
                        pro ? preset : "Natural Press",
                      );
                      await change(sheet === "sign" ? "SIGN" : "STAMP", image);
                      setSheet(undefined);
                    }}
                  />
                </>
              )}
            </Page>
          </SafeAreaView>
        </Modal>
      )}
      {draft && (
        <Modal transparent onRequestClose={() => setDraft(undefined)}>
          <KeyboardAvoidingView
            style={{ flex: 1, justifyContent: "flex-end" }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <SafeAreaView
              edges={["bottom"]}
              style={{ backgroundColor: c.bgCanvas, padding: s.md }}
            >
              <TextInput
                autoFocus
                selectTextOnFocus
                accessibilityLabel="Edit text"
                value={draft.text}
                onChangeText={(text) => setDraft({ ...draft, text })}
                style={{
                  ...type.heading,
                  padding: s.md,
                  fontFamily: draft.handwritten ? "Allura" : undefined,
                  color: draft.color,
                  backgroundColor: c.bgSurface,
                  borderRadius: radius.md,
                }}
              />
              <View style={styles.bar}>
                <Button
                  label="−"
                  onPress={() =>
                    setDraft({
                      ...draft,
                      fontSize: Math.max(6, draft.fontSize - 2),
                    })
                  }
                />
                <Text>{draft.fontSize} pt</Text>
                <Button
                  label="+"
                  onPress={() =>
                    setDraft({ ...draft, fontSize: draft.fontSize + 2 })
                  }
                />
                <Button
                  label={draft.handwritten ? "Printed" : "Handwritten"}
                  onPress={() =>
                    setDraft({ ...draft, handwritten: !draft.handwritten })
                  }
                />
              </View>
              <View style={styles.bar}>
                {[c.inkPrimary, c.accent, c.danger].map((color, i) => (
                  <Button
                    key={color}
                    label={["Black", "Blue", "Red"][i]}
                    onPress={() => setDraft({ ...draft, color })}
                  />
                ))}
              </View>
              <View style={styles.bar}>
                <Button label="Cancel" onPress={() => setDraft(undefined)} />
                <Button
                  label="Done"
                  disabled={!draft.text.trim()}
                  onPress={() => change("TEXT_EDIT", draft)}
                />
              </View>
            </SafeAreaView>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bgCanvas },
  stage: {
    overflow: "hidden",
    flex: 1,
    backgroundColor: c.bgSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    paddingHorizontal: s.sm,
  },
  note: {
    ...type.caption,
    textAlign: "center",
    color: c.danger,
    padding: s.sm,
  },
});
