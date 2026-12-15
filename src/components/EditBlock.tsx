import { useRef, useState, useMemo, useLayoutEffect } from "react";
import {
  Image,
  View,
  Text,
  PanResponder,
  StyleSheet,
  Pressable,
} from "react-native";
import {
  screenRect,
  transform,
  fontPixels,
  type Size,
} from "@/utils/coordinates";
import type { Overlay } from "@/engines/pdfEngine";
import { colors as c } from "@/theme/tokens";

type Props = {
  zoom: number;
  item: Overlay;
  selected: boolean;
  page: Size;
  view: Size;
  select: () => void;
  edit: () => void;
  remove: () => void;
  commit: (item: Overlay, action: string) => void;
};
export function EditBlock(props: Props) {
  const { item, selected, page, view, remove } = props;
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const [preview, setPreview] = useState<Overlay>();
  const lastTap = useRef(0);
  const current = preview ?? item;
  const [drag, resizeHandle] = useMemo(
    () =>
      [false, true].map((resize) => {
        function moved(dx: number, dy: number) {
          const { item, view, zoom } = latest.current;
          return {
            ...item,
            ...transform(item, view, dx / zoom, dy / zoom, resize),
          };
        }
        return PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onPanResponderGrant: () => latest.current.select(),
          onPanResponderMove: (_, g) => {
            if (g.numberActiveTouches === 1) setPreview(moved(g.dx, g.dy));
          },
          onPanResponderRelease: (_, g) => {
            const { item, commit, edit } = latest.current;
            setPreview(undefined);
            if (Math.hypot(g.dx, g.dy) > 3) {
              lastTap.current = 0;
              commit(moved(g.dx, g.dy), resize ? "RESIZE" : "MOVE");
            } else if (!resize && item.kind === "text") {
              const now = Date.now();
              if (now - lastTap.current < 320) {
                lastTap.current = 0;
                edit();
              } else lastTap.current = now;
            }
          },
          onPanResponderTerminate: () => setPreview(undefined),
        }).panHandlers;
      }),
    [],
  );
  const box = screenRect(current, view);
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: box.left - 12,
        top: box.top - 12,
        width: box.width + 24,
        height: box.height + 24,
      }}
    >
      <View
        {...drag}
        accessibilityLabel={
          item.kind === "text"
            ? item.text
            : item.kind === "image"
              ? item.stamp
                ? "Stamp"
                : "Signature"
              : "Visual cover"
        }
        style={[
          styles.inner,
          {
            justifyContent: "flex-end",
            backgroundColor: item.kind === "erase" ? item.color : "transparent",
          },
        ]}
      >
        {item.kind === "image" && (
          <Image
            resizeMode="contain"
            style={{
              width: "100%",
              height: "100%",
              transform: [{ rotate: (item.rotationDeg ?? 0) + "deg" }],
            }}
            source={{ uri: "data:image/png;base64," + item.png }}
          />
        )}
        {item.kind === "text" && (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              color: item.color,
              fontFamily: item.handwritten ? "Allura" : undefined,
              fontSize: fontPixels(item.fontSize, page, view),
              includeFontPadding: false,
            }}
          >
            {item.text}
          </Text>
        )}
      </View>
      {selected && (
        <>
          <View pointerEvents="none" style={[styles.inner, styles.outline]} />
          <Pressable
            accessibilityLabel="Delete block"
            hitSlop={6}
            style={[styles.handle, { top: 1 }]}
            onPress={remove}
          >
            <Text style={{ color: c.bgSurface }}>×</Text>
          </Pressable>
          <View
            accessibilityLabel="Resize block"
            {...resizeHandle}
            style={[styles.handle, { bottom: 1, right: 1 }]}
          >
            <Text style={{ color: c.bgSurface }}>↘</Text>
          </View>
        </>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  inner: { position: "absolute", left: 12, right: 12, top: 12, bottom: 12 },
  outline: { borderColor: c.accent, borderWidth: 1, borderStyle: "dashed" },
  handle: {
    position: "absolute",
    right: 1,
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.accent,
    borderRadius: 11,
  },
});
