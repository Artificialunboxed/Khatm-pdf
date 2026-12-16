import { accessKey } from "@/engines/reviewAccess";
import * as Secure from "expo-secure-store";
import {
  History,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  type LucideIcon,
} from "lucide-react-native";
import { Brand } from "@/components/Brand";
import { colors as c } from "@/theme/tokens";
import { useState } from "react";
import { Text, View, Switch, Pressable } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useAppStore } from "@/store/useAppStore";
import { localLogin } from "@/engines/credentials";
import { Page, styles } from "@/components/Paper";
import { Action, Field } from "@/components/Controls";

function Setting({
  icon: Icon,
  title,
  go,
}: {
  icon: LucideIcon;
  title: string;
  go: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" style={styles.row} onPress={go}>
      <Icon size={20} color={c.accent} />
      <Text style={[styles.body, { flex: 1, color: c.inkPrimary }]}>
        {title}
      </Text>
      <ChevronRight size={17} color={c.inkMuted} />
    </Pressable>
  );
}
export default function Settings() {
  const { ai, toggle, workspace, pro, team } = useAppStore();
  const [member, setMember] = useState("");
  const [domain, setDomain] = useState(""),
    [user, setUser] = useState(""),
    [password, setPassword] = useState("");
  const db = useSQLiteContext();
  return (
    <Page>
      <View style={[styles.card, { gap: 16 }]}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Brand />
          <Text style={[styles.label, { color: c.accent }]}>
            {team ? "TEAM" : pro ? "PRO" : "FREE"}
          </Text>
        </View>
        <Action
          label="Plans & purchases"
          onPress={() => router.push("/paywall")}
        />
      </View>
      <View style={[styles.card, { gap: 0, paddingVertical: 0 }]}>
        <Setting
          icon={ShieldCheck}
          title="Privacy and licenses"
          go={() => router.push("/settings/privacy")}
        />
        <Setting
          icon={History}
          title="Signature requests"
          go={() => router.push("/requests")}
        />
        <Setting
          icon={ShieldCheck}
          title="Encrypted backup"
          go={() => router.push("/backup")}
        />
        <Setting
          title="Edit history"
          icon={History}
          go={() => router.push("/settings/history")}
        />
        <Setting
          title="Vault security"
          icon={ShieldCheck}
          go={() => router.navigate("/vault")}
        />
        <View style={[styles.row, { borderBottomWidth: 0 }]}>
          <Sparkles size={20} color={c.accent} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.body, { color: c.inkPrimary }]}>AI mode</Text>
            <Text style={styles.meta}>Review only when you ask</Text>
          </View>
          <Switch
            accessibilityLabel="AI mode"
            value={ai}
            onValueChange={toggle}
            trackColor={{ true: c.accent, false: c.border }}
          />
        </View>
      </View>
      <View style={styles.card}>
        {ai && process.env.EXPO_PUBLIC_AI_MEMBER_ACCESS === "1" && (
          <>
            <Text style={styles.heading}>Private AI review</Text>
            <Field
              accessibilityLabel="Review member key"
              placeholder="Review member key"
              secureTextEntry
              autoCapitalize="none"
              value={member}
              onChangeText={setMember}
            />
            <Action
              label={member.trim() ? "Save review key" : "Forget review key"}
              onPress={async () => {
                if (member.trim())
                  await Secure.setItemAsync(accessKey, member.trim(), {
                    keychainAccessible: Secure.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
                  });
                else await Secure.deleteItemAsync(accessKey);
                setMember("");
              }}
            />
          </>
        )}
        <Text style={styles.heading}>Team workspace</Text>
        {process.env.EXPO_PUBLIC_TEAM_URL && (
          <Action
            label="Open shared folder"
            onPress={() => router.push("/workspace")}
          />
        )}
        <Text style={styles.body}>
          The first sign-in creates a seat on this device. Accounts stay local
          and domains are unverified.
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
