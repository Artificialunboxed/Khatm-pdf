import { useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { File, Paths } from "expo-file-system";
import { launchImageLibraryAsync } from "expo-image-picker";
import { randomUUID } from "expo-crypto";
import { printToFileAsync } from "expo-print";
import { imagesToPdf, inspectPages } from "@/engines/pdfEngine";
import { extract, nativePdf } from "@/engines/nativePdf";
import { library } from "@/db/queries";
import { record } from "@/db/editor";
import { shareFiles, persist, local } from "@/db/files";
import { useAppStore } from "@/store/useAppStore";
import { Action, Row, Field } from "@/components/Controls";
import { Page, styles } from "@/components/Paper";

// Escape everything first. Only inert formatting tags are allowed in notes.
function format(note: string) {
  const body = note
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(
      /&lt;(\/?(?:h[1-6]|b|strong|i|em|p|ul|ol|li|br|u|blockquote))&gt;/gi,
      "<$1>",
    )
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br>");
  return (
    '<!doctype html><html><head><meta charset="utf-8"><style>body{padding:40px;font:16px/1.5 sans-serif;overflow-wrap:anywhere}</style></head><body>' +
    body +
    "</body></html>"
  );
}
export default function Convert() {
  const { id, page } = useLocalSearchParams<{ id?: string; page?: string }>();
  const db = useSQLiteContext(),
    pro = useAppStore((v) => v.pro);
  const doc = id ? library(db).get(id) : null;
  const [note, setNote] = useState(""),
    [title, setTitle] = useState("");
  const [all, setAll] = useState(!page),
    [number, setNumber] = useState(page ?? "1");
  async function create(photo: boolean) {
    let data: Uint8Array;
    if (photo) {
      const result = await launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        orderedSelection: true,
      });
      if (result.canceled) return;
      data = await imagesToPdf(result.assets.map((a) => a.uri));
    } else {
      if (!pro) return router.push("/paywall");
      const tmp = new File(
        (await printToFileAsync({ html: format(note) })).uri,
      );
      try {
        data = await tmp.bytes();
      } finally {
        tmp.delete();
      }
    }
    const saved = await persist(
      db,
      (title.trim() || "Converted") + ".pdf",
      data,
      "converted",
      "CONVERT",
    );
    router.replace({ pathname: "/editor/[id]", params: { id: saved.id } });
  }
  async function exportFile(ext: "png" | "jpg" | "txt" | "md") {
    if (!doc) return;
    if (!pro) return router.push("/paywall");
    const uri = local(doc).uri,
      files: File[] = [],
      prefix = "Khatm-export-" + randomUUID();
    if (ext === "txt" || ext === "md") {
      const text =
        db
          .getAllSync<{ content: string }>(
            "SELECT content FROM ocr_pages WHERE document_id=? ORDER BY page",
            doc.id,
          )
          .map((p) => p.content)
          .join("\n\n")
          .trim() || (await extract(uri));
      const file = new File(Paths.cache, prefix + "." + ext);
      file.create();
      file.write(ext === "md" ? "# " + doc.title + "\n\n" + text : text);
      files.push(file);
    } else {
      const count = (await inspectPages(await local(doc).bytes())).length;
      const start = all ? 0 : Number(number) - 1;
      if (!Number.isInteger(start) || start < 0 || start >= count)
        throw Error("Enter a page from 1 to " + count);
      for (let i = start; i < (all ? count : start + 1); i++) {
        const target = new File(
          Paths.cache,
          prefix + "-page-" + (i + 1) + "." + ext,
        );
        await nativePdf().render(uri, i, target.uri, ext === "jpg", 3000, 96);
        files.push(target);
      }
    }
    record(db, doc, "CONVERT");
    await shareFiles(db, [doc], files);
  }
  return (
    <Page>
      {doc && (
        <>
          <Text style={styles.heading}>{doc.title}</Text>
          <Row>
            <Action
              label="All pages"
              primary={all}
              onPress={() => setAll(true)}
            />
            <Action
              label="One page"
              primary={!all}
              onPress={() => setAll(false)}
            />
          </Row>
          {!all && (
            <Field
              keyboardType="number-pad"
              value={number}
              onChangeText={setNumber}
              placeholder="Page number"
            />
          )}
          <Row>
            {(["png", "jpg", "txt", "md"] as const).map((ext) => (
              <Action
                key={ext}
                label={ext.toUpperCase()}
                onPress={() => exportFile(ext)}
              />
            ))}
          </Row>
          <Text style={styles.body}>
            Text exports include the entire selectable text layer, including
            visually covered content. Multiple images share as a ZIP.
          </Text>
        </>
      )}
      <Text style={styles.heading}>Create PDF</Text>
      <Field placeholder="File name" value={title} onChangeText={setTitle} />
      <Action
        primary
        label="Photos to PDF · select in order"
        onPress={() => create(true)}
      />
      <Field
        multiline
        numberOfLines={6}
        placeholder="Text, Markdown or basic HTML"
        value={note}
        onChangeText={setNote}
      />
      <Action
        disabled={!note.trim()}
        label="Save note as PDF"
        onPress={() => create(false)}
      />
    </Page>
  );
}
