import { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useAppStore } from "@/store/useAppStore";
import { localLogin } from "@/engines/credentials";
import { Page, styles } from "@/components/Paper";
import { Action, Field } from "@/components/Controls";

export default function Settings() {
  const { ai, toggle, workspace, pro, team } = useAppStore();
  const [domain, setDomain] = useState(""),
    [user, setUser] = useState(""),
    [password, setPassword] = useState("");
  const db = useSQLiteContext();
  return (
    <Page>
      <Text style={styles.title}>
        {team ? "Vellum Team" : pro ? "Vellum Pro" : "Free forever"}
      </Text>
      <Action
        primary
        label="Plans & purchases"
        onPress={() => router.push("/paywall")}
      />
      <Action
        label={ai ? "AI mode · Switch to Normal" : "Normal · Enable AI mode"}
        onPress={toggle}
      />
      <Action
        label="Edit history"
        onPress={() => router.push("/settings/history")}
      />
      <Action
        label="Vault security & auto-wipe"
        onPress={() => router.navigate("/vault")}
      />
      <View style={styles.card}>
        <Text style={styles.heading}>Team workspace</Text>
        <Text style={styles.body}>
          Local workspace on this device. First login creates a seat. No cloud
          sync or domain ownership verification.
        </Text>
        {!team ? (
          <Action
            label="View Team plan"
            onPress={() => router.push("/paywall")}
          />
        ) : workspace ? (
          <>
            <Text>{workspace}</Text>
            <Action
              label="Sign out"
              onPress={() => useAppStore.setState({ workspace: undefined })}
            />
          </>
        ) : (
          <>
            <Field
              placeholder="company.com"
              value={domain}
              onChangeText={setDomain}
            />
            <Field placeholder="User ID" value={user} onChangeText={setUser} />
            <Field
              placeholder="Password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            <Action
              label="Sign in or join"
              onPress={async () => {
                useAppStore.setState({
                  workspace: await localLogin(db, domain, user, password),
                });
                setPassword("");
              }}
            />
          </>
        )}
      </View>
    </Page>
  );
}
