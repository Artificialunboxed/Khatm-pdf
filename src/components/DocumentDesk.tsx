import { tr } from "@/theme/locale";
import { reviewHeaders } from "@/engines/reviewAccess";
import { useState } from "react";
import { View, Text, Alert } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { Action, Row, Field } from "./Controls";
import { usePaper } from "./Paper";
import { Protect } from "./Protect";
import { library, type Document } from "@/db/queries";
import { local } from "@/db/files";
import { record } from "@/db/editor";
import {
  watermark,
  searchable,
  insights,
  comparePages,
} from "@/engines/intelligence";
import { readLayout } from "@/engines/vision";
import { useAppStore } from "@/store/useAppStore";
type Organizer = { collection: string; expiry: string; notification: string };
export function DocumentDesk({
  doc,
  save,
}: {
  doc: Document;
  save: (bytes: Uint8Array, name: string) => Promise<void>;
}) {
  const styles = usePaper();
  const db = useSQLiteContext(),
    libraryDB = library(db),
    ai = useAppStore((s) => s.ai);
  const initial = db.getFirstSync<Organizer>(
    "SELECT collection,expiry,notification FROM document_work WHERE id=?",
    doc.id,
  );
  const [collection, group] = useState(initial?.collection || ""),
    [date, remind] = useState(initial?.expiry || "");
  const [tool, pick] = useState(""),
    [text, write] = useState("Confidential"),
    [pages, load] = useState<string[]>([]),
    [question, ask] = useState(""),
    [report, result] = useState(""),
    [progress, status] = useState("");
  const info = insights(pages, question);
  const busy = async (fn: () => Promise<void>) => {
    status("Reading…");
    try {
      await fn();
    } finally {
      status("");
    }
  };
  const render = (n: number) => status("Reading page " + n);
  async function read(d: Document) {
    const cached = db.getAllSync<{ content: string }>(
      "SELECT content FROM ocr_pages WHERE document_id=? ORDER BY page",
      d.id,
    );
    if (cached.length === d.page_count) return cached.map((p) => p.content);
    const lines = await readLayout(d, render);
    return Array.from({ length: d.page_count }, (_, i) =>
      lines
        .filter((l) => l.pageIndex === i)
        .map((l) => l.text)
        .join("\n"),
    );
  }
  async function organize() {
    const before = db.getFirstSync<Organizer>(
      "SELECT notification FROM document_work WHERE id=?",
      doc.id,
    );
    let id: string | null = null;
    if (date || before?.notification) {
      const notifications = await import("expo-notifications");
      if (date) {
        const at = new Date(date + "T09:00:00");
        if (
          !/^\d{4}-\d\d-\d\d$/.test(date) ||
          !(at.getTime() > Date.now()) ||
          at.getDate() !== Number(date.slice(-2))
        )
          throw Error("Use a future date in YYYY-MM-DD format.");
        if (!(await notifications.requestPermissionsAsync()).granted)
          throw Error("Enable notification access to set a reminder.");
        id = await notifications.scheduleNotificationAsync({
          content: {
            title: "Khatm PDF",
            body: "A document is due today. Open Folder to review it.",
          },
          trigger: {
            type: notifications.SchedulableTriggerInputTypes.DATE,
            date: at,
          },
        });
      }
      if (before?.notification)
        await notifications.cancelScheduledNotificationAsync(
          before.notification,
        );
    }
    db.runSync(
      "INSERT INTO document_work(id,collection,expiry,notification) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET collection=excluded.collection,expiry=excluded.expiry,notification=excluded.notification",
      doc.id,
      collection.trim(),
      date,
      id,
    );
    record(db, doc, "ORGANIZE");
    Alert.alert(tr("Saved to Folder"));
  }
  async function online(task: string) {
    const url = process.env.EXPO_PUBLIC_AI_REVIEW_URL;
    if (!ai || !url?.startsWith("https://"))
      throw Error("Enable AI in Settings and configure a review service.");
    const response = await fetch(url, {
      method: "POST",
      headers: await reviewHeaders(),
      redirect: "error",
      body: JSON.stringify({
        task,
        question,

        text: pages
          .map((p, i) => "[Page " + (i + 1) + "] " + p)
          .join("\n")
          .slice(0, 25000),
      }),
    });
    const data = await response.json();
    if (!response.ok || typeof data.answer !== "string")
      throw Error("Review service unavailable.");
    result(data.answer);
    record(db, doc, "AI_REVIEW");
  }
  const buttons = [
    "Document insights",
    "Compare PDFs",
    "Searchable PDF",
    "Watermark",
    "Passwords & certificates",
    "Collections & reminders",
  ];
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.heading}>{tr("Document desk")}</Text>
      <Row>
        {buttons.map((b) => (
          <Action
            key={b}
            disabled={!!progress}
            label={b}
            primary={b === tool}
            onPress={() => {
              pick(tool === b ? "" : b);
              result("");
            }}
          />
        ))}
      </Row>
      {progress ? (
        <Text style={styles.body}>{progress}</Text>
      ) : (
        tool && (
          <View style={styles.card}>
            {tool === buttons[0] && (
              <>
                <Text style={styles.meta}>
                  {tr(
                    "Use saved OCR or read the pages locally. Check all suggested facts against the original.",
                  )}
                </Text>
                <Action
                  label="Summarize & extract invoice details"
                  onPress={() => busy(async () => load(await read(doc)))}
                />
                {!!pages.length && (
                  <>
                    <Text style={styles.heading}>{tr("Key lines")}</Text>
                    {info.summary.map((r, i) => (
                      <Text key={i} selectable style={styles.body}>
                        {tr("p.")}
                        {r.page} · {r.text}
                      </Text>
                    ))}
                    <Text style={styles.heading}>
                      {tr("Dates, totals & terms")}
                    </Text>
                    {info.facts.map((r, i) => (
                      <Text key={i} selectable style={styles.body}>
                        {tr("p.")}
                        {r.page} · {r.text}
                      </Text>
                    ))}
                    {!!info.title && (
                      <Action
                        label={"Rename to " + info.title}
                        onPress={() => {
                          libraryDB.rename(doc.id, info.title);
                          pick("");
                        }}
                      />
                    )}
                    <Field
                      placeholder="Find answers in the document"
                      value={question}
                      onChangeText={ask}
                    />
                    {info.hits.map((r, i) => (
                      <Text key={i} selectable style={styles.body}>
                        {tr("p.")}
                        {r.page} · {r.text}
                      </Text>
                    ))}
                    {ai && process.env.EXPO_PUBLIC_AI_REVIEW_URL && (
                      <>
                        <Text style={styles.meta}>
                          {tr(
                            "These actions send up to 25,000 characters and your question to the configured AI review service.",
                          )}
                        </Text>
                        {[
                          "Answer with page citations",
                          "Review contract risks",
                          "Translate to Arabic",
                          "Translate to Hindi",
                          "Translate to English",
                        ].map((t) => (
                          <Action
                            key={t}
                            label={t}
                            onPress={() => busy(() => online(t))}
                          />
                        ))}
                      </>
                    )}
                  </>
                )}
              </>
            )}
            {tool === buttons[1] && (
              <>
                <Text style={styles.meta}>
                  {tr(
                    "Select another PDF to compare OCR lines page by page. Visual and ordering changes can be missed.",
                  )}
                </Text>
                {libraryDB
                  .list()
                  .filter((d) => d.id !== doc.id)
                  .map((d) => (
                    <Action
                      key={d.id}
                      label={d.title}
                      onPress={() =>
                        busy(async () => {
                          const changes = comparePages(
                            await read(doc),
                            await read(d),
                          );
                          result(
                            changes
                              .map(
                                (c) =>
                                  "Page " +
                                  c.page +
                                  "\n" +
                                  c.removed
                                    .map((l) => "− " + l)
                                    .concat(c.added.map((l) => "+ " + l))
                                    .join("\n"),
                              )
                              .join("\n\n") || "No line differences found.",
                          );
                        })
                      }
                    />
                  ))}
              </>
            )}
            {tool === buttons[2] && (
              <>
                <Text style={styles.meta}>
                  {tr(
                    "For scanned Latin-script pages. An invisible OCR layer lets other PDF readers search and copy text.",
                  )}
                </Text>
                <Action
                  label="Create searchable copy"
                  onPress={() =>
                    busy(async () =>
                      save(
                        await searchable(
                          await local(doc).bytes(),
                          await readLayout(doc, render),
                        ),
                        "Searchable",
                      ),
                    )
                  }
                />
              </>
            )}
            {tool === buttons[3] && (
              <>
                <Row>
                  {["Confidential", "Draft", "Paid"].map((w) => (
                    <Action key={w} label={w} onPress={() => write(w)} />
                  ))}
                </Row>
                <Field value={text} onChangeText={write} maxLength={80} />
                <Action
                  label="Watermark all pages"
                  onPress={() =>
                    busy(async () =>
                      save(
                        await watermark(await local(doc).bytes(), text),
                        "Watermarked",
                      ),
                    )
                  }
                />
              </>
            )}
            {tool === buttons[4] && <Protect doc={doc} />}
            {tool === buttons[5] && (
              <>
                <Field
                  placeholder="Client or project"
                  value={collection}
                  onChangeText={group}
                />
                <Text style={styles.meta}>
                  {tr(
                    "Optional reminder at 9 am local time. Clear the date to cancel.",
                  )}
                </Text>
                <Field
                  value={date}
                  placeholder="YYYY-MM-DD"
                  onChangeText={remind}
                />
                <Action label="Save details" onPress={organize} />
              </>
            )}
            {!!report && (
              <Text selectable style={styles.body}>
                {report}
              </Text>
            )}
          </View>
        )
      )}
    </View>
  );
}
