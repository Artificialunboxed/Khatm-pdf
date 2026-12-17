import { captureName } from "@/engines/captureName";
import { canSaveMark } from "@/engines/access";
import { importWithId } from "@/db/importPdf";
import { tr } from "@/theme/locale";
import { SealStudio } from "@/components/SealStudio";
import { Layers, ChevronRight } from "lucide-react-native";
import { useEffect, useState, useRef, useCallback } from "react";
import { View, Text, Image, Pressable, Alert, Keyboard } from "react-native";
import { SignaturePad } from "@/components/SignaturePad";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { toByteArray } from "base64-js";
import { useFocusEffect, router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { launchImageLibraryAsync } from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { Page, usePaper } from "@/components/Paper";
import { Action, Field, Row } from "@/components/Controls";
import { Presets } from "@/components/Assets";
import { useColors, handwriting } from "@/theme/tokens";
import { library, type Document, records, type Stamp } from "@/db/queries";
import { useAppStore } from "@/store/useAppStore";
import { renderInk, type Preset } from "@/engines/inkRealism";
const inks = {
  Charcoal: "#171715",
  "Royal Blue": "#1e40af",
  "Ballpoint Ink": "#1C3578",
};
export default function Insert() {
  const c = useColors();
  const styles = usePaper();
  const db = useSQLiteContext();
  const { setup } = useLocalSearchParams<{ setup?: string }>();
  const pro = useAppStore((v) => v.pro);
  const [tool, setTool] = useState(setup === "stamp" ? "Stamp" : "Draw");
  useEffect(() => {
    if (setup) setTool(setup === "stamp" ? "Stamp" : "Draw");
  }, [setup]);
  const [selecting, setSelecting] = useState(false);
  const [documents, setDocuments] = useState<Document[]>([]);
  function open(id: string) {
    router.push({
      pathname: pro ? "/editor/[id]" : "/organize",
      params: { id },
    });
  }

  const pad = useRef<React.ElementRef<typeof SignaturePad>>(null);
  const nameView = useRef<View>(null);
  const [hasInk, setHasInk] = useState(false),
    [drawing, setDrawing] = useState(false);
  const [pen, stylePen] = useState("Fountain"),
    [fav, favorite] = useState("");
  const guided = setup === "signature" || setup === "stamp";
  function finishSetup() {
    Keyboard.dismiss();
    records(db).set("intro", "done");
    router.setParams({ setup: "" });
    router.navigate("/");
  }
  function stampStep() {
    Keyboard.dismiss();
    setPhoto(undefined);
    setHasInk(false);
    setTool("Stamp");
    records(db).set("intro", "stamp");
    router.setParams({ setup: "stamp" });
  }
  const [color, setColor] = useState<string>("#171715");
  const [name, setName] = useState(""),
    [font, setFont] = useState("Allura");
  const [preset, setPreset] = useState<Preset>("Natural Press");
  const [photo, setPhoto] = useState<Uint8Array>(),
    [preview, setPreview] = useState("");
  const assets = useAppStore((v) => v.assets);
  const [defaults, setDefaults] = useState<Record<string, string | undefined>>(
    {},
  );
  const refresh = useCallback(() => {
    setDocuments(library(db).list());
    setDefaults(
      Object.fromEntries(
        ["signature", "company_stamp", "handwritten_name"].map((t) => [
          t,
          records(db).setting("default:" + t),
        ]),
      ),
    );
    favorite(records(db).setting("favoriteInk") || "");
    useAppStore.setState({ assets: records(db).assets() });
  }, [db]);
  useFocusEffect(refresh);
  function store(type: Stamp["type"], label: string, bytes: Uint8Array) {
    const before = records(db).assets();
    if (!canSaveMark(pro, before, type)) {
      router.push("/paywall");
      return;
    }
    const id = randomUUID(),
      file = new File(Paths.document, id + ".png");
    file.create();
    file.write(bytes);
    records(db).addAsset({
      id,
      type,
      label,
      image_uri: file.name,
      meta_json: JSON.stringify({ preset }),
      created_at: Date.now(),
    });
    if (!records(db).setting("default:" + type))
      records(db).set("default:" + type, id);
    refresh();
    if (
      type !== "company_stamp" &&
      !before.some((a) => a.type === "company_stamp") &&
      (guided || before.length === 0)
    )
      stampStep();
    else if (guided) finishSetup();
    else Alert.alert(tr("Saved"), label);
  }
  async function show(bytes: Uint8Array, p: Preset) {
    const png = await renderInk(bytes, p, "preview");
    setPhoto(bytes);
    setPreset(p);
    setPreview("data:image/png;base64," + png);
  }
  async function upload() {
    const result = await launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 1,
    });
    if (result.canceled) return;
    const a = result.assets[0];
    const resized = await manipulateAsync(
      a.uri,
      Math.max(a.width, a.height) > 1500
        ? [{ resize: a.width > a.height ? { width: 1500 } : { height: 1500 } }]
        : [],
      { format: SaveFormat.PNG },
    );
    const tmp = new File(resized.uri);
    try {
      await show(await tmp.bytes(), preset);
    } finally {
      tmp.delete();
    }
  }
  return (
    <Page
      key={setup || "edit"}
      title={
        guided
          ? setup === "stamp"
            ? "Create or upload stamp"
            : "Create or upload signature"
          : "Edit"
      }
      offline
      scrollEnabled={!drawing}
    >
      {guided ? (
        <Row>
          <Action
            quiet
            label={setup === "stamp" ? "Skip to Quick Edit" : "Skip signature"}
            onPress={() => (setup === "stamp" ? finishSetup() : stampStep())}
          />
        </Row>
      ) : (
        <>
          <Row>
            <Action
              primary
              label={pro ? "Open PDF editor" : "Merge / split"}
              onPress={() => setSelecting(!selecting)}
            />
            {!pro && (
              <Action
                label="Full editor · Pro"
                onPress={() => router.push("/paywall")}
              />
            )}
          </Row>
          {selecting && (
            <View style={styles.card}>
              <Action
                label="Import PDF"
                onPress={async () => {
                  const id = await importWithId(db, false);
                  if (id) open(id);
                }}
              />
              {documents.map((d) => (
                <Action key={d.id} label={d.title} onPress={() => open(d.id)} />
              ))}
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/batch")}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 18,
              backgroundColor: c.accentSoft,
              borderRadius: 16,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Layers color={c.accent} size={24} strokeWidth={1.6} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[styles.heading, { color: c.accent }]}>
                {tr("Batch sign & stamp")}
              </Text>
              <Text style={styles.meta}>{tr("Up to 20 PDFs at once")}</Text>
            </View>
            <ChevronRight color={c.accent} size={18} />
          </Pressable>
        </>
      )}
      {setup !== "stamp" && (
        <View
          style={{
            flexDirection: "row",
            backgroundColor: c.bgSubtle,
            padding: 4,
            borderRadius: 14,
          }}
        >
          {(setup === "signature"
            ? ["Draw", "Type"]
            : ["Draw", "Type", "Stamp"]
          ).map((t) => (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityState={{ selected: t === tool }}
              onPress={() => {
                setTool(t);
                Keyboard.dismiss();
                setPhoto(undefined);
              }}
              style={{
                flex: 1,
                justifyContent: "center",
                minHeight: 44,
                borderRadius: 10,
                backgroundColor: tool === t ? c.bgSurface : "transparent",
              }}
            >
              <Text
                style={{
                  fontWeight: "600",
                  color: tool === t ? c.accent : c.inkSecondary,
                  textAlign: "center",
                }}
              >
                {tr(t)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={{ display: tool === "Draw" ? "flex" : "none", gap: 16 }}>
        {!assets.some((a) => a.type === "signature") && (
          <Text style={styles.body}>{tr("No saved signatures")}</Text>
        )}
        <Row>
          {["Fountain", "Ballpoint", "Gel"].map((v) => (
            <Action
              key={v}
              label={v}
              primary={pen === v}
              onPress={() => stylePen(v)}
            />
          ))}
        </Row>
        <Row>
          {Object.entries(inks).map(([label, ink]) => (
            <Pressable
              key={label}
              onPress={() => setColor(ink)}
              style={{
                padding: 10,
                borderRadius: 12,
                backgroundColor: color === ink ? c.accentSoft : c.bgSurface,
              }}
            >
              <Text
                style={{
                  color: c.inkPrimary,
                  borderBottomWidth: 3,
                  borderBottomColor: ink,
                }}
              >
                {tr(label)}
              </Text>
            </Pressable>
          ))}
        </Row>
        <SignaturePad
          ref={pad}
          pen={pen}
          color={color}
          changed={setHasInk}
          drawing={setDrawing}
        />
        <Row>
          <Action
            quiet
            label="Undo stroke"
            disabled={!hasInk}
            onPress={() => pad.current?.undo()}
          />
          <Action
            quiet
            label="Clear"
            disabled={!hasInk}
            onPress={() => pad.current?.clear()}
          />
          <Action
            primary
            label="Save signature"
            disabled={!hasInk || drawing}
            onPress={async () => {
              if (!pad.current) return;
              const png = await pad.current.png();
              store(
                "signature",
                tr("Signature") + " · " + (assets.length + 1),
                toByteArray(png),
              );
              pad.current?.clear();
            }}
          />
        </Row>
      </View>
      {tool === "Draw" && (
        <>
          <Action label="Upload signature" onPress={upload} />
          {photo && (
            <>
              <Image
                source={{ uri: preview }}
                resizeMode="contain"
                style={{ height: 120, backgroundColor: "white" }}
              />
              <Action
                primary
                label="Save uploaded signature"
                onPress={() => {
                  store("signature", tr("Signature"), photo);
                  setPhoto(undefined);
                }}
              />
            </>
          )}
        </>
      )}
      {tool === "Type" && (
        <>
          <Field
            placeholder="Type your name"
            placeholderTextColor="#64625B"
            keyboardAppearance="light"
            selectionColor="#1E40AF"
            style={{ backgroundColor: "#fff", color: "#171715" }}
            value={name}
            onChangeText={setName}
          />
          <Row>
            {Object.keys(handwriting).map((f) => (
              <Action
                key={f}
                label={f}
                primary={font === f}
                onPress={() => setFont(f)}
              />
            ))}
          </Row>
          <View
            style={{ backgroundColor: "#fff", borderRadius: 12, padding: 8 }}
          >
            <View
              ref={nameView}
              collapsable={false}
              style={{ padding: 6, alignSelf: "flex-start" }}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{ fontFamily: font, fontSize: 48, color }}
              >
                {name || tr("Alex Morgan")}
              </Text>
            </View>
          </View>
          <Action
            primary
            label="Save name"
            disabled={!name.trim()}
            onPress={async () => {
              store("handwritten_name", name, await captureName(nameView));
              setName("");
            }}
          />
        </>
      )}
      {tool === "Stamp" && (
        <>
          {" "}
          <Text style={styles.body}>
            {tr(
              "Choose a photo of your stamp on white paper. The white background will be removed when you apply it.",
            )}
          </Text>
          <Action label="Upload stamp" onPress={upload} />
          {photo && (
            <>
              <Image
                source={{ uri: preview }}
                resizeMode="contain"
                style={{ height: 140 }}
              />
              <Presets value={preset} choose={(p) => show(photo, p)} />
              <Action
                label="Save stamp"
                onPress={() => {
                  store(
                    "company_stamp",
                    tr("Stamp") + " · " + (assets.length + 1),
                    photo,
                  );
                  setPhoto(undefined);
                }}
              />
            </>
          )}
          {photo && (
            <Action label="Cancel" onPress={() => setPhoto(undefined)} />
          )}
          {!photo && (
            <SealStudio
              save={(label, bytes) => store("company_stamp", label, bytes)}
            />
          )}
        </>
      )}{" "}
      {!guided && !!assets.length && (
        <Text style={styles.label}>
          {tr("SAVED INK ·")}
          {assets.length}
        </Text>
      )}
      {!guided &&
        [...assets]
          .sort((a, b) => Number(b.id === fav) - Number(a.id === fav))
          .map((a) => (
            <View key={a.id} style={styles.card}>
              <Image
                source={{ uri: new File(Paths.document, a.image_uri).uri }}
                resizeMode="contain"
                style={{ height: 72, backgroundColor: "#fff", borderRadius: 8 }}
              />
              <Text style={styles.body}>{a.label}</Text>
              <Action
                label={
                  defaults[a.type] === a.id ? "✓ Default" : "Set as default"
                }
                onPress={() => {
                  records(db).set("default:" + a.type, a.id);
                  refresh();
                }}
              />
              <Action
                quiet
                label={fav === a.id ? "★ Favorite" : "☆ Make favorite"}
                onPress={() => {
                  records(db).set("favoriteInk", fav === a.id ? "" : a.id);
                  favorite(fav === a.id ? "" : a.id);
                }}
              />
              <Action
                danger
                label="Delete"
                onPress={() =>
                  Alert.alert(tr("Delete saved ink?"), a.label, [
                    { text: "Cancel" },
                    {
                      text: "Delete",
                      style: "destructive",
                      onPress: () => {
                        records(db).removeAsset(a.id);
                        if (records(db).setting("default:" + a.type) === a.id)
                          records(db).set("default:" + a.type, "");
                        new File(Paths.document, a.image_uri).delete();
                        refresh();
                      },
                    },
                  ])
                }
              />
            </View>
          ))}
    </Page>
  );
}
