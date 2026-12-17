import { forwardRef, useRef, useState, useImperativeHandle } from "react";
import {
  View,
  Text,
  StyleSheet,
  type GestureResponderEvent,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { tr } from "@/theme/locale";
import { useColors } from "@/theme/tokens";
import { usePaper } from "./Paper";
import { padPoint, startStroke, type Point } from "@/utils/signature";
type Stroke = { d: string; width: number };
type Pad = { undo: () => void; clear: () => void; png: () => Promise<string> };
export const SignaturePad = forwardRef<
  Pad,
  {
    color: string;
    pen: string;
    drawing: (v: boolean) => void;
    changed: (v: boolean) => void;
  }
>(function SignaturePad({ color, pen, drawing, changed }, ref) {
  const c = useColors(),
    styles = usePaper();
  const svg = useRef<Svg>(null);
  const bounds = useRef({ width: 0, height: 0 });
  const hand = useRef<ReturnType<typeof startStroke> | null>(null);
  const previous = useRef<Point | null>(null);
  const [lines, setLines] = useState<Stroke[]>([]);
  const [active, preview] = useState<Stroke | null>(null);
  const current = useRef<Stroke | null>(null);
  function replace(next: Stroke[]) {
    setLines(next);
    changed(next.length > 0);
  }
  useImperativeHandle(ref, () => ({
    undo: () => replace(lines.slice(0, -1)),
    clear: () => replace([]),
    png: () =>
      new Promise<string>((resolve, reject) =>
        svg.current
          ? svg.current.toDataURL(resolve)
          : reject(Error("No drawing")),
      ),
  }));
  function move({ nativeEvent: e }: GestureResponderEvent) {
    if (!hand.current || !current.current) return;
    const point = padPoint(hand.current, e.touches, bounds.current);
    if (!point) {
      previous.current = null;
      return;
    }
    const last = previous.current;
    if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.5) return;
    current.current = {
      ...current.current,
      d: current.current.d + (last ? " L " : " M ") + point.x + " " + point.y,
    };
    previous.current = point;
    preview(current.current);
  }
  function end() {
    if (current.current?.d.includes(" L "))
      replace([...lines, current.current]);
    hand.current = null;
    previous.current = null;
    current.current = null;
    preview(null);
    drawing(false);
  }
  return (
    <View
      style={{
        height: 184,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: "#fff",
        borderRadius: 16,
        overflow: "hidden",
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 20,
          right: 20,
          bottom: 38,
          borderBottomWidth: 1,
          borderBottomColor: "#ddd",
        }}
      >
        {!lines.length && !active && (
          <Text style={[styles.meta, { paddingBottom: 8, color: "#64625b" }]}>
            {tr("Sign here")}
          </Text>
        )}
      </View>
      <Svg ref={svg} pointerEvents="none" width="100%" height="100%">
        {lines.map((line, i) => (
          <Path
            key={i}
            d={line.d}
            stroke={color}
            strokeWidth={line.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ))}
        {active && (
          <Path
            d={active.d}
            stroke={color}
            strokeWidth={active.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        )}
      </Svg>
      <View
        testID="signature-pad"
        collapsable={false}
        style={StyleSheet.absoluteFill}
        onLayout={(e) => {
          bounds.current = e.nativeEvent.layout;
        }}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent: e }) => {
          hand.current = startStroke(e);
          previous.current = { x: e.locationX, y: e.locationY };
          current.current = {
            d: "M " + e.locationX + " " + e.locationY,
            width: pen === "Ballpoint" ? 1.5 : pen === "Gel" ? 2.7 : 3.3,
          };
          drawing(true);
          preview(current.current);
        }}
        onResponderMove={move}
        onResponderEnd={({ nativeEvent: e }) => {
          if (hand.current?.id === e.identifier) end();
        }}
        onResponderRelease={end}
        onResponderTerminate={end}
      />
    </View>
  );
});
