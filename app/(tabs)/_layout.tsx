import { TabMark } from "@/components/Motion";
import { tr } from "@/theme/locale";
import { Brand } from "@/components/Brand";
import { Tabs, Link } from "expo-router";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Star,
  Folder,
  PenTool,
  Shield,
  Settings,
  type LucideIcon,
} from "lucide-react-native";
import { useColors, type Palette, space as s, type } from "@/theme/tokens";

function tab(c: Palette, title: string, Icon: LucideIcon) {
  const vault = title === "Vault";
  return {
    title: tr(title),
    tabBarIcon: ({
      color,
      size,
      focused,
    }: {
      focused: boolean;
      color: string;
      size: number;
    }) => <TabMark Icon={Icon} focused={focused} color={color} size={size} />,
    headerStyle: { backgroundColor: vault ? c.vaultBg : c.bgCanvas },
    headerTitle: () => <Brand dark={vault} />,
    headerRight: () => (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: s.md,
          marginRight: s.md,
        }}
      >
        <Link href="/settings" asChild>
          <Pressable accessibilityLabel={tr("Settings")} hitSlop={10}>
            <Settings color={vault ? "#FAF9F6" : c.inkPrimary} size={22} />
          </Pressable>
        </Link>
      </View>
    ),
  };
}
export default function TabsLayout() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerTitleAlign: "left",
        headerShadowVisible: false,
        tabBarLabelStyle: { ...type.caption, fontSize: 11 },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 60 + bottom,
          backgroundColor: c.bgSurface,
          borderTopColor: c.border,
          borderTopWidth: 1,
          paddingTop: s.xs,
        },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.inkSecondary,
        sceneStyle: { backgroundColor: c.bgCanvas },
      }}
    >
      <Tabs.Screen name="index" options={tab(c, "Quick Edit", Star)} />
      <Tabs.Screen name="insert" options={tab(c, "Edit", PenTool)} />
      <Tabs.Screen name="folder" options={tab(c, "Folder", Folder)} />
      <Tabs.Screen name="vault" options={tab(c, "Vault", Shield)} />
    </Tabs>
  );
}
