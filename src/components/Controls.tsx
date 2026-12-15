import {
  Pressable,
  Text,
  TextInput,
  View,
  Alert,
  type TextInputProps,
} from "react-native";
import { type PropsWithChildren, useState, useRef } from "react";
import { colors as c, space as s, type, radius } from "@/theme/tokens";
export function Action({
  label,
  onPress,
  primary,
  disabled,
  danger,
}: {
  label: string;
  onPress: () => unknown;
  primary?: boolean;
  disabled?: boolean;
  danger?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  async function run() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await onPress();
    } catch (err) {
      Alert.alert(
        "Couldn’t complete action",
        err instanceof Error ? err.message : "Try again.",
      );
    } finally {
      setBusy(false);
      running.current = false;
    }
  }
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={run}
      style={({ pressed }) => ({
        paddingHorizontal: 12,
        paddingVertical: 10,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: radius.md,
        backgroundColor: primary ? c.accent : c.accentSoft,
        opacity: pressed || disabled || busy ? 0.55 : 1,
      })}
    >
      <Text
        style={{
          ...type.body,
          fontWeight: "600",
          color: primary ? c.bgSurface : danger ? c.danger : c.accent,
        }}
      >
        {label}
      </Text>
    </Pressable>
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
  return (
    <TextInput
      placeholderTextColor={c.inkSecondary}
      autoCapitalize="none"
      autoCorrect={false}
      style={{
        ...type.body,
        backgroundColor: c.bgSubtle,
        padding: s.md,
        borderRadius: radius.md,
        color: c.inkPrimary,
      }}
      {...props}
    />
  );
}
