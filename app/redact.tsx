import { tr } from "@/theme/locale";
import { ProGate } from "@/components/ProGate";
import { useAppStore } from "@/store/useAppStore";
import { detect } from "@/engines/vision";
import { box, sensitive } from "@/engines/intelligence";
import { useEffect, useRef, useState } from "react";
import { Image, Text, View, useWindowDimensions } from "react-native";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Page, usePaper } from "@/components/Paper";
import { Action, Row } from "@/components/Controls";
import { EditBlock } from "@/components/EditBlock";
import { library } from "@/db/queries";
import { local, persist } from "@/db/files";
import { fit, type Size } from "@/utils/coordinates";
import { pageSizes } from "@/engines/documentTools";
import { nativePdf } from "@/engines/nativePdf";
import { redact } from "@/engines/raster";
import type { Overlay } from "@/engines/pdfEngine";

export default function Redact() {
  const pro = useAppStore((v) => v.pro);
  return pro ? <Unlocked /> : <ProGate title="Permanent redaction" />;
}
function Unlocked() {
  const styles = usePaper();
  const db = useSQLiteContext(),
    { id } = useLocalSearchParams<{ id: string }>(),
    doc = library(db).get(id);
  const cached = useRef<{ uri: string; data: Promise<Size[]> } | null>(null);
  const uri = doc && local(doc).uri;
  const [sizes, set] = useState<Size[]>([]),
    [index, go] = useState(0),
    [blocks, change] = useState<Overlay[]>([]),
    [selected, select] = useState(""),
    [image, show] = useState(""),
    [error, fail] = useState(false),
    [busy, progress] = useState(0);
  const { width, height } = useWindowDimensions();
  useEffect(() => {
    if (!uri) return;
    let active = true,
      done = false;
    const file = new File(Paths.cache, "Khatm-page-" + randomUUID() + ".png");
    async function load(source: string) {
      if (cached.current?.uri !== source)
        cached.current = {
          uri: source,
          data: new File(source).bytes().then(pageSizes),
        };
      const dimensions = await cached.current.data;
      await nativePdf().render(source, index, file.uri, false, 3000, 96);
      if (active) {
        set(dimensions);
        show(file.uri);
      }
    }
    load(uri)
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => {
        done = true;
        if (!active && file.exists) file.delete();
      });
    return () => {
      active = false;
      if (done && file.exists) file.delete();
    };
  }, [uri, index]);
  const page = sizes[index],
    view = page && fit(page, { width: width - 64, height: height * 0.52 });
  function move(n: number) {
    show("");
    go(n);
    select("");
  }
  if (!doc || !uri || error) return <Page title="Preview unavailable" />;
  if (busy) return <Page title={"Redacting page " + busy} />;
  return (
    <Page scrollEnabled={!selected}>
      <Text style={styles.body}>
        {tr(
          "Drag a black box and resize from its corner. Tap Done to scroll. Check every edge before export.",
        )}
      </Text>
      {image && view ? (
        <View style={{ ...view, alignSelf: "center", direction: "ltr" }}>
          <Image source={{ uri: image }} resizeMode="stretch" style={view} />
          {blocks
            .filter((b) => b.pageIndex === index)
            .map((b) => (
              <EditBlock
                key={b.id}
                item={b}
                page={page}
                view={view}
                zoom={1}
                selected={selected === b.id}
                select={() => select(b.id)}
                edit={() => select(b.id)}
                remove={() => {
                  change(blocks.filter((t) => t !== b));
                  select("");
                }}
                commit={(next) =>
                  change((old) => old.map((t) => (t.id === b.id ? next : t)))
                }
              />
            ))}
        </View>
      ) : (
        <Text>{tr("Rendering…")}</Text>
      )}
      <Row>
        <Action
          label="Previous"
          disabled={!image || !index}
          onPress={() => move(index - 1)}
        />
        <Text style={styles.body}>
          {index + 1} / {sizes.length}
        </Text>
        <Action
          label="Next"
          disabled={!image || index + 1 >= sizes.length}
          onPress={() => move(index + 1)}
        />
      </Row>
      <Row>
        <Action
          label="Add box"
          disabled={!image}
          onPress={() => {
            const key = randomUUID();
            change([
              ...blocks,
              {
                id: key,
                pageIndex: index,
                xRatio: 0.22,
                yRatio: 0.4,
                wRatio: 0.45,
                hRatio: 0.08,
                kind: "erase",
                manual: true,
                color: "#000000",
              },
            ]);
            select(key);
          }}
        />
        <Action label="Done" onPress={() => select("")} />
        <Action
          label="Suggest sensitive lines"
          disabled={!image}
          onPress={async () => {
            const matches = (await detect(doc, index)).filter((l) =>
              sensitive.test(l.text),
            );
            if (!matches.length)
              throw Error("No obvious identifiers found. Check manually.");
            change((old) => [
              ...old,
              ...matches.map((l) => ({
                ...box(l),
                id: randomUUID(),
                kind: "erase" as const,
                manual: true,
                color: "#000000",
              })),
            ]);
            select("");
          }}
        />
      </Row>
      <Text style={styles.meta}>
        {tr(
          "The copy permanently replaces marked pixels and converts all pages to images. The original and its search index stay in Folder.",
        )}
      </Text>
      <Action
        primary
        disabled={!blocks.length || !image || !!selected}
        label={"Save redacted copy · " + blocks.length}
        onPress={async () => {
          progress(1);
          try {
            const data = await redact(uri, sizes, blocks, progress);
            const copy = await persist(
              db,
              "Redacted · " + doc.title,
              data,
              "converted",
              "REDACT",
            );
            router.replace({
              pathname: "/editor/[id]",
              params: { id: copy.id },
            });
          } finally {
            progress(0);
          }
        }}
      />
    </Page>
  );
}
