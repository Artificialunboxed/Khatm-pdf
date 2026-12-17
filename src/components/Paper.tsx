import { tr } from "@/theme/locale";
import { KeyboardScroll } from "./KeyboardScroll";
import { StyleSheet, Text, View } from "react-native";
import type { PropsWithChildren } from "react";
import type { LucideIcon } from "lucide-react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { themed, useColors, space as s, type, radius } from "@/theme/tokens";
import { serif } from "./Brand";

export function Page({
  title,
  children,
  scrollEnabled,
  offline,
}: PropsWithChildren<{
  title?: string;
  scrollEnabled?: boolean;
  offline?: boolean;
}>) {
  const styles = usePaper();
  return (
    <KeyboardScroll
      scrollEnabled={scrollEnabled}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.page}
    >
      {title && (
        <View style={styles.head}>
          <Text accessibilityRole="header" style={styles.title}>
            {tr(title)}
          </Text>
          {offline && (
            <View style={styles.badge}>
              <View style={styles.dot} />
              <Text style={styles.meta}>{tr("Offline")}</Text>
            </View>
          )}
        </View>
      )}
      {children}
    </KeyboardScroll>
  );
}

export function Empty({
  icon: Icon,
  title,
  children,
}: PropsWithChildren<{ icon: LucideIcon; title: string }>) {
  const c = useColors();
  const styles = usePaper();
  return (
    <View style={styles.empty}>
      <View accessible={false} style={{ marginBottom: 16 }}>
        <Svg width={168} height={140} viewBox="0 0 168 140">
          <Rect
            x={30}
            y={22}
            width={86}
            height={105}
            rx={8}
            rotation={-12}
            origin="73,74"
            fill={c.bgSubtle}
            stroke={c.border}
          />
          <Rect
            x={52}
            y={12}
            width={86}
            height={111}
            rx={8}
            rotation={6}
            origin="95,68"
            fill={c.bgSurface}
            stroke={c.border}
          />
          <Path
            d="M72 35l26 3 M70 52l48 5 M69 61l39 4 M67 70l49 5 M64 104l49 5"
            stroke={c.border}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Path
            d="M60 100 C80 88 91 68 82 78 S61 111 84 94 Q90 88 87 98 Q99 88 97 97 L117 92"
            stroke={c.accent}
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
        <View style={styles.seal}>
          <Icon size={21} color={c.bgSurface} strokeWidth={1.6} />
        </View>
      </View>
      <Text style={[styles.title, { fontSize: 26, textAlign: "center" }]}>
        {tr(title)}
      </Text>
      <Text style={[styles.body, { textAlign: "center" }]}>
        {typeof children === "string" ? tr(children) : children}
      </Text>
    </View>
  );
}

export const usePaper = themed((c) =>
  StyleSheet.create({
    page: {
      paddingHorizontal: 20,
      paddingTop: s.md,
      paddingBottom: 44,
      gap: s.md,
      flexGrow: 1,
      maxWidth: 740,
      width: "100%",
      alignSelf: "center",
    },
    head: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: s.sm,
      marginBottom: s.sm,
    },
    title: {
      fontFamily: serif,
      fontSize: 33,
      letterSpacing: -1,
      color: c.inkPrimary,
      flexShrink: 1,
    },
    badge: { flexDirection: "row", alignItems: "center", gap: 6 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.success },
    meta: { ...type.caption, color: c.inkSecondary },
    heading: { ...type.heading, color: c.inkPrimary },
    body: { ...type.body, color: c.inkSecondary },
    label: {
      ...type.caption,
      fontWeight: "600",
      letterSpacing: 0.8,
      color: c.inkSecondary,
    },
    empty: {
      alignItems: "center",
      gap: s.sm,
      marginVertical: s.lg,
      alignSelf: "center",
      maxWidth: 292,
    },
    seal: {
      position: "absolute",
      bottom: 4,
      right: 12,
      padding: 11,
      borderRadius: radius.pill,
      backgroundColor: c.accent,
      borderWidth: 3,
      borderColor: c.bgCanvas,
    },
    row: {
      flexDirection: "row",
      gap: s.md,
      alignItems: "center",
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: c.border,
      paddingVertical: s.md,
    },
    card: {
      backgroundColor: c.bgSurface,
      padding: s.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.border,
      gap: s.sm,
    },
  }),
);
