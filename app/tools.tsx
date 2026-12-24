import { tr } from "@/theme/locale";
import { ProGate } from "@/components/ProGate";
import { useAppStore } from "@/store/useAppStore";
import { DocumentDesk } from "@/components/DocumentDesk";
import {
  languages,
  useReader,
  type Language,
} from "@/components/OfflineReader";
import { useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { setStringAsync } from "expo-clipboard";
import { PDFDocument } from "pdf-lib";
import { Page, usePaper } from "@/components/Paper";
import { Action, Row } from "@/components/Controls";
import { ProfilePanel } from "@/components/ProfilePanel";
import { library } from "@/db/queries";
import { local, persist } from "@/db/files";
import { levels, compress, recognize } from "@/engines/raster";
const size = (n: number) => Math.ceil(n / 1024) + " KB";
export default function Tools() {
  const pro = useAppStore((v) => v.pro);
  return pro ? <Unlocked /> : <ProGate title="PDF tools" />;
}
function Unlocked() {
  const styles = usePaper();
  const [lang, chooseLanguage] = useState<Language>("Automatic"),
    { worker, read } = useReader();
  const reader =
    lang === "Automatic"
      ? undefined
      : (file: import("expo-file-system").File) => read(file, lang);
  const languageOptions = (
    <Row>
      {languages.map((l) => (
        <Action
          key={l}
          label={l}
          quiet={lang !== l}
          onPress={() => chooseLanguage(l)}
        />
      ))}
    </Row>
  );
  const db = useSQLiteContext(),
    { id } = useLocalSearchParams<{ id: string }>(),
    doc = library(db).get(id);
  const [tab, set] = useState(""),
    [page, progress] = useState(0),
    [level, choose] = useState<keyof typeof levels | "Original">("Balanced"),
    [result, preview] = useState<Uint8Array>();
  const [pages, index] = useState(() =>
    db
      .getAllSync<{ content: string }>(
        "SELECT content FROM ocr_pages WHERE document_id=? ORDER BY page",
        id,
      )
      .map((r) => r.content),
  );
  if (!doc) return <Page title="File unavailable" />;
  const src = local(doc);
  async function save(data: Uint8Array, label: string) {
    const copy = await persist(
      db,
      label + " · " + doc!.title,
      data,
      "converted",
      label.toUpperCase(),
    );
    router.replace({ pathname: "/editor/[id]", params: { id: copy.id } });
  }
  return (
    <Page title={doc.title} offline>
      {worker}
      <Action
        primary
        label="Khatm One-Tap"
        onPress={() =>
          router.push({ pathname: "/editor/[id]", params: { id, one: "1" } })
        }
      />
      <DocumentDesk doc={doc} save={save} />
      <Text style={styles.meta}>
        {doc.page_count}
        {tr("pages ·")}
        {size(src.size)}
        {tr("· Originals stay intact")}
      </Text>
      {page > 0 ? (
        <Text style={styles.body}>
          {tr("Processing page")}
          {page}…
        </Text>
      ) : (
        <>
          {["Read text · OCR", "Autofill", "Compress"].map((name) => (
            <View key={name} style={{ gap: 12 }}>
              <Action
                label={name}
                primary={tab === name}
                onPress={() => set(tab === name ? "" : name)}
              />
              {tab === name &&
                (name === "Autofill" ? (
                  <ProfilePanel
                    read={() => src.bytes()}
                    save={(data) => save(data, "Filled")}
                  />
                ) : name === "Compress" ? (
                  <>
                    <Text style={styles.meta}>
                      {tr(
                        "Original keeps text and forms. Other presets turn pages into images and remove interactive fields and selectable text.",
                      )}
                    </Text>
                    <Row>
                      {(["Original", "Small", "Balanced", "Fine"] as const).map(
                        (l) => (
                          <Action
                            key={l}
                            label={l}
                            quiet={level !== l}
                            onPress={() => {
                              choose(l);
                              preview(undefined);
                            }}
                          />
                        ),
                      )}
                    </Row>
                    <Action
                      label="Compare sizes"
                      onPress={async () => {
                        progress(1);
                        try {
                          preview(
                            level === "Original"
                              ? await (
                                  await PDFDocument.load(await src.bytes())
                                ).save({ useObjectStreams: true })
                              : await compress(doc, level, progress),
                          );
                        } finally {
                          progress(0);
                        }
                      }}
                    />
                    {result && (
                      <>
                        <Text style={styles.body}>
                          {size(src.size)} → {size(result.length)} ·{" "}
                          {result.length < src.size
                            ? Math.round(100 * (1 - result.length / src.size)) +
                              "% smaller"
                            : tr("No savings with this preset")}
                        </Text>
                        <Action
                          primary
                          disabled={result.length >= src.size}
                          label="Save smaller copy"
                          onPress={() => save(result, "Compressed")}
                        />
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <Text style={styles.meta}>
                      {tr(
                        "Recognize printed text offline. Search it in Folder or export it with Convert. Check names and amounts before use.",
                      )}
                    </Text>
                    {languageOptions}
                    <Action
                      label={pages.length ? "Read again" : "Recognize text"}
                      onPress={async () => {
                        progress(1);
                        try {
                          index(await recognize(db, doc, progress, reader));
                        } finally {
                          progress(0);
                        }
                      }}
                    />
                    {!!pages.length && (
                      <Action
                        quiet
                        label="Copy all text"
                        onPress={() => setStringAsync(pages.join("\n\n"))}
                      />
                    )}
                    {pages.map((p, i) => (
                      <View key={i} style={styles.card}>
                        <Text style={styles.meta}>
                          {tr("Page")}
                          {i + 1}
                        </Text>
                        <Text selectable style={styles.body}>
                          {p || "No text found"}
                        </Text>
                      </View>
                    ))}
                  </>
                ))}
            </View>
          ))}
          {(
            [
              ["/organize", "Merge, split & rotate"],
              ["/redact", "Permanent redaction"],
              ["/requests", "Request a signature"],
              ["/convert", "Convert & export"],
            ] as const
          ).map(([pathname, label]) => (
            <Action
              key={pathname}
              label={label}
              onPress={() => router.push({ pathname, params: { id } })}
            />
          ))}
          <Action
            quiet
            label="Open editor"
            onPress={() =>
              router.push({ pathname: "/editor/[id]", params: { id } })
            }
          />
        </>
      )}
    </Page>
  );
}
