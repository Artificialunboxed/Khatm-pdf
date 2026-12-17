import { records } from "@/db/queries";
import {
  Alert,
  I18nManager,
  Text,
  View,
  Switch,
  Pressable,
} from "react-native";
import { tr } from "@/theme/locale";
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
import { useColors, useMode, loadMode } from "@/theme/tokens";
import { useState } from "react";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useAppStore } from "@/store/useAppStore";
import { localLogin } from "@/engines/credentials";
import { Page, usePaper } from "@/components/Paper";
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
  const c = useColors();
  const styles = usePaper();
  return (
    <Pressable accessibilityRole="button" style={styles.row} onPress={go}>
      <Icon size={20} color={c.accent} />
      <Text style={[styles.body, { flex: 1, color: c.inkPrimary }]}>
        {tr(title)}
      </Text>
      <ChevronRight size={17} color={c.inkMuted} />
    </Pressable>
  );
}
export default function Settings() {
  const c = useColors();
  const styles = usePaper();
  const { ai, toggle, workspace, pro, team } = useAppStore();
  const mode = useMode((s) => s.mode);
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
            {pro ? tr("PRO") : tr("FREE")}
          </Text>
        </View>
        <Text style={styles.heading}>{tr("Appearance")}</Text>
        <View
          style={{
            flexDirection: "row",
            backgroundColor: c.bgSubtle,
            padding: 4,
            borderRadius: 14,
          }}
        >
          {(["system", "light", "dark"] as const).map((value, i) => (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked: mode === value }}
              onPress={() => {
                try {
                  records(db).set("theme", value);
                  loadMode(value);
                } catch {
                  Alert.alert(tr("Could not save appearance"));
                }
              }}
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                minHeight: 44,
                borderRadius: 10,
                backgroundColor: mode === value ? c.bgSurface : "transparent",
              }}
            >
              <Text
                style={{
                  fontWeight: "600",
                  color: mode === value ? c.accent : c.inkSecondary,
                }}
              >
                {tr(["System", "Light", "Dark"][i])}
              </Text>
            </Pressable>
          ))}
        </View>
        <Action
          label="العربية / English"
          onPress={() =>
            Alert.alert(tr("Language"), tr("Restart the app to apply."), [
              ...(["ar", "en"] as const).map((lang) => ({
                text: lang === "ar" ? "العربية" : "English",
                onPress: () => {
                  records(db).set("language", lang);
                  I18nManager.allowRTL(lang === "ar");
                  I18nManager.forceRTL(lang === "ar");
                },
              })),
              { text: tr("Cancel"), style: "cancel" },
            ])
          }
        />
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
            <Text style={[styles.body, { color: c.inkPrimary }]}>
              {tr("AI mode")}
            </Text>
            <Text style={styles.meta}>{tr("Review only when you ask")}</Text>
          </View>
          <Switch
            accessibilityLabel={tr("AI mode")}
            value={ai}
            onValueChange={() => (pro ? toggle() : router.push("/paywall"))}
            trackColor={{ true: c.accent, false: c.border }}
          />
        </View>
      </View>
      <View style={styles.card}>
        {ai && process.env.EXPO_PUBLIC_AI_MEMBER_ACCESS === "1" && (
          <>
            <Text style={styles.heading}>{tr("Private AI review")}</Text>
            <Field
              accessibilityLabel={tr("Review member key")}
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
        {team && (
          <>
            <Text style={styles.heading}>{tr("Team workspace")}</Text>
            {process.env.EXPO_PUBLIC_TEAM_URL && (
              <Action
                label="Open shared folder"
                onPress={() => router.push("/workspace")}
              />
            )}
            <Text style={styles.body}>
              {tr(
                "The first sign-in creates a seat on this device. Accounts stay local and domains are unverified.",
              )}
            </Text>
            {workspace ? (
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
                <Field
                  placeholder="User ID"
                  value={user}
                  onChangeText={setUser}
                />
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
          </>
        )}
      </View>
    </Page>
  );
}
