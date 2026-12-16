import { SealStudio } from "@/components/SealStudio";
import { Layers, ChevronRight } from "lucide-react-native";
import { useState, useRef, useCallback } from "react";
import { View, Text, Image, Pressable, Alert } from "react-native";
import Svg, { Path } from "react-native-svg";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { toByteArray } from "base64-js";
import { useFocusEffect, router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { launchImageLibraryAsync } from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { Page, styles } from "@/components/Paper";
import { Action, Field, Row } from "@/components/Controls";
import { Presets } from "@/components/Assets";
import { colors as c, handwriting } from "@/theme/tokens";
import { records, type Stamp } from "@/db/queries";
import { useAppStore } from "@/store/useAppStore";
import { renderInk, type Preset } from "@/engines/inkRealism";
const inks = {
  Charcoal: "#171715",
  "Royal Blue": "#1e40af",
  "Ballpoint Ink": "#1C3578",
};
export default function Insert() {
  const db = useSQLiteContext();
  const [tool, setTool] = useState("Draw");
  const svg = useRef<Svg>(null),
    nameView = useRef<View>(null);
  const [path, setPath] = useState(""),
    [drawing, setDrawing] = useState(false);
  const [pen, stylePen] = useState("Fountain"),
    [strokes, setStrokes] = useState<
      { d: string; width: number; start: number }[]
    >([]),
    [fav, favorite] = useState("");
  const last = useRef([0, 0]);
  const [color, setColor] = useState<string>("#171715");
  const [name, setName] = useState(""),
    [font, setFont] = useState("Allura");
  const [preset, setPreset] = useState<Preset>("Natural Press");
  const [photo, setPhoto] = useState<Uint8Array>(),
    [preview, setPreview] = useState("");
  const assets = useAppStore((v) => v.assets);
  const refresh = useCallback(() => {
    favorite(records(db).setting("favoriteInk") || "");
    useAppStore.setState({ assets: records(db).assets() });
  }, [db]);
  useFocusEffect(refresh);
  function store(type: Stamp["type"], label: string, bytes: Uint8Array) {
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
    refresh();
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
    <Page title="Insert" offline scrollEnabled={!drawing}>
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
            Batch sign & stamp
          </Text>
          <Text style={styles.meta}>Up to 20 PDFs at once</Text>
        </View>
        <ChevronRight color={c.accent} size={18} />
      </Pressable>
      <View
        style={{
          flexDirection: "row",
          backgroundColor: c.bgSubtle,
          padding: 4,
          borderRadius: 14,
        }}
      >
        {["Draw", "Type", "Stamp"].map((t) => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityState={{ selected: t === tool }}
            onPress={() => setTool(t)}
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
              {t}
            </Text>
          </Pressable>
        ))}
      </View>
      {tool === "Draw" && (
        <>
          {!assets.some((a) => a.type === "signature") && (
            <Text style={styles.body}>No saved signatures</Text>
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
                <Text style={{ color: ink }}>{label}</Text>
              </Pressable>
            ))}
          </Row>
          <View
            style={{
              height: 184,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.bgSurface,
              borderRadius: 16,
              overflow: "hidden",
            }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={({
              nativeEvent: { locationX: x, locationY: y },
            }) => {
              setDrawing(true);
              last.current = [x, y];
              setPath((s) => s + " M " + x + " " + y);
            }}
            onResponderMove={({ nativeEvent }) => {
              const { locationX: x, locationY: y, force } = nativeEvent;
              const pressure = force && force > 0 ? Math.min(1, force) : 0.5;
              const width =
                pen === "Fountain"
                  ? 1.3 + pressure * 4
                  : pen === "Gel"
                    ? 2.6 + pressure
                    : 1.5;
              setStrokes((old) => [
                ...old,
                {
                  d:
                    "M " +
                    last.current[0] +
                    " " +
                    last.current[1] +
                    " L " +
                    x +
                    " " +
                    y,
                  width,
                  start: path.lastIndexOf(" M "),
                },
              ]);
              const [a, b] = last.current;
              last.current = [x, y];
              setPath(
                (s) =>
                  s +
                  " Q " +
                  a +
                  " " +
                  b +
                  " " +
                  (x + a) / 2 +
                  " " +
                  (y + b) / 2,
              );
            }}
            onResponderRelease={() => setDrawing(false)}
            onResponderTerminate={() => setDrawing(false)}
          >
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: 20,
                right: 20,
                bottom: 38,
                borderBottomWidth: 1,
                borderBottomColor: c.border,
              }}
            >
              {!path && (
                <Text style={[styles.meta, { paddingBottom: 8 }]}>
                  Sign here
                </Text>
              )}
            </View>
            <Svg ref={svg} pointerEvents="none" width="100%" height="100%">
              {strokes.map((stroke, i) => (
                <Path
                  key={i}
                  d={stroke.d}
                  stroke={color}
                  strokeWidth={stroke.width}
                  strokeLinecap="round"
                  fill="none"
                />
              ))}
            </Svg>
          </View>
          <Row>
            <Action
              quiet
              label="Undo stroke"
              disabled={!path}
              onPress={() => {
                setStrokes((old) =>
                  old.filter(
                    (stroke) => stroke.start < path.lastIndexOf(" M "),
                  ),
                );
                setPath((value) => value.slice(0, value.lastIndexOf(" M ")));
              }}
            />
            <Action
              quiet
              disabled={!path}
              label="Clear"
              onPress={() => {
                setPath("");
                setStrokes([]);
              }}
            />
            <Action
              primary
              label="Save signature"
              disabled={!path.includes(" Q ")}
              onPress={async () => {
                const png = await new Promise<string>((resolve, reject) =>
                  svg.current
                    ? svg.current.toDataURL(resolve)
                    : reject(Error("No drawing")),
                );
                store(
                  "signature",
                  "Signature · " + (assets.length + 1),
                  toByteArray(png),
                );
                setPath("");
                setStrokes([]);
              }}
            />
          </Row>
        </>
      )}
      {tool === "Type" && (
        <>
          <Field
            placeholder="Type your name"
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
            ref={nameView}
            collapsable={false}
            style={{ padding: 6, alignSelf: "flex-start" }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ fontFamily: font, fontSize: 48, color }}
            >
              {name || "Alex Morgan"}
            </Text>
          </View>
          <Action
            primary
            label="Save name"
            disabled={!name.trim()}
            onPress={async () => {
              const { makeImageFromView, ImageFormat } =
                await import("@shopify/react-native-skia");
              const image = await makeImageFromView(nameView);
              if (!image) throw Error("No handwriting preview.");
              try {
                store(
                  "handwritten_name",
                  name,
                  image.encodeToBytes(ImageFormat.PNG),
                );
                setName("");
              } finally {
                image.dispose();
              }
            }}
          />
        </>
      )}
      {tool === "Stamp" && (
        <>
          {" "}
          <Text style={styles.body}>
            Choose a photo of your stamp on white paper. The white background
            will be removed when you apply it.
          </Text>
          <SealStudio
            save={(label, bytes) => store("company_stamp", label, bytes)}
          />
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
                    "Stamp · " + (assets.length + 1),
                    photo,
                  );
                  setPhoto(undefined);
                }}
              />
            </>
          )}
        </>
      )}{" "}
      {!!assets.length && (
        <Text style={styles.label}>SAVED INK · {assets.length}</Text>
      )}
      {[...assets]
        .sort((a, b) => Number(b.id === fav) - Number(a.id === fav))
        .map((a) => (
          <View key={a.id} style={styles.card}>
            <Image
              source={{ uri: new File(Paths.document, a.image_uri).uri }}
              resizeMode="contain"
              style={{ height: 72 }}
            />
            <Text style={styles.body}>{a.label}</Text>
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
                Alert.alert("Delete saved ink?", a.label, [
                  { text: "Cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => {
                      records(db).removeAsset(a.id);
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
