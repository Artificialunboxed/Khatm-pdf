import { shortcutDestination } from "@/utils/shortcut";
import { IncomingShare } from "@/components/IncomingShare";
import {
  initial as launchAction,
  setItems,
  addListener,
  type Action as ShortcutAction,
} from "expo-quick-actions";
import { Launch } from "@/components/Launch";
import { Welcome } from "@/components/Welcome";
import { useEffect } from "react";
import { Linking, Alert } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { initialize } from "@/engines/purchases";
import { nativePdf } from "@/engines/nativePdf";
import { persist } from "@/db/files";
import { Stack, router } from "expo-router";
import { SQLiteProvider, useSQLiteContext } from "expo-sqlite";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { migrate } from "@/db/schema";
import { dark, colors, handwriting } from "@/theme/tokens";

function Incoming() {
  const db = useSQLiteContext();
  useEffect(() => {
    try {
      for (const f of Paths.cache.list()) {
        if (
          f instanceof File &&
          /^(Khatm-(page-|export-)?[0-9a-f-]+(-page-[0-9]+)?\.|KhatmPDF-[0-9a-f-]+\.zip|khatm-pdf-history\.json)/i.test(
            f.name,
          ) &&
          f.modificationTime &&
          Date.now() - f.modificationTime > 3600000
        )
          f.delete();
      }
    } catch {
      /* Cache cleanup is best effort. */
    }
    initialize().catch(() => {
      /* Native store offline. Local document tools stay available. */
    });
    let alive = true;
    async function receive(url: string | null) {
      if (!url || !alive) return;
      const destination = shortcutDestination(url);
      if (destination) {
        router.navigate(destination);
        return;
      }
      if (!/^(file|content):\/\//i.test(url)) return;
      const tmp = new File(Paths.cache, "Khatm-page-" + randomUUID() + ".pdf");
      try {
        await nativePdf().receive(url, tmp.uri);
        const name = decodeURIComponent(
          url.split("?")[0].split("/").pop() ?? "",
        );
        const doc = await persist(
          db,
          /\.pdf$/i.test(name) ? name : "Incoming.pdf",
          await tmp.bytes(),
          "imported",
          "IMPORT",
        );
        if (alive)
          router.push({ pathname: "/editor/[id]", params: { id: doc.id } });
      } catch {
        Alert.alert("Cannot open PDF", "Try importing the PDF from Folder.");
      } finally {
        if (tmp.exists) tmp.delete();
      }
    }
    function shortcut(action: ShortcutAction) {
      if (action.id === "scan") router.push("/scan");
      if (action.id === "insert") router.navigate("/insert");
      if (action.id === "folder") router.navigate("/folder");
    }
    void setItems([
      { id: "scan", title: "Scan document", icon: "capturePhoto" },
      { id: "insert", title: "Signature studio", icon: "compose" },
      { id: "folder", title: "Open Folder", icon: "bookmark" },
    ]).catch(() => {});
    if (launchAction) shortcut(launchAction);
    const shortcuts = addListener(shortcut);
    Linking.getInitialURL().then(receive);
    // Only the simulator capture job selects routes from its fixture database.
    if (process.env.EXPO_PUBLIC_SCREENSHOT_BUILD === "1") {
      const fixture = db.getFirstSync<{ value: string }>(
        "SELECT value FROM app_settings WHERE key='captureRoute'",
      )?.value;
      if (fixture === "scan" || fixture === "templates")
        router.push(fixture === "scan" ? "/scan" : "/templates");
      if (fixture === "insert" || fixture === "vault")
        router.navigate(
          fixture === "insert" ? "/(tabs)/insert" : "/(tabs)/vault",
        );
    }
    const subscription = Linking.addEventListener("url", (event) =>
      receive(event.url),
    );
    return () => {
      alive = false;
      subscription.remove();
      shortcuts.remove();
    };
  }, [db]);
  return null;
}

export default function Layout() {
  const [ready, error] = useFonts(handwriting);
  if (!ready && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SQLiteProvider
        databaseName="vellum.db"
        onInit={async (db) => migrate(db)}
      >
        <StatusBar style={dark ? "light" : "dark"} />
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerTintColor: colors.inkPrimary,
            headerStyle: { backgroundColor: colors.bgCanvas },
            contentStyle: { backgroundColor: colors.bgCanvas },
            headerBackTitle: "Back",
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="settings/index" options={{ title: "Settings" }} />
          <Stack.Screen name="editor/[id]" options={{ headerShown: false }} />
          <Stack.Screen
            name="settings/history"
            options={{ title: "Edit history" }}
          />
          <Stack.Screen
            name="settings/privacy"
            options={{ title: "Privacy" }}
          />
          <Stack.Screen name="settings/terms" options={{ title: "Terms" }} />
          <Stack.Screen name="scan" options={{ title: "Scan" }} />
          <Stack.Screen name="tools" options={{ title: "PDF tools" }} />
          <Stack.Screen name="organize" options={{ title: "Organize pages" }} />
          <Stack.Screen
            name="redact"
            options={{ title: "Permanent redaction" }}
          />
          <Stack.Screen
            name="requests"
            options={{ title: "Signature requests" }}
          />
          <Stack.Screen name="backup" options={{ title: "Encrypted backup" }} />
          <Stack.Screen
            name="templates"
            options={{ title: "Business templates" }}
          />
          <Stack.Screen
            name="workspace"
            options={{ title: "Team workspace" }}
          />
          <Stack.Screen name="batch" options={{ title: "Batch" }} />
          <Stack.Screen name="convert" options={{ title: "Convert" }} />
          <Stack.Screen name="paywall" options={{ presentation: "modal" }} />
        </Stack>
        <Incoming />
        <IncomingShare />
        <Launch />
        <Welcome />
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}
