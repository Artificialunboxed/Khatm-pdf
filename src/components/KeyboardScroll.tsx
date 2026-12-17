import { createContext, useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Platform,
  ScrollView,
  type ScrollViewProps,
  type TextInput,
} from "react-native";

export const FieldFocus = createContext<(input: TextInput | null) => void>(
  () => {},
);
// RN measures the field relative to the scroll content, but the keyboard
// position is in window coordinates. Include the header and safe-area offset.
export function keyboardSpace(y: number, height: number, screenY: number) {
  const overlap = Math.max(0, Math.min(height, y + height - screenY));
  return {
    overlap,
    offset: y + Math.min(180, Math.max(0, height - overlap - 100)),
  };
}
export function KeyboardScroll({
  children,
  contentContainerStyle,
  ...props
}: ScrollViewProps) {
  const viewport = useRef<ScrollView>(null),
    focused = useRef<TextInput | null>(null);
  const [bottom, setBottom] = useState(0);
  const frame = useRef<number | undefined>(undefined);
  const reveal = useCallback(() => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const scroll = viewport.current;
      const metrics = Keyboard.metrics();
      if (!scroll || !metrics || !focused.current) return;
      scroll.getNativeScrollRef()?.measureInWindow((_x, y, _width, height) => {
        const input = focused.current;
        if (!input || !input.isFocused() || !Keyboard.isVisible()) return;
        // adjustResize may already have consumed all of the keyboard.
        const { overlap, offset } = keyboardSpace(y, height, metrics.screenY);
        if (Platform.OS === "android") setBottom(overlap);
        scroll
          .getScrollResponder()
          ?.scrollResponderScrollNativeHandleToKeyboard(input, offset, true);
      });
    });
  }, []);
  const focus = useCallback(
    (input: TextInput | null) => {
      focused.current = input;
      if (input) reveal();
    },
    [reveal],
  );
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", reveal);
    const hide = Keyboard.addListener("keyboardDidHide", () => setBottom(0));
    return () => {
      show.remove();
      hide.remove();
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, [reveal]);
  return (
    <FieldFocus.Provider value={focus}>
      <ScrollView
        ref={viewport}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "none"}
        automaticallyAdjustKeyboardInsets
        onLayout={reveal}
        contentContainerStyle={[
          contentContainerStyle,
          bottom > 0 && { paddingBottom: bottom + 44 },
        ]}
        {...props}
      >
        {children}
      </ScrollView>
    </FieldFocus.Provider>
  );
}
