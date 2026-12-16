import {
  type PropsWithChildren,
  useMemo,
  useRef,
  useLayoutEffect,
} from "react";
import { StyleSheet } from "react-native";
import { GestureDetector, Gesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import type { Size } from "@/utils/coordinates";
import { zoomOffset } from "@/utils/coordinates";

export function PageZoom({
  children,
  view,
  viewport,
  zoom,
  setZoom,
  deselect,
}: PropsWithChildren<{
  view: Size;
  viewport: Size;
  zoom: number;
  setZoom: (value: number) => void;
  deselect: () => void;
}>) {
  const scale = useSharedValue(zoom);
  const x = useSharedValue(0),
    y = useSharedValue(0);
  const origin = useRef({ x: 0, y: 0, zoom: 1 });
  const { width, height } = view;
  const { width: vw, height: vh } = viewport;
  const animated = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: scale.value },
    ],
  }));
  useLayoutEffect(() => {
    scale.value = zoom;
    const offset = zoomOffset(
      { width, height },
      { width: vw, height: vh },
      zoom,
      x.value,
      y.value,
    );
    x.value = offset.x;
    y.value = offset.y;
  }, [width, height, vw, vh, zoom, x, y, scale]);
  const gesture = useMemo(() => {
    function move(dx: number, dy: number) {
      const offset = zoomOffset(
        { width, height },
        { width: vw, height: vh },
        scale.value,
        dx,
        dy,
      );
      x.value = offset.x;
      y.value = offset.y;
    }
    const drag = Gesture.Pan()
      .maxPointers(1)
      .runOnJS(true)
      .onStart(() => {
        origin.current = { x: x.value, y: y.value, zoom: scale.value };
      })
      .onUpdate((e) =>
        move(
          origin.current.x + e.translationX,
          origin.current.y + e.translationY,
        ),
      );
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onStart(() => {
        origin.current = { x: x.value, y: y.value, zoom: scale.value };
      })
      .onUpdate((e) => {
        scale.value = Math.min(3, Math.max(1, origin.current.zoom * e.scale));
        move(origin.current.x, origin.current.y);
      })
      .onFinalize(() => setZoom(Math.round(scale.value * 10) / 10));
    return Gesture.Race(
      pinch,
      drag,
      Gesture.Tap()
        .runOnJS(true)
        .onEnd(() => deselect()),
    );
  }, [width, height, vw, vh, deselect, setZoom, x, y, scale]);
  return (
    <Animated.View style={[view, animated, { direction: "ltr" }]}>
      <GestureDetector gesture={gesture}>
        <Animated.View collapsable={false} style={StyleSheet.absoluteFill} />
      </GestureDetector>
      {children}
    </Animated.View>
  );
}
