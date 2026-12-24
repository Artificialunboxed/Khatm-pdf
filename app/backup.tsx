import { snapshotFilter } from "@/engines/snapshot";
import { tr } from "@/theme/locale";
import { ProGate } from "@/components/ProGate";
import { useAppStore } from "@/store/useAppStore";
import { useState } from "react";
import { Text, Alert } from "react-native";
import { File, Paths } from "expo-file-system";
import { getDocumentAsync } from "expo-document-picker";
import { getRandomBytes, randomUUID } from "expo-crypto";
import { shareAsync } from "expo-sharing";
import { useSQLiteContext } from "expo-sqlite";
import { Page, usePaper } from "@/components/Paper";
import { Action, Field } from "@/components/Controls";
import { library } from "@/db/queries";
import { local, persist } from "@/db/files";
import { pack, unpack } from "@/engines/archive";
import { record } from "@/db/editor";
export default function Backup() {
  const pro = useAppStore((v) => v.pro);
  return pro ? <Unlocked /> : <ProGate title="Encrypted backup" />;
}
function Unlocked() {
  const styles = usePaper();
  const db = useSQLiteContext(),
    docs = library(db).list();
  const [password, set] = useState(""),
    [repeat, confirm] = useState(""),
    [busy, status] = useState("");
  async function backup() {
    const file = new File(Paths.cache, "Khatm-" + randomUUID() + ".khatm");
    status("Encrypting…");
    try {
      file.create();
      const handle = file.open();
      try {
        await pack(
          password,
          getRandomBytes(32),
          docs.map((d) => ({
            title: d.title,
            pinned: !!d.is_pinned,
            size: local(d).size,
          })),
          async (i) => {
            status("Encrypting " + (i + 1) + " of " + docs.length);
            return local(docs[i]).bytes();
          },
          (bytes) => handle.writeBytes(bytes),
        );
      } finally {
        handle.close();
      }
      await shareAsync(file.uri, {
        mimeType: "application/octet-stream",
        dialogTitle: "Save encrypted backup",
      });
      docs.forEach((d) => record(db, d, "BACKUP_EXPORT"));
    } finally {
      status("");
      set("");
      confirm("");
    }
  }
  async function restore(sync = false) {
    const accept = snapshotFilter(docs, (doc) => local(doc).bytes());
    const choice = await getDocumentAsync({
      type: "*/*",
      copyToCacheDirectory: true,
    });
    if (choice.canceled) return;
    const file = new File(choice.assets[0].uri);
    let total = 0;
    status("Checking backup…");
    try {
      const handle = file.open();
      try {
        await unpack(
          password,
          file.size,
          (n) => handle.readBytes(n),
          () => {
            handle.offset = 0;
          },
          async (e, data) => {
            if (sync && !(await accept(e.title, data))) return;
            status("Restoring file " + (total + 1));
            await persist(db, e.title, data, "imported", "RESTORE", e.pinned);
            total++;
          },
        );
      } finally {
        handle.close();
      }
      Alert.alert(tr("Restored to Folder"), total + " PDFs added.");
    } catch {
      throw Error(
        total
          ? "Restore stopped after " + total + " PDFs. Check available space."
          : "Check the backup file, passphrase and available space.",
      );
    } finally {
      status("");
      set("");
      confirm("");
      if (file.uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/"))
        file.delete();
    }
  }
  return (
    <Page title="Encrypted backup">
      <Text style={styles.body}>
        {tr("Save all")}
        {docs.length}
        {tr(
          "Folder PDFs and pins to Files, iCloud Drive or another cloud app using the share sheet. This manual snapshot excludes Vault, signatures, stamps, profile details, OCR and history.",
        )}
      </Text>
      <Text style={styles.meta}>
        {tr(
          "AES-256-GCM · Keep the passphrase separately. It cannot be recovered. Delete local backup copies from share destinations when no longer needed.",
        )}
      </Text>
      {busy ? (
        <Text style={styles.heading}>{busy}</Text>
      ) : (
        <>
          <Field
            secureTextEntry
            placeholder="Passphrase · 12+ characters"
            value={password}
            onChangeText={set}
          />
          <Field
            secureTextEntry
            placeholder="Repeat for new backup"
            value={repeat}
            onChangeText={confirm}
          />
          <Action
            primary
            disabled={
              !docs.length || password.length < 12 || password !== repeat
            }
            label="Create & share backup"
            onPress={backup}
          />
          <Text style={styles.meta}>
            {tr(
              "To restore, enter only the original passphrase and choose a .khatm file. Each PDF is added as a new copy.",
            )}
          </Text>
          <Action
            disabled={password.length < 12}
            label="Restore from file"
            onPress={() => restore()}
          />
          <Text style={styles.meta}>
            {tr("Choose an encrypted snapshot from Files or your cloud drive. Sync adds new versions and skips identical files with the same name. It never replaces or deletes local PDFs.")}
          </Text>
          <Action
            disabled={password.length < 12}
            label="Sync from snapshot"
            onPress={() => restore(true)}
          />
        </>
      )}
    </Page>
  );
}
