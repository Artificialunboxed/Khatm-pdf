import { ScrollView, StyleSheet, Text, View } from "react-native";
import type { PropsWithChildren } from "react";
import type { LucideIcon } from "lucide-react-native";
import { colors as c, space as s, type, radius } from "@/theme/tokens";

export function Page({
  title,
  children,
  scrollEnabled,
}: PropsWithChildren<{ title?: string; scrollEnabled?: boolean }>) {
  return (
    <ScrollView
      scrollEnabled={scrollEnabled}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.page}
    >
      {title && (
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      )}
      {children}
    </ScrollView>
  );
}

export function Empty({
  icon: Icon,
  title,
  children,
}: PropsWithChildren<{ icon: LucideIcon; title: string }>) {
  return (
    <View style={styles.empty}>
      <View style={styles.seal}>
        <Icon size={32} strokeWidth={1.5} color={c.accent} />
      </View>
      <Text style={styles.heading}>{title}</Text>
      <Text style={[styles.body, { textAlign: "center" }]}>{children}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  page: { padding: s.lg, gap: s.md, flexGrow: 1 },
  title: { ...type.title, color: c.inkPrimary, marginBottom: s.sm },
  heading: { ...type.heading, color: c.inkPrimary, textAlign: "center" },
  body: { ...type.body, color: c.inkSecondary },
  label: { ...type.caption, color: c.accent },
  empty: {
    alignItems: "center",
    gap: s.sm,
    marginTop: s.xl,
    marginBottom: s.lg,
    alignSelf: "center",
    maxWidth: 310,
  },
  seal: {
    padding: s.lg,
    backgroundColor: c.accentSoft,
    borderRadius: radius.pill,
    marginBottom: s.md,
  },
  row: {
    flexDirection: "row",
    gap: s.md,
    alignItems: "center",
    borderBottomWidth: 1,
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
});
