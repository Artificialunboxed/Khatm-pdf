import { tr } from "@/theme/locale";
import { freeMarks } from "@/engines/access";
import { Crown } from "lucide-react-native";
import { Image, Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { records, type Stamp } from "@/db/queries";
import { Action, Row } from "./Controls";
import { usePaper } from "./Paper";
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
          icon={p !== "Natural Press" && !pro ? Crown : undefined}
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
  const styles = usePaper();
  const db = useSQLiteContext();
  const pro = useAppStore((v) => v.pro);
  const list = freeMarks(records(db).assets(), pro).filter(
    (a) => !kind || (a.type === "company_stamp") === (kind === "stamp"),
  );
  const preferred = (a: Stamp) =>
    records(db).setting("default:" + a.type) === a.id;
  list.sort((a, b) => Number(preferred(b)) - Number(preferred(a)));
  return (
    <View style={{ gap: 12 }}>
      {!list.length && (
        <Text style={styles.body}>
          {tr("Create your signature or stamp in Edit.")}
        </Text>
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
            label={(preferred(a) ? "★ " : "") + a.label}
            onPress={() => onPick(a)}
          />
        </View>
      ))}
    </View>
  );
}
