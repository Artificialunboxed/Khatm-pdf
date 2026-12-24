import { tr } from "@/theme/locale";
import { ProGate } from "@/components/ProGate";
import { useState } from "react";
import { Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import Pdf from "react-native-pdf";
import { router } from "expo-router";
import { getDocumentAsync } from "expo-document-picker";
import { File } from "expo-file-system";
import { Page, usePaper } from "@/components/Paper";
import { Action, Row } from "@/components/Controls";
import { Assets, Presets } from "@/components/Assets";
import { EditBlock } from "@/components/EditBlock";
import { type Document, type Stamp, library } from "@/db/queries";
import { persist, local, shareFiles } from "@/db/files";
import {
  type Overlay,
  flattenPdf,
  inspectPages,
  sequentialBatch,
} from "@/engines/pdfEngine";
import { mark } from "@/engines/marks";
import { type Preset } from "@/engines/inkRealism";
import { useAppStore } from "@/store/useAppStore";
import { displaySize, fit, type Size } from "@/utils/coordinates";

const places = [
  "Bottom-right last page",
  "Bottom-left last page",
  "Every page footer",
  "Custom preview",
];
type Input = { title: string; uri: string };
export default function Batch() {
  const pro = useAppStore((v) => v.pro);
  return pro ? <Unlocked /> : <ProGate title="Sign & stamp" />;
}
function Unlocked() {
  const styles = usePaper();
  const db = useSQLiteContext(),
    pro = useAppStore((v) => v.pro);
  const [files, setFiles] = useState<Input[]>([]),
    [assets, setAssets] = useState<Stamp[]>([]);
  const [preset, setPreset] = useState<Preset>("Natural Press"),
    [place, setPlace] = useState(0);
  const [progress, setProgress] = useState(0),
    [outputs, setOutputs] = useState<Document[]>([]);
  const [preview, setPreview] = useState<Overlay[]>([]),
    [size, setSize] = useState<Size>(),
    [page, setPage] = useState(0);
  const [selected, setSelected] = useState("");
  function choose(next: Input[]) {
    if (next.length > 20)
      throw Error(next.length + " / 20 selected. Choose at most 20 PDFs.");
    setFiles(next);
    setPreview([]);
    setOutputs([]);
  }
  async function marks(seed: string, n: number) {
    const result: Overlay[] = [];
    for (const [i, a] of assets.entries()) {
      const item = await mark(a, seed, n, preset);
      result.push({
        ...item,
        xRatio: place === 1 ? 0.05 : 0.65,
        yRatio: 0.82 - i * 0.15,
      });
    }
    return result;
  }
  async function custom() {
    const first = files[0],
      pages = await inspectPages(await new File(first.uri).bytes());
    setSize(displaySize(pages[pages.length - 1]));
    setPage(pages.length - 1);
    setPreview(await marks(first.uri, pages.length - 1));
  }
  async function run() {
    if (files.length > 1 && !pro) return router.push("/paywall");
    setOutputs([]);
    try {
      await sequentialBatch(
        files,
        async (f) => {
          const data = await new File(f.uri).bytes();
          const count = (await inspectPages(data)).length;
          const ink = await marks(f.uri, count - 1);
          const edits: Overlay[] = [];
          for (let i = place === 2 ? 0 : count - 1; i < count; i++)
            ink.forEach((item, j) => {
              const { xRatio, yRatio, wRatio, hRatio } = preview[j];
              edits.push({
                ...item,
                xRatio,
                yRatio,
                wRatio,
                hRatio,
                pageIndex: i,
              });
            });
          const saved = await persist(
            db,
            "Signed · " + f.title,
            await flattenPdf(data, edits),
            "batch",
            "BATCH_SIGN",
            false,
            count,
          );
          setOutputs((old) => [...old, saved]);
          return saved.id;
        },
        setProgress,
      );
    } finally {
      setProgress(0);
    }
  }
  const view = size && fit(size, { width: 270, height: 370 });
  return (
    <Page title="Sign & stamp">
      {progress > 0 ? (
        <Text style={styles.heading}>
          {tr("Signing")}
          {progress} / {files.length}…
        </Text>
      ) : (
        <>
          <Text style={styles.label}>
            1 · {files.length}
            {tr("/ 20 selected")}
          </Text>
          <Action
            label="Choose PDFs from Files"
            onPress={async () => {
              const picked = await getDocumentAsync({
                type: "application/pdf",
                multiple: true,
                copyToCacheDirectory: true,
              });
              if (!picked.canceled)
                choose(
                  picked.assets.map((a) => ({ uri: a.uri, title: a.name })),
                );
            }}
          />
          {library(db)
            .list()
            .map((doc) => {
              const uri = local(doc).uri,
                has = files.some((f) => f.uri === uri);
              return (
                <Action
                  key={doc.id}
                  label={doc.title}
                  primary={has}
                  onPress={() =>
                    choose(
                      has
                        ? files.filter((f) => f.uri !== uri)
                        : [...files, { uri, title: doc.title }],
                    )
                  }
                />
              );
            })}
          <Text style={styles.label}>{tr("2 · Choose up to two marks")}</Text>
          <Assets
            selected={assets.map((a) => a.id)}
            onPick={(a) => {
              setPreview([]);
              if (assets.some((b) => b.id === a.id))
                setAssets(assets.filter((b) => b.id !== a.id));
              else if (assets.length < 2) setAssets([...assets, a]);
              else throw Error("Choose up to two marks.");
            }}
          />
          <Presets
            value={preset}
            choose={(p) => {
              setPreset(p);
              setPreview([]);
            }}
          />
          <Text style={styles.label}>{tr("3 · Placement")}</Text>
          <Row>
            {places.map((p, i) => (
              <Action
                key={p}
                label={p}
                primary={place === i}
                onPress={() => {
                  setPlace(i);
                  setPreview([]);
                }}
              />
            ))}
          </Row>
          {
            <>
              <Action
                label="Preview placement on first PDF"
                disabled={!files.length || !assets.length}
                onPress={custom}
              />
              {view && size && !!preview.length && (
                <View style={[view, { alignSelf: "center" }]}>
                  <Pdf
                    source={{ uri: files[0].uri }}
                    page={page + 1}
                    singlePage
                    fitPolicy={2}
                    spacing={0}
                    style={view}
                  />
                  {preview.map((item) => (
                    <EditBlock
                      key={item.id}
                      item={item}
                      page={size}
                      view={view}
                      zoom={1}
                      selected={selected === item.id}
                      select={() => setSelected(item.id)}
                      edit={() => setSelected(item.id)}
                      remove={() => {
                        setAssets([]);
                        setPreview([]);
                      }}
                      commit={(next) =>
                        setPreview(
                          preview.map((i) => (i.id === next.id ? next : i)),
                        )
                      }
                    />
                  ))}
                </View>
              )}
            </>
          }
          <Action
            primary
            label={"Sign " + files.length + " PDFs"}
            disabled={!files.length || !assets.length || !preview.length}
            onPress={run}
          />
          {!!outputs.length && (
            <>
              <Text style={styles.heading}>
                {outputs.length}
                {tr("saved")}
              </Text>
              <Action
                label="Share All"
                onPress={() => shareFiles(db, outputs)}
              />
              <Action
                label="View in Folder"
                onPress={() => router.replace("/folder")}
              />
            </>
          )}
        </>
      )}
    </Page>
  );
}
