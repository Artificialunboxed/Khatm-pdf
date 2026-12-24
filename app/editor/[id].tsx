import { qrPng } from "@/engines/qr";
import { Field as QRField, Action as QRAction } from "@/components/Controls";
import { tr } from "@/theme/locale";
import { Voice } from "@/components/Voice";
import { OneTap } from "@/components/OneTap";
import { Thumbnail, usePagePreview } from "@/components/Thumbnail";
import { checkpoint, resume } from "@/db/work";
import { compress } from "@/engines/raster";
import * as Haptics from "expo-haptics";
import { ProfilePanel } from "@/components/ProfilePanel";
import {
  ChevronLeft,
  ChevronRight,
  Undo2,
  Redo2,
  Signature,
  Stamp,
  Type,
  Eraser,
  ArrowRightLeft,
  type LucideIcon,
} from "lucide-react-native";
import { Assets, Presets } from "@/components/Assets";
import { Page, usePaper } from "@/components/Paper";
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
  ScrollView,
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
import { freeMarks } from "@/engines/access";
import { records, library } from "@/db/queries";
import { record, saveEdits } from "@/db/editor";
import { EditBlock } from "@/components/EditBlock";
import {
  inspectPages,
  sampleBackground,
  type Overlay,
} from "@/engines/pdfEngine";
import { displaySize, fit, type PageBox } from "@/utils/coordinates";
import { themed, useColors, space as s, type, radius } from "@/theme/tokens";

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
  const c = useColors();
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
      accessibilityLabel={tr(label)}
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
          {tr(label)}
        </Text>
      )}
    </Pressable>
  );
}

export default function Editor() {
  const c = useColors();
  const paperStyles = usePaper();
  const styles = useSheet();
  const { id, one, quick } = useLocalSearchParams<{
    id: string;
    one?: string;
    quick?: string;
  }>();
  const navigation = useNavigation();
  const db = useSQLiteContext();
  const ai = useAppStore((v) => v.ai);
  const pro = useAppStore((v) => v.pro);
  const basic = !pro || quick === "1";
  const [qrText, writeQR] = useState("");
  const [sheet, setSheet] = useState<
    "sign" | "stamp" | "review" | "fill" | "one" | "pages" | "qr" | undefined
  >(!basic && one === "1" ? "one" : undefined);
  const [preset, setPreset] = useState<Preset>();
  const [doc, setDoc] = useState(() => library(db).get(id));
  const [pages, setPages] = useState<PageBox[]>([]);
  const [zoom, setZoom] = useState(1);
  const [index, setIndex] = useState(0);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [items, setItems] = useState<Overlay[]>(() =>
    doc ? resume(db, doc) : [],
  );
  const [future, redoStack] = useState<Overlay[][]>([]),
    [original, compare] = useState(false),
    [compact, compactShare] = useState(false);
  const [storageError, warn] = useState(false);
  useEffect(() => {
    if (doc)
      try {
        checkpoint(db, doc, items);
        warn(false);
      } catch {
        warn(true);
      }
  }, [doc, items, db]);
  const [history, setHistory] = useState<Overlay[][]>([]);
  const [selected, select] = useState<string>();
  const loupe = usePagePreview(
    selected ? doc?.file_uri : undefined,
    index,
    1536,
  );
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
      Alert.alert(
        tr("Leave the editor?"),
        storageError
          ? "Draft storage failed. Save before leaving."
          : "Your draft can be reopened from Quick Edit.",
        [
          { text: "Keep editing", style: "cancel" },
          ...(!storageError
            ? [
                {
                  text: "Keep draft",
                  onPress: () => navigation.dispatch(data.action),
                },
              ]
            : []),
          {
            text: "Discard",
            style: "destructive",
            onPress: () => {
              try {
                if (doc) checkpoint(db, doc, []);
              } catch {
                warn(true);
                return;
              }
              navigation.dispatch(data.action);
            },
          },
        ],
      );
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
          item = { ...item, manual: true, color: "#FFFFFF" };
        }
      }
      const exists = items.some((i) => i.id === item.id);
      record(db, doc, action, item);
      redoStack([]);
      void Haptics.selectionAsync().catch(() => {});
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
      Alert.alert(tr("Edit failed"), tr("Could not record the edit."));
    } finally {
      setBusy(false);
    }
  }
  async function pickMark(which: "sign" | "stamp") {
    if (!basic) return setSheet(which);
    const ink = records(db);
    const saved = freeMarks(ink.assets(), pro).filter(
      (a) => (a.type === "company_stamp") === (which === "stamp"),
    );
    const selectedMark =
      saved.find((a) => ink.setting("default:" + a.type) === a.id) ?? saved[0];
    if (!selectedMark)
      return router.navigate({
        pathname: "/insert",
        params: { setup: which === "sign" ? "signature" : "stamp" },
      });
    try {
      const image = await mark(
        selectedMark,
        id + index + selectedMark.id,
        index,
        pro ? undefined : "Natural Press",
      );
      await change(which === "sign" ? "SIGN" : "STAMP", image);
    } catch {
      Alert.alert(tr("Edit failed"));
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
      change("TEXT_REMOVE", { ...rect, kind, color: "#FFFFFF" });
    else
      change("TEXT_ADD", {
        ...rect,
        kind,
        text: value,
        fontSize: 24,
        color: "#171715",
      });
  }
  function undo() {
    if (!doc || !history.length) return;
    try {
      record(db, doc, "UNDO");
      redoStack([...future, items]);
      setItems(history[history.length - 1]);
      setHistory(history.slice(0, -1));
      select(undefined);
    } catch {
      Alert.alert(tr("Could not record undo"));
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
        redoStack([]);
        setItems([]);
        select(undefined);
      }
      if (share) {
        sharing = true;
        if (!(await isAvailableAsync())) throw Error();
        let target = new File(Paths.document, saved.file_uri);
        if (compact) {
          const data = await compress(saved, "Balanced", () => {});
          if (data.length < target.size) {
            target = new File(
              Paths.cache,
              "Khatm-export-" + randomUUID() + ".pdf",
            );
            target.create();
            target.write(data);
          }
        }
        await shareAsync(target.uri, {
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
        tr("Check storage and use text supported by Helvetica."),
      );
    } finally {
      setBusy(false);
    }
  }
  function savedAction(callback: () => void) {
    if (items.length) {
      Alert.alert(
        tr("Save edits first"),
        tr("Tap Save to include your changes."),
      );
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
          label="Redo"
          icon={Redo2}
          disabled={!future.length || busy}
          onPress={() => {
            if (!doc || !future.length) return;
            record(db, doc, "REDO");
            setHistory([...history, items]);
            setItems(future[future.length - 1]);
            redoStack(future.slice(0, -1));
            select(undefined);
          }}
        />
        <Button
          primary
          label="Save & Share"
          onPress={() => save(true)}
          disabled={!ready || busy}
        />
      </View>
      {storageError && (
        <Text style={styles.note}>
          {tr("Draft unavailable. Save before leaving.")}
        </Text>
      )}
      <View style={{ maxHeight: 50, backgroundColor: c.bgSurface }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 8,
            alignItems: "center",
            gap: 4,
          }}
        >
          {!basic && (
            <>
              {" "}
              <Button
                label="Khatm"
                primary
                disabled={!ready || busy}
                onPress={() => setSheet("one")}
              />
              <Voice
                onCommand={(text) => {
                  if (!ready || busy) return;
                  if (text.includes("last")) go(pages.length - 1);
                  else if (text.includes("first")) go(0);
                  if (
                    text.includes("khatm") ||
                    text.includes("every") ||
                    (text.includes("sign") && text.includes("stamp"))
                  )
                    setSheet("one");
                  else if (text.includes("sign")) setSheet("sign");
                  else if (text.includes("stamp")) setSheet("stamp");
                  else if (text.includes("date"))
                    add("text", new Date().toISOString().slice(0, 10));
                  else if (text.includes("undo")) undo();
                  else if (!/first|last/.test(text))
                    Alert.alert(
                      tr("Try a command"),
                      tr(
                        "Say sign, stamp, date, undo, first page or last page.",
                      ),
                    );
                }}
              />
              <Button
                label="QR code"
                disabled={!ready}
                onPress={() => setSheet("qr")}
              />
            </>
          )}
          {basic && (
            <Button
              label={pro ? "Full editor" : "Full editor · Pro"}
              onPress={() =>
                pro ? router.setParams({ quick: "0" }) : router.push("/paywall")
              }
            />
          )}
          <Button
            label="Pages"
            disabled={!ready}
            onPress={() => setSheet("pages")}
          />
          <Pressable
            accessibilityRole="button"
            onPressIn={() => compare(true)}
            onPressOut={() => compare(false)}
            style={{ padding: 12 }}
          >
            <Text style={{ color: c.accent }}>{tr("Hold for original")}</Text>
          </Pressable>
          {!basic && (
            <>
              <Button
                label="Date"
                disabled={!ready}
                onPress={() =>
                  add("text", new Date().toISOString().slice(0, 10))
                }
              />
              <Button
                label="Time"
                disabled={!ready}
                onPress={() =>
                  add("text", new Date().toTimeString().slice(0, 5))
                }
              />
            </>
          )}
          {compact && (
            <Button
              label="Compact share ✓"
              onPress={() => compactShare(false)}
            />
          )}
        </ScrollView>
      </View>
      {!basic && ai && (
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
          <Text>{tr("This PDF could not be opened.")}</Text>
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

            {!original &&
              items
                .filter((item) => item.pageIndex === index)
                .map((item) => (
                  <EditBlock
                    loupe={loupe}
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
          <Text>{tr("Opening PDF…")}</Text>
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
        {active && active.kind !== "erase" && (
          <View
            style={{
              position: "absolute",
              top: 6,
              alignSelf: "center",
              borderRadius: 16,
              backgroundColor: c.bgSurface,
              elevation: 4,
              shadowOpacity: 0.13,
              shadowRadius: 12,
              maxWidth: "98%",
            }}
          >
            <ScrollView horizontal>
              <Button
                label="Duplicate"
                onPress={() =>
                  change("DUPLICATE", {
                    ...active,
                    id: randomUUID(),
                    yRatio:
                      active.yRatio > 0.55
                        ? Math.max(0, active.yRatio - 0.08)
                        : Math.min(1 - active.hRatio, active.yRatio + 0.08),
                  })
                }
              />
              {active.kind === "image" && (
                <>
                  <Button
                    label="−5°"
                    onPress={() =>
                      change("ROTATE", {
                        ...active,
                        rotationDeg: ((active.rotationDeg ?? 0) - 5) % 360,
                      })
                    }
                  />
                  <Button
                    label={Math.round(active.rotationDeg ?? 0) + "° · Reset"}
                    onPress={() =>
                      change("ROTATE", { ...active, rotationDeg: 0 })
                    }
                  />
                  <Button
                    label="+5°"
                    onPress={() =>
                      change("ROTATE", {
                        ...active,
                        rotationDeg: ((active.rotationDeg ?? 0) + 5) % 360,
                      })
                    }
                  />
                  <Button
                    label={
                      "Ink " + Math.round((active.opacity ?? 1) * 100) + "%"
                    }
                    onPress={() =>
                      change("OPACITY", {
                        ...active,
                        opacity:
                          (active.opacity ?? 1) <= 0.4
                            ? 1
                            : Math.round(((active.opacity ?? 1) - 0.2) * 10) /
                              10,
                      })
                    }
                  />
                </>
              )}
              <Button label="3×" onPress={() => setZoom(zoom === 3 ? 1 : 3)} />
            </ScrollView>
          </View>
        )}
        {active?.kind === "erase" && (
          <Text style={styles.note}>
            {tr("Visual cover only. Underlying text remains recoverable.")}
          </Text>
        )}
        {active?.kind === "erase" && (
          <View style={styles.bar}>
            {["#FFFFFF", "#FAF9F6"].map((color, i) => (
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
            onPress={() => pickMark("sign")}
          />
          <Button
            label="Stamp"
            icon={Stamp}
            dock
            disabled={!ready}
            onPress={() => pickMark("stamp")}
          />
          {!basic && (
            <>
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
            </>
          )}
          {basic && (
            <Button
              dock
              icon={ArrowRightLeft}
              label="Convert"
              onPress={() =>
                savedAction(() =>
                  router.push({ pathname: "/convert", params: { id } }),
                )
              }
            />
          )}
          {pro && (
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
          )}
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
              {sheet === "qr" ? (
                <>
                  <Text style={paperStyles.heading}>{tr("QR code")}</Text>
                  <Text style={paperStyles.body}>
                    {tr(
                      "Anyone who scans the code can read this text or link.",
                    )}
                  </Text>
                  <QRField
                    placeholder="Text or URL"
                    value={qrText}
                    onChangeText={writeQR}
                  />
                  <QRAction
                    label="Place QR code"
                    primary
                    disabled={!qrText.trim()}
                    onPress={async () => {
                      if (!view) return;
                      const png = await qrPng(qrText);
                      const side = Math.min(view.width, view.height) * 0.23;
                      await change("QR_ADD", {
                        kind: "image",
                        id: randomUUID(),
                        pageIndex: index,
                        xRatio: 0.38,
                        yRatio: 0.4,
                        wRatio: side / view.width,
                        hRatio: side / view.height,
                        color: "#000000",
                        stamp: false,
                        qr: true,
                        png,
                      });
                      writeQR("");
                      setSheet(undefined);
                    }}
                  />
                </>
              ) : sheet === "one" ? (
                <OneTap
                  doc={doc}
                  commit={(edits, small) => {
                    for (const item of edits) record(db, doc, "ONE_TAP", item);
                    setHistory([...history, items]);
                    redoStack([]);
                    setItems([...items, ...edits]);
                    compactShare(small);
                    setSheet(undefined);
                    if (edits[0].pageIndex !== index) go(edits[0].pageIndex);
                    select(edits[0].id);
                  }}
                />
              ) : sheet === "pages" ? (
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}
                >
                  {pages.map((_, i) => (
                    <Pressable
                      key={i}
                      accessibilityLabel={"Page " + (i + 1)}
                      onPress={() => {
                        setSheet(undefined);
                        if (index !== i) go(i);
                      }}
                    >
                      <Thumbnail doc={doc} index={i} width={100} />
                      <Text style={paperStyles.meta}>
                        {tr("Page")}
                        {i + 1}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : sheet === "fill" ? (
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
                    {sheet === "sign"
                      ? tr("Choose signature")
                      : tr("Choose stamp")}
                  </Text>
                  {!basic && (
                    <Presets
                      value={preset ?? "Natural Press"}
                      choose={(p) => setPreset(p)}
                    />
                  )}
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
              style={{
                backgroundColor: c.bgCanvas,
                padding: s.md,
                flexShrink: 1,
              }}
            >
              <ScrollView
                keyboardShouldPersistTaps="handled"
                style={{ flexShrink: 1 }}
                contentContainerStyle={{ gap: 8 }}
              >
                <TextInput
                  autoFocus
                  selectTextOnFocus
                  accessibilityLabel={tr("Edit text")}
                  value={draft.text}
                  onChangeText={(text) => setDraft({ ...draft, text })}
                  style={{
                    ...type.heading,
                    padding: s.md,
                    fontFamily: draft.handwritten ? "Allura" : undefined,
                    color: c.inkPrimary,
                    borderBottomWidth: 3,
                    borderBottomColor: draft.color,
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
                  <Text style={{ color: c.inkPrimary }}>
                    {draft.fontSize}
                    {tr("pt")}
                  </Text>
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
                  {["#171715", "#1E40AF", "#C62828"].map((color, i) => (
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
              </ScrollView>
            </SafeAreaView>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </SafeAreaView>
  );
}
const useSheet = themed((c) =>
  StyleSheet.create({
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
  }),
);
