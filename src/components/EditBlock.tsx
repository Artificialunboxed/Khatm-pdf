import { tr } from "@/theme/locale";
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
import { themed, useColors } from "@/theme/tokens";

type Props = {
  loupe?: string;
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
  const c = useColors();
  const styles = useSheet();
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
          const next = {
            ...item,
            ...transform(item, view, dx / zoom, dy / zoom, resize),
          };
          if (!resize && item.kind !== "erase") {
            if (Math.abs(next.xRatio + next.wRatio / 2 - 0.5) < 0.009)
              next.xRatio = 0.5 - next.wRatio / 2;
            if (Math.abs(next.yRatio + next.hRatio / 2 - 0.5) < 0.009)
              next.yRatio = 0.5 - next.hRatio / 2;
          }
          return next;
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
  const diameter = 100 / props.zoom,
    half = diameter / 2;
  const anchorX = box.left + box.width / 2,
    anchorY = box.top + box.height;
  const mag = 2.5;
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
      {!!props.loupe && preview && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            zIndex: 10,
            overflow: "hidden",
            width: diameter,
            height: diameter,
            borderRadius: half,
            borderColor: c.accent,
            borderWidth: 1,
            backgroundColor: "#fff",
            left:
              12 +
              Math.max(0, Math.min(view.width - diameter, anchorX - half)) -
              box.left,
            top: box.top > diameter + 16 ? -diameter : box.height + 24,
          }}
        >
          <Image
            source={{ uri: props.loupe }}
            resizeMode="stretch"
            style={{
              position: "absolute",
              width: view.width * mag,
              height: view.height * mag,
              left: half - anchorX * mag,
              top: half - anchorY * mag,
            }}
          />
          <View
            style={{
              position: "absolute",
              width: diameter,
              height: 1,
              top: half,
              backgroundColor: c.accent,
            }}
          />
          <View
            style={{
              position: "absolute",
              height: diameter,
              width: 1,
              left: half,
              backgroundColor: c.accent,
            }}
          />
        </View>
      )}
      {preview &&
        item.kind !== "erase" &&
        Math.abs(preview.xRatio + preview.wRatio / 2 - 0.5) < 0.0001 && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: "50%",
              width: 1,
              top: -100,
              bottom: -100,
              backgroundColor: c.accent,
            }}
          />
        )}
      {preview &&
        item.kind !== "erase" &&
        Math.abs(preview.yRatio + preview.hRatio / 2 - 0.5) < 0.0001 && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: "50%",
              height: 1,
              left: -100,
              right: -100,
              backgroundColor: c.accent,
            }}
          />
        )}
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
              opacity: item.opacity ?? 1,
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
            accessibilityLabel={tr("Delete block")}
            hitSlop={6}
            style={[styles.handle, { top: 1 }]}
            onPress={remove}
          >
            <Text style={{ color: c.bgSurface }}>×</Text>
          </Pressable>
          <View
            accessibilityLabel={tr("Resize block")}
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
const useSheet = themed((c) =>
  StyleSheet.create({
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
  }),
);
