import { Tabs, Link } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Star,
  Folder,
  PenTool,
  Shield,
  Settings,
  type LucideIcon,
} from "lucide-react-native";
import { colors as c, space as s, type, radius } from "@/theme/tokens";
import { useMode } from "@/mode";

function Mode() {
  const { ai, toggle } = useMode();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="AI mode"
      accessibilityState={{ checked: ai }}
      onPress={toggle}
      hitSlop={6}
      style={{
        flexDirection: "row",
        padding: s.xs,
        borderRadius: radius.pill,
        backgroundColor: c.bgSubtle,
      }}
    >
      {["Normal", "AI"].map((label, index) => (
        <Text
          key={label}
          style={{
            ...type.caption,
            padding: s.sm,
            borderRadius: radius.pill,
            backgroundColor: ai === Boolean(index) ? c.bgSurface : c.bgSubtle,
            color: ai === Boolean(index) ? c.accent : c.inkSecondary,
          }}
        >
          {label}
        </Text>
      ))}
    </Pressable>
  );
}
function tab(title: string, Icon: LucideIcon) {
  const vault = title === "Vault";
  return {
    title,
    tabBarIcon: ({ color, size }: { color: string; size: number }) => (
      <Icon color={color} size={size} strokeWidth={1.7} />
    ),
    headerStyle: { backgroundColor: vault ? c.vaultBg : c.bgCanvas },
    headerTitle: () => (
      <View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ ...type.title, color: vault ? c.bgCanvas : c.inkPrimary }}
        >
          {title}
        </Text>
        {!vault && (
          <Text style={{ ...type.caption, color: c.success }}>● Offline</Text>
        )}
      </View>
    ),
    headerRight: () => (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: s.md,
          marginRight: s.md,
        }}
      >
        {!vault && <Mode />}
        <Link href="/settings" asChild>
          <Pressable accessibilityLabel="Settings" hitSlop={10}>
            <Settings color={vault ? c.bgCanvas : c.inkPrimary} size={22} />
          </Pressable>
        </Link>
      </View>
    ),
  };
}
export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerTitleAlign: "left",
        headerShadowVisible: false,
        tabBarStyle: {
          height: 60 + bottom,
          backgroundColor: c.bgCanvas,
          borderTopColor: c.border,
          borderTopWidth: 1,
          paddingTop: s.xs,
        },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.inkSecondary,
        sceneStyle: { backgroundColor: c.bgCanvas },
      }}
    >
      <Tabs.Screen name="index" options={tab("Quick View", Star)} />
      <Tabs.Screen name="insert" options={tab("Insert", PenTool)} />
      <Tabs.Screen name="folder" options={tab("Folder", Folder)} />
      <Tabs.Screen name="vault" options={tab("Vault", Shield)} />
    </Tabs>
  );
}
