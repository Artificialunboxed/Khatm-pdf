import { tr } from "@/theme/locale";
import { router } from "expo-router";
import { Text } from "react-native";
import { Page, usePaper } from "./Paper";
import { Action } from "./Controls";
export function ProGate({ title = "Khatm PDF Pro" }: { title?: string }) {
  const styles = usePaper();
  return (
    <Page title={title}>
      <Text style={styles.body}>
        {tr(
          "Unlock full editing, password protection, compression, AI and Vault with Pro.",
        )}
      </Text>
      <Action
        primary
        label="View Pro plans"
        onPress={() => router.push({ pathname: "/paywall", params: { feature: title } })}
      />
      <Action label="Quick Edit" onPress={() => router.navigate("/")} />
    </Page>
  );
}
