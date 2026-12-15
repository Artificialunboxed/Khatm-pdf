import { useState } from "react";
import { View, Text } from "react-native";
import { randomUUID } from "expo-crypto";
import * as Mail from "expo-mail-composer";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Page, styles } from "@/components/Paper";
import { Action, Field, Row } from "@/components/Controls";
import { library } from "@/db/queries";
import { local, shareFiles } from "@/db/files";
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
  const db = useSQLiteContext(),
    { id } = useLocalSearchParams<{ id?: string }>(),
    docs = library(db),
    doc = id && docs.get(id);
  const [email, enter] = useState("");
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
      <Text style={styles.body}>
        Send the PDF to your signer. Confirm sending here, then attach and
        review their reply. Tracking is manual and does not verify identity or
        delivery.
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
          <Action
            primary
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
          Start a request from Tools on any PDF in Folder.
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
          {(r.status === "draft" || r.status === "pending") && (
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
