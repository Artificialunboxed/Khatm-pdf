import { tr } from "@/theme/locale";
import { useState } from "react";
import { Text, View, Alert } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { useAppStore } from "@/store/useAppStore";
import { router } from "expo-router";
import { Page, usePaper } from "@/components/Paper";
import { Action, Field } from "@/components/Controls";
import { library, type Document } from "@/db/queries";
import { local, persist } from "@/db/files";
import { record } from "@/db/editor";
import { toByteArray } from "base64-js";
import * as Secure from "expo-secure-store";
import { options } from "@/engines/credentials";
type State = {
  role: "owner" | "editor" | "viewer";
  name: string;
  files: { id: string; title: string; author: string }[];
};
const origin = process.env.EXPO_PUBLIC_TEAM_URL;
const slot = "khatm.team.access.v1";
export default function Workspace() {
  const styles = usePaper();
  const db = useSQLiteContext(),
    team = useAppStore((s) => s.team);
  const [key, enter] = useState(""),
    [status, set] = useState<State>();
  async function send(op: string, body: Record<string, string> = {}) {
    if (!team || !origin || !/^https:\/\/[\w.-]+$/.test(origin))
      throw Error("Team service unavailable.");
    const token = key.trim() || (await Secure.getItemAsync(slot));
    if (!token) throw Error("Enter your member key.");
    const response = await fetch(origin + "/" + op, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw Error("Check workspace access and permissions.");
    const data = await response.json();
    if (key.trim()) {
      await Secure.setItemAsync(slot, token, options);
      enter("");
    }
    if (data.files) set(data);
    return data;
  }
  async function upload(doc: Document) {
    const f = local(doc);
    if (f.size > 10485760) throw Error("Maximum 10 MB per team file.");
    await send("upload", { title: doc.title, pdf: await f.base64() });
    record(db, doc, "TEAM_UPLOAD");
  }
  if (!team)
    return (
      <Page>
        <Action
          label="Quick Edit"
          onPress={() => router.navigate("/")}
        />
      </Page>
    );
  return (
    <Page title="Shared folder">
      <Text style={styles.body}>
        {tr(
          "Upload only documents all workspace members may read. Each download creates an independent copy on this device.",
        )}
      </Text>
      {!origin ? (
        <Text style={styles.meta}>
          {tr("This build has no connected team service.")}
        </Text>
      ) : (
        <>
          {!status && (
            <Field
              secureTextEntry
              placeholder="Member key"
              value={key}
              onChangeText={enter}
            />
          )}
          <Action
            primary
            label={status ? "Refresh" : "Connect"}
            onPress={() => send("list")}
          />
          {status && (
            <>
              <Text style={styles.heading}>
                {status.name} · {status.role}
              </Text>
              <Action
                quiet
                label="Disconnect"
                onPress={async () => {
                  await Secure.deleteItemAsync(slot);
                  set(undefined);
                }}
              />
              {status.files.map((f) => (
                <View style={styles.card} key={f.id}>
                  <Text style={styles.body}>
                    {f.title} · {f.author}
                  </Text>
                  <Action
                    label="Save to my Folder"
                    onPress={async () => {
                      const data = await send("download", { id: f.id });
                      await persist(
                        db,
                        f.title,
                        toByteArray(data.pdf),
                        "imported",
                        "TEAM_DOWNLOAD",
                      );
                      Alert.alert(tr("Saved to Folder"));
                    }}
                  />
                  {status.role === "owner" && (
                    <Action
                      danger
                      label="Remove shared copy"
                      onPress={() =>
                        Alert.alert(tr("Remove for everyone?"), f.title, [
                          { text: "Cancel" },
                          {
                            text: "Remove",
                            style: "destructive",
                            onPress: () =>
                              send("delete", { id: f.id }).catch(() =>
                                Alert.alert(tr("Removal failed")),
                              ),
                          },
                        ])
                      }
                    />
                  )}
                </View>
              ))}
              {status.role !== "viewer" && (
                <>
                  <Text style={styles.heading}>{tr("Share with team")}</Text>
                  {library(db)
                    .list()
                    .map((doc) => (
                      <Action
                        key={doc.id}
                        label={"Upload · " + doc.title}
                        onPress={() => upload(doc)}
                      />
                    ))}
                </>
              )}
            </>
          )}
        </>
      )}
    </Page>
  );
}
