import { tr } from "@/theme/locale";
import { useState, useEffect } from "react";
import { Text, View, Alert } from "react-native";
import * as Secure from "expo-secure-store";
import { fields, fillForm, type Profile } from "@/engines/documentTools";
import { usePaper } from "./Paper";
import { Action, Field, Row } from "./Controls";
const key = "khatm.profile.v1";
const today = () => new Date().toLocaleDateString();
export function ProfilePanel({
  insert,
  read,
  save,
}: {
  insert?: (value: string) => void;
  read?: () => Promise<Uint8Array>;
  save?: (data: Uint8Array) => Promise<void>;
}) {
  const styles = usePaper();
  const [profile, set] = useState<Profile>({ Date: today() });
  const [matches, show] =
    useState<{ name: string; value: string; include: boolean }[]>();
  const [ready, enable] = useState(false);
  useEffect(() => {
    Secure.getItemAsync(key)
      .then((v) => set({ ...JSON.parse(v || "{}"), Date: today() }))
      .catch(() => Alert.alert(tr("Profile unavailable")))
      .finally(() => enable(true));
  }, []);
  return (
    <>
      <Text style={styles.heading}>{tr("Autofill")}</Text>
      <Text style={styles.meta}>
        {insert
          ? tr("Tap a value to place it on this page.")
          : tr(
              "Preview matches for empty PDF form fields. For scans, use Autofill in the editor.",
            )}{" "}
        {tr("Only saved details stay on this device. The date resets daily.")}
      </Text>
      {fields.map((k) => (
        <View key={k} style={{ gap: 5 }}>
          <Text style={styles.meta}>{tr(k)}</Text>
          <Field
            editable={ready}
            accessibilityLabel={tr(k)}
            value={profile[k] ?? ""}
            maxLength={180}
            onChangeText={(v) => {
              set({ ...profile, [k]: v });
              show(undefined);
            }}
          />
          {insert && !!profile[k]?.trim() && (
            <Action
              quiet
              label={tr("Insert") + " " + tr(k)}
              onPress={() => insert(profile[k]!.trim())}
            />
          )}
        </View>
      ))}
      <Row>
        <Action
          disabled={!ready}
          label="Remember details"
          onPress={async () => {
            await Secure.setItemAsync(
              key,
              JSON.stringify({ ...profile, Date: undefined }),
              { keychainAccessible: Secure.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
            );
            Alert.alert(tr("Details saved"));
          }}
        />
        <Action
          disabled={!ready}
          quiet
          label="Forget"
          onPress={async () => {
            await Secure.deleteItemAsync(key);
            set({ Date: today() });
            show(undefined);
          }}
        />
      </Row>
      {read && (
        <Action
          primary
          label="Find matching fields"
          onPress={async () =>
            show(
              (await fillForm(await read(), profile)).matches.map((m) => ({
                ...m,
                include: !m.checkbox,
              })),
            )
          }
        />
      )}
      {matches?.length === 0 && (
        <Text style={styles.body}>{tr("No matching empty fields.")}</Text>
      )}
      {matches?.map((m) => (
        <Action
          key={m.name}
          label={(m.include ? "✓ " : "○ ") + m.name + " · " + m.value}
          onPress={() =>
            show(
              matches.map((t) => (t === m ? { ...m, include: !m.include } : t)),
            )
          }
        />
      ))}
      {matches?.some((m) => m.include) && read && save && (
        <Action
          primary
          label="Save filled copy"
          onPress={async () => {
            const result = await fillForm(
              await read(),
              profile,
              matches.filter((m) => m.include).map((m) => m.name),
            );
            if (result.data) await save(result.data);
          }}
        />
      )}
    </>
  );
}
