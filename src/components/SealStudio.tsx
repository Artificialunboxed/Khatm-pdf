import { tr } from "@/theme/locale";
import { useRef, useState } from "react";
import { View, Text } from "react-native";
import Svg, { Circle, Text as Ink, Line } from "react-native-svg";
import { toByteArray } from "base64-js";
import { Action, Row, Field } from "./Controls";
import { usePaper } from "./Paper";
export function SealStudio({
  save,
}: {
  save: (label: string, data: Uint8Array) => void;
}) {
  const styles = usePaper();
  const [title, name] = useState(""),
    [label, set] = useState(() => tr("APPROVED")),
    [color, ink] = useState("#1E40AF"),
    [sub, detail] = useState("");
  const svg = useRef<Svg>(null);
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{tr("Company seal")}</Text>
      <Field
        placeholder="Business name"
        maxLength={23}
        value={title}
        onChangeText={name}
      />
      <Field
        placeholder="Center text"
        value={label}
        maxLength={14}
        onChangeText={set}
      />
      <Field
        placeholder="Registration or city"
        value={sub}
        maxLength={21}
        onChangeText={detail}
      />
      <Row>
        {["Royal", "Black", "Red"].map((n, i) => (
          <Action
            key={n}
            label={n}
            onPress={() => ink(["#1E40AF", "#171715", "#A02A2A"][i])}
          />
        ))}
      </Row>
      <View
        style={{
          alignSelf: "center",
          backgroundColor: "white",
          borderRadius: 12,
        }}
      >
        <Svg width={224} height={224} viewBox="0 0 240 240" ref={svg}>
          {[108, 100].map((r) => (
            <Circle
              key={r}
              cx={120}
              cy={120}
              r={r}
              stroke={color}
              strokeWidth={r === 108 ? 5 : 1.7}
              fill="none"
            />
          ))}
          {[95, 145].map((y) => (
            <Line
              key={y}
              x1={27}
              x2={213}
              y1={y}
              y2={y}
              stroke={color}
              strokeWidth={2}
            />
          ))}
          {[
            [title || tr("YOUR COMPANY"), 78, 17],
            [label, 129, 28],
            [sub || "★  ★  ★", 176, 16],
          ].map(([text, y, h]) => (
            <Ink
              key={y}
              x={120}
              y={Number(y)}
              fontWeight="bold"
              fontSize={Math.min(
                Number(h),
                215 / Math.max(1, String(text).length),
              )}
              textAnchor="middle"
              fill={color}
            >
              {String(text).toUpperCase()}
            </Ink>
          ))}
        </Svg>
      </View>
      <Action
        primary
        disabled={!title.trim() || !label.trim()}
        label="Save company seal"
        onPress={async () => {
          const b = await new Promise<string>((resolve, reject) =>
            svg.current
              ? svg.current.toDataURL(resolve, { width: 800, height: 800 })
              : reject(Error()),
          );
          save(title + " · " + label, toByteArray(b));
          name("");
        }}
      />
    </View>
  );
}
