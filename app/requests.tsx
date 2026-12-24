import { tr } from "@/theme/locale";
import { ProGate } from "@/components/ProGate";
import { useAppStore } from "@/store/useAppStore";
import { fromByteArray } from "base64-js";
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex } from "@noble/hashes/utils";
import { endpoint, requestSigning, checkedPdf } from "@/engines/signing";
import { useState } from "react";
import { View, Text } from "react-native";
import { randomUUID } from "expo-crypto";
import * as Mail from "expo-mail-composer";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Page, usePaper } from "@/components/Paper";
import { Action, Field, Row } from "@/components/Controls";
import { library, records } from "@/db/queries";
import { local, persist, shareFiles } from "@/db/files";
import { record } from "@/db/editor";
import { importWithId } from "@/db/importPdf";
type Request = {
  id: string;
  document_id: string | null;
  returned_id: string | null;
  recipient: string;
  title: string;
  status: "draft" | "pending" | "completed" | "cancelled";
  updated: number;
};
export default function Requests() {
  const pro = useAppStore((v) => v.pro);
  return pro ? <Unlocked /> : <ProGate title="Signature requests" />;
}
function Unlocked() {
  const styles = usePaper();
  const db = useSQLiteContext(),
    { id } = useLocalSearchParams<{ id?: string }>(),
    docs = library(db),
    doc = id && docs.get(id);
  const [email, enter] = useState("");
  const [access, keyInput] = useState("");
  const prefs = records(db);
  const audit = (id: string) => prefs.setting("link:" + id);
  async function refresh(r: Request) {
    const result = await requestSigning("status", { id: r.id }, access);
    if (prefs.setting("sent:" + r.id) !== result.digest)
      throw Error("The source fingerprint differs from the PDF you sent.");
    const data = checkedPdf(result);
    prefs.set(
      "link:" + r.id,
      result.events.map(([label, value]) => label + " · " + value).join("\n"),
    );
    if (data && !r.returned_id) {
      const signed = await persist(
        db,
        "Signed · " + r.title,
        data,
        "imported",
        "SIGNED_REPLY",
      );
      update(r, "completed", signed.id);
    } else update(r, "pending");
  }
  const list = () =>
    db.getAllSync<Request>(
      "SELECT * FROM signature_requests ORDER BY updated DESC",
    );
  const [rows, set] = useState(list);
  function update(
    r: Request,
    status: Request["status"],
    returned = r.returned_id,
  ) {
    db.runSync(
      "UPDATE signature_requests SET status=?,updated=?,returned_id=? WHERE id=?",
      status,
      Date.now(),
      returned,
      r.id,
    );
    set(list());
  }
  async function send(r: Request) {
    const source = r.document_id && docs.get(r.document_id);
    if (!source) throw Error("Original unavailable.");
    if (await Mail.isAvailableAsync()) {
      const result = await Mail.composeAsync({
        recipients: [r.recipient],
        subject:
          (r.status === "pending" ? "Reminder · " : "") +
          "Signature requested · " +
          r.title,
        body:
          "Please sign the attached PDF and reply with the signed copy. Reference " +
          r.id.slice(0, 8),
        attachments: [local(source).uri],
      });
      if (result.status === Mail.MailComposerStatus.SENT)
        record(db, source, "SIGN_REQUEST_SHARE");
    } else await shareFiles(db, [source]);
  }
  return (
    <Page>
      {endpoint && (
        <>
          <Text style={styles.heading}>{tr("Private signing links")}</Text>
          <Text style={styles.meta}>
            {tr(
              "Sending a link uploads the PDF and recipient to your signing service. Anyone with the link can sign once. Download the result here within seven days. The service records consent and file hashes.",
            )}
          </Text>
          <Field
            secureTextEntry
            placeholder="Workspace access key · saved on success"
            value={access}
            onChangeText={keyInput}
          />
        </>
      )}
      <Text style={styles.body}>
        {tr(
          "For manual tracking, send a PDF attachment. Confirm sending here, then attach and review their reply. Tracking is manual and does not verify identity or delivery.",
        )}
      </Text>
      {doc ? (
        <>
          <Text style={styles.heading}>{doc.title}</Text>
          <Field
            placeholder="Signer email"
            keyboardType="email-address"
            value={email}
            onChangeText={enter}
          />
          {endpoint && (
            <Action
              primary
              label="Upload & email signing link"
              disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}
              onPress={async () => {
                const id = randomUUID(),
                  source = local(doc),
                  now = Date.now();
                if (source.size > 10485760)
                  throw Error(
                    "Compress this PDF to under 10 MB for link signing.",
                  );
                const bytes = await source.bytes();
                const pdf = fromByteArray(bytes);
                const hash = bytesToHex(sha256(bytes));
                await requestSigning(
                  "send",
                  { id, email: email.trim(), pdf },
                  access,
                );
                db.runSync(
                  "INSERT INTO signature_requests VALUES(?,?,?,?,?,'pending',NULL,?)",
                  id,
                  doc.id,
                  email.trim(),
                  doc.title,
                  now,
                  now,
                );
                prefs.set("sent:" + id, hash);
                prefs.set("link:" + id, "Email accepted by provider");
                record(db, doc, "SIGN_LINK_SHARE");
                set(list());
                enter("");
                keyInput("");
              }}
            />
          )}
          <Action
            primary={!endpoint}
            label="Prepare request"
            disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}
            onPress={async () => {
              const key = randomUUID(),
                now = Date.now();
              db.runSync(
                "INSERT INTO signature_requests VALUES(?,?,?,?,?,'draft',NULL,?)",
                key,
                doc.id,
                email.trim(),
                doc.title,
                now,
                now,
              );
              const next = list();
              set(next);
              enter("");
              await send(next.find((r) => r.id === key)!);
            }}
          />
        </>
      ) : (
        <Text style={styles.meta}>
          {tr("Start a request from Tools on any PDF in Folder.")}
        </Text>
      )}
      {rows.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.meta}>
            {r.status.toUpperCase()} ·{" "}
            {new Date(r.updated).toLocaleDateString()} · {r.id.slice(0, 8)}
          </Text>
          <Text style={styles.heading}>{r.title}</Text>
          <Text style={styles.body}>{r.recipient}</Text>
          {r.returned_id && (
            <Action
              label="Review returned PDF"
              onPress={() =>
                router.push({
                  pathname: "/editor/[id]",
                  params: { id: r.returned_id! },
                })
              }
            />
          )}
          {!!audit(r.id) && (
            <>
              <Text selectable style={styles.meta}>
                {audit(r.id)}
              </Text>
              {r.status === "pending" && (
                <Row>
                  <Action
                    label="Refresh & download"
                    onPress={() => refresh(r)}
                  />
                  <Action
                    danger
                    quiet
                    label="Revoke link"
                    onPress={async () => {
                      await requestSigning("cancel", { id: r.id }, access);
                      prefs.set(
                        "link:" + r.id,
                        audit(r.id) + "\nRevoked · " + new Date().toISOString(),
                      );
                      update(r, "cancelled");
                    }}
                  />
                </Row>
              )}
            </>
          )}
          {!audit(r.id) && (r.status === "draft" || r.status === "pending") && (
            <Row>
              {r.document_id && (
                <Action
                  label={r.status === "draft" ? "Compose" : "Remind"}
                  onPress={() => send(r)}
                />
              )}
              {r.status === "draft" ? (
                <Action
                  label="Mark sent"
                  onPress={() => update(r, "pending")}
                />
              ) : (
                <>
                  <Action
                    label="Attach reply"
                    onPress={async () => {
                      const returned = await importWithId(db, false);
                      if (returned) update(r, "pending", returned);
                    }}
                  />
                  {r.returned_id && (
                    <Action
                      label="Confirm signed"
                      onPress={() => update(r, "completed")}
                    />
                  )}
                </>
              )}
              <Action
                quiet
                danger
                label="Cancel tracking"
                onPress={() => update(r, "cancelled")}
              />
            </Row>
          )}
        </View>
      ))}
    </Page>
  );
}
