import { tr } from "@/theme/locale";
import {
  languages,
  useReader,
  type Language,
} from "@/components/OfflineReader";
import { File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { useRef, useEffect, useState } from "react";
import { Text, View, Image, Alert, Switch } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as Camera from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { Page, usePaper } from "@/components/Paper";
import { Action, Field, Row } from "@/components/Controls";
import { persist } from "@/db/files";
import { imagesToPdf } from "@/engines/pdfEngine";
import { recognize } from "@/engines/raster";

export default function Scan() {
  const styles = usePaper();
  const temp = useRef(new Set<string>());
  useEffect(() => {
    const files = temp.current;
    return () => {
      for (const uri of files) {
        try {
          const f = new File(uri);
          if (f.exists) f.delete();
        } catch {
          /* Cache may already be gone. */
        }
      }
    };
  }, []);
  function track(uri: string) {
    if (uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/"))
      temp.current.add(uri);
    return uri;
  }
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
  const db = useSQLiteContext();
  const [pages, set] = useState<string[]>([]),
    [name, title] = useState("Scan " + new Date().toISOString().slice(0, 10)),
    [ocr, toggle] = useState(true),
    [busy, status] = useState("");
  async function capture(mode: "auto" | "photo" | "camera") {
    if (
      mode !== "photo" &&
      !(await Camera.requestCameraPermissionsAsync()).granted
    )
      throw Error("Allow camera access in Settings or choose photos.");
    if (mode === "auto") {
      try {
        const scanner = (await import("react-native-document-scanner-plugin"))
          .default;
        const { scannedImages } = await scanner.scanDocument({
          croppedImageQuality: 96,
          maxNumDocuments: 20,
        });
        if (scannedImages) {
          const captured = scannedImages.map((uri) => {
            if (
              uri.startsWith(
                Paths.document.uri.replace(/\/$/, "") + "/DOCUMENT_SCAN_",
              )
            ) {
              const target = new File(
                Paths.cache,
                "Khatm-page-" + randomUUID() + ".jpg",
              );
              new File(uri).move(target);
              return track(target.uri);
            }
            return track(uri);
          });
          set((old) => old.concat(captured));
        }
        return;
      } catch {
        Alert.alert(
          tr("Automatic scanning unavailable"),
          tr("Use the camera to crop each page manually."),
        );
        return;
      }
    }
    const result =
      mode === "camera"
        ? await Camera.launchCameraAsync({ allowsEditing: true, quality: 1 })
        : await Camera.launchImageLibraryAsync({
            allowsMultipleSelection: true,
            mediaTypes: ["images"],
            quality: 1,
          });
    if (result.assets)
      set((old) => old.concat(result.assets!.map((a) => track(a.uri))));
  }
  async function save() {
    status("Creating PDF…");
    try {
      const doc = await persist(
        db,
        name.trim().replace(/\.pdf$/i, "") + ".pdf",
        await imagesToPdf(pages),
        "converted",
        "SCAN",
        true,
      );
      if (ocr)
        try {
          await recognize(db, doc, (p) => status("Reading page " + p), reader);
        } catch {
          Alert.alert(
            tr("PDF saved without text"),
            tr("Try OCR again from PDF tools."),
          );
        }
      router.replace({ pathname: "/editor/[id]", params: { id: doc.id } });
    } finally {
      status("");
    }
  }
  return (
    <Page title="Scan document">
      {worker}
      <Text style={styles.body}>
        {tr(
          "Use automatic edge detection, perspective correction and filters in the system scanner.",
        )}
      </Text>
      {busy ? (
        <Text style={styles.heading}>{busy}</Text>
      ) : (
        <>
          <Action
            primary
            label={pages.length ? "Scan more pages" : "Start scanner"}
            onPress={() => capture("auto")}
          />
          <Row>
            <Action
              quiet
              label="Manual camera"
              onPress={() => capture("camera")}
            />
            <Action quiet label="Photos" onPress={() => capture("photo")} />
          </Row>
          {!!pages.length && (
            <>
              {ocr && languageOptions}
              <Field
                accessibilityLabel={tr("Document name")}
                value={name}
                onChangeText={title}
              />
              <Row>
                <Switch
                  accessibilityLabel={tr("Recognize text")}
                  value={ocr}
                  onValueChange={toggle}
                />
                <Text style={styles.body}>{tr("Recognize text offline")}</Text>
              </Row>
              <Action
                primary
                label={"Save PDF · " + pages.length + " pages"}
                disabled={!name.trim()}
                onPress={save}
              />
              {pages.map((uri, i) => (
                <View style={styles.card} key={i}>
                  <Image
                    source={{ uri }}
                    resizeMode="contain"
                    style={{ width: "100%", height: 228 }}
                  />
                  <Row>
                    <Text style={styles.meta}>{i + 1}</Text>
                    <Action
                      quiet
                      label="Earlier"
                      disabled={!i}
                      onPress={() => {
                        const list = [...pages];
                        list.splice(i, 1);
                        list.splice(i - 1, 0, uri);
                        set(list);
                      }}
                    />
                    <Action
                      quiet
                      label="Rotate"
                      onPress={async () => {
                        const photo = await manipulateAsync(
                          uri,
                          [{ rotate: 90 }],
                          { format: SaveFormat.JPEG, compress: 1 },
                        );
                        set((old) =>
                          old.map((v) => (v === uri ? track(photo.uri) : v)),
                        );
                      }}
                    />
                    <Action
                      quiet
                      danger
                      label="Remove"
                      onPress={() => set(pages.filter((_, n) => n !== i))}
                    />
                  </Row>
                </View>
              ))}
            </>
          )}
        </>
      )}
    </Page>
  );
}
