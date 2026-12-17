import { usePressScale } from "./Motion";
import { tr } from "@/theme/locale";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  Text,
  TextInput,
  View,
  Alert,
  type TextInputProps,
} from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { FieldFocus } from "./KeyboardScroll";
import { useContext, type PropsWithChildren, useState, useRef } from "react";
import { night, useColors, space as s, type, radius } from "@/theme/tokens";
const MotionButton = Animated.createAnimatedComponent(Pressable);
export function Action({
  label,
  onPress,
  primary,
  disabled,
  danger,
  icon: Icon,
  quiet,
}: {
  label: string;
  onPress: () => unknown;
  primary?: boolean;
  disabled?: boolean;
  danger?: boolean;
  icon?: LucideIcon;
  quiet?: boolean;
}) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  const { scale, onPressIn, onPressOut } = usePressScale();
  const [pressed, press] = useState(false);
  const running = useRef(false);
  async function run() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await onPress();
    } catch (err) {
      Alert.alert(
        tr("Couldn’t complete action"),
        tr(err instanceof Error ? err.message : "Try again."),
      );
    } finally {
      setBusy(false);
      running.current = false;
    }
  }
  return (
    <MotionButton
      onPressIn={() => {
        press(true);
        onPressIn();
      }}
      onPressOut={() => {
        press(false);
        onPressOut();
      }}
      accessibilityRole="button"
      accessibilityLabel={tr(label)}
      accessibilityState={{ busy, disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={run}
      style={{
        transform: [{ scale }],
        flexDirection: "row",
        gap: 6,
        paddingHorizontal: quiet ? 6 : 14,
        paddingVertical: 10,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: radius.md,
        borderWidth: quiet || primary ? 0 : 1,
        borderColor: c.border,
        backgroundColor: primary
          ? c.accent
          : quiet
            ? "transparent"
            : c.bgSurface,
        opacity: disabled || busy ? 0.55 : pressed ? 0.82 : 1,
      }}
    >
      {busy ? (
        <ActivityIndicator
          size="small"
          color={primary ? c.bgSurface : c.accent}
        />
      ) : (
        Icon && (
          <Icon
            size={17}
            strokeWidth={1.75}
            color={primary ? c.bgSurface : c.accent}
          />
        )
      )}
      <Text
        style={{
          ...type.body,
          flexShrink: 1,
          textAlign: "center",
          fontWeight: "600",
          color: primary
            ? c.bgSurface
            : danger
              ? c.danger
              : quiet
                ? c.accent
                : c.inkPrimary,
        }}
      >
        {tr(label)}
      </Text>
    </MotionButton>
  );
}
export function Row({ children }: PropsWithChildren) {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: s.sm,
      }}
    >
      {children}
    </View>
  );
}
export function Field(props: TextInputProps) {
  const focus = useContext(FieldFocus);
  const ref = useRef<TextInput>(null);
  const c = useColors();
  return (
    <TextInput
      placeholderTextColor={c.inkSecondary}
      autoCapitalize="none"
      autoCorrect={false}
      underlineColorAndroid="transparent"
      selectionColor={c.accent}
      keyboardAppearance={c === night ? "dark" : "light"}
      {...props}
      ref={ref}
      onFocus={(event) => {
        focus(ref.current);
        props.onFocus?.(event);
      }}
      onBlur={(event) => {
        focus(null);
        props.onBlur?.(event);
      }}
      style={[
        {
          ...type.body,
          backgroundColor: c.bgSurface,
          borderColor: c.border,
          borderWidth: 1,
          padding: s.md,
          borderRadius: radius.md,
          color: c.inkPrimary,
        },
        props.style,
      ]}
      placeholder={props.placeholder ? tr(props.placeholder) : undefined}
    />
  );
}
