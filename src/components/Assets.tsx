import { Image, Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { records, type Stamp } from "@/db/queries";
import { Action, Row } from "./Controls";
import { styles } from "./Paper";
import { presets, type Preset } from "@/engines/inkRealism";
import { useAppStore } from "@/store/useAppStore";

export function Presets({
  value,
  choose,
}: {
  value: Preset;
  choose: (p: Preset) => unknown;
}) {
  const pro = useAppStore((v) => v.pro);
  return (
    <Row>
      {presets.map((p) => (
        <Action
          key={p}
          label={p}
          primary={value === p}
          onPress={() =>
            p === "Natural Press" || pro ? choose(p) : router.push("/paywall")
          }
        />
      ))}
    </Row>
  );
}
export function Assets({
  kind,
  onPick,
  selected = [],
}: {
  kind?: "sign" | "stamp";
  onPick: (a: Stamp) => unknown;
  selected?: string[];
}) {
  const db = useSQLiteContext();
  const list = records(db)
    .assets()
    .filter(
      (a) => !kind || (a.type === "company_stamp") === (kind === "stamp"),
    );
  return (
    <View style={{ gap: 12 }}>
      {!list.length && (
        <Text style={styles.body}>Save an asset in Insert first.</Text>
      )}
      {list.map((a) => (
        <View key={a.id} style={styles.card}>
          <Image
            source={{ uri: new File(Paths.document, a.image_uri).uri }}
            style={{ height: 72 }}
            resizeMode="contain"
          />
          <Action
            primary={selected.includes(a.id)}
            label={a.label}
            onPress={() => onPick(a)}
          />
        </View>
      ))}
    </View>
  );
}
