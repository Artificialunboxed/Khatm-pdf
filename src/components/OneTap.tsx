import { tr } from "@/theme/locale";
import { useState } from "react";
import { Text, Switch, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import * as Secure from "expo-secure-store";
import { records, type Document } from "@/db/queries";
import { detect } from "@/engines/vision";
import { placement } from "@/engines/intelligence";
import { mark } from "@/engines/marks";
import type { Overlay } from "@/engines/pdfEngine";
import { Action, Field, Row } from "./Controls";
import { usePaper } from "./Paper";
import { Assets } from "./Assets";
import { fieldKey, type Profile } from "@/engines/documentTools";
import { options } from "@/engines/credentials";
const initial = {
  label: "Personal",
  signature: "",
  stamp: "",
  date: true,
  all: false,
  side: "Auto" as "Auto" | "Left" | "Right",
  fill: false,
  small: false,
};
type Recipe = typeof initial;
export function OneTap({
  doc,
  commit,
}: {
  doc: Document;
  commit: (edits: Overlay[], compact: boolean) => void;
}) {
  const styles = usePaper();
  const db = useSQLiteContext(),
    store = records(db),
    assets = store.assets();
  const [profiles, refresh] = useState<Recipe[]>(() =>
    JSON.parse(store.setting("recipes") || "[]"),
  );
  const [recipe, set] = useState<Recipe>(profiles[0] ?? initial);
  const [progress, show] = useState("");
  const patch = (edit: Partial<Recipe>) => set({ ...recipe, ...edit });
  function save(list: Recipe[]) {
    store.set("recipes", JSON.stringify(list));
    refresh(list);
  }
  async function prepare() {
    const sign = assets.find((a) => a.id === recipe.signature),
      seal = assets.find((a) => a.id === recipe.stamp);
    if (!sign && !seal && !recipe.fill)
      throw Error("Choose a saved mark or enable Autofill.");
    const profile: Profile = JSON.parse(
      (await Secure.getItemAsync("khatm.profile.v1")) || "{}",
    );
    const result: Overlay[] = [];
    try {
      const signature = sign && (await mark(sign, doc.id, 0)),
        stamp = seal && (await mark(seal, doc.id, 0));
      for (
        let i = recipe.all ? 0 : doc.page_count - 1;
        i < doc.page_count;
        i++
      ) {
        show("Preparing page " + (i + 1));
        const lines =
          recipe.side === "Auto" || recipe.fill
            ? await detect(doc, i).catch(() => [])
            : [];
        const place = placement(lines, i, recipe.side);
        if (signature)
          result.push({ ...signature, ...place, id: randomUUID() });
        if (stamp)
          result.push({
            ...stamp,
            ...place,
            id: randomUUID(),
            xRatio: place.xRatio < 0.45 ? 0.68 : 0.14,
            wRatio: 0.18,
            hRatio: 0.13,
          });
        if (recipe.date)
          result.push({
            ...place,
            id: randomUUID(),
            kind: "text",
            color: "#171715",
            text: new Date().toISOString().slice(0, 10),
            fontSize: 12,
            yRatio: place.yRatio + 0.12,
            hRatio: 0.03,
          });
        if (recipe.fill)
          for (const l of lines) {
            const key = fieldKey(l.text.replace(/[:_]+$/, ""));
            const value = key && key !== "Date" && profile[key];
            const x = l.xRatio + l.wRatio + 0.018;
            if (value && x < 0.77)
              result.push({
                kind: "text",
                text: value,
                fontSize: 13,
                id: randomUUID(),
                color: "#171715",
                pageIndex: i,
                xRatio: x,
                yRatio: l.yRatio,
                wRatio: Math.min(0.38, 0.98 - x),
                hRatio: Math.min(0.04, 1 - l.yRatio),
              });
          }
      }
      if (!result.length)
        throw Error("No matching fields. Choose another profile.");
      const copy = { ...recipe, label: recipe.label.trim() || "Personal" };
      save([copy, ...profiles.filter((p) => p.label !== copy.label)]);
      await Secure.setItemAsync(
        "khatm.identity." + encodeKey(copy.label),
        JSON.stringify(profile),
        options,
      );
      commit(result, recipe.small);
    } finally {
      show("");
    }
  }
  async function choose(r: Recipe) {
    const info = await Secure.getItemAsync(
      "khatm.identity." + encodeKey(r.label),
    );
    if (info) await Secure.setItemAsync("khatm.profile.v1", info, options);
    set(r);
  }
  return (
    <>
      <Text style={styles.title}>{tr("Khatm One-Tap")}</Text>
      <Text style={styles.body}>
        {tr(
          "Prepare a draft, then check every page in the editor. Auto looks for a signature label and falls back to the footer. Your selected marks, placement and remembered Autofill details are saved with this profile.",
        )}
      </Text>
      <Row>
        {profiles.map((p) => (
          <Action
            key={p.label}
            label={p.label}
            primary={p.label === recipe.label}
            onPress={() => choose(p)}
          />
        ))}
        <Action label="New" onPress={() => set({ ...initial, label: "" })} />
      </Row>
      <Field
        placeholder="Business profile"
        value={recipe.label}
        maxLength={48}
        onChangeText={(label) => patch({ label })}
      />
      <Action
        primary
        disabled={!!progress}
        label={progress || "Prepare for review"}
        onPress={prepare}
      />
      <Row>
        {(["Auto", "Left", "Right"] as const).map((side) => (
          <Action
            key={side}
            label={side}
            primary={recipe.side === side}
            onPress={() => patch({ side })}
          />
        ))}
      </Row>
      {(
        [
          ["all", "Every page instead of last"],
          ["date", "Add today’s date"],
          ["fill", "Suggest saved fields from printed labels"],
          ["small", "Share a smaller image-only copy"],
        ] as const
      ).map(([key, label]) => (
        <View key={key} style={styles.row}>
          <Text style={[styles.body, { flex: 1 }]}>{tr(label)}</Text>
          <Switch
            value={recipe[key]}
            accessibilityLabel={tr(label)}
            onValueChange={(v) => patch({ [key]: v })}
          />
        </View>
      ))}
      <Text style={styles.heading}>{tr("Signature")}</Text>
      <Assets
        kind="sign"
        selected={[recipe.signature]}
        onPick={(a) =>
          patch({ signature: a.id === recipe.signature ? "" : a.id })
        }
      />
      <Text style={styles.heading}>{tr("Stamp")}</Text>
      <Assets
        kind="stamp"
        selected={[recipe.stamp]}
        onPick={(a) => patch({ stamp: a.id === recipe.stamp ? "" : a.id })}
      />
      {profiles.some((p) => p.label === recipe.label) && (
        <Action
          danger
          quiet
          label="Delete profile"
          onPress={async () => {
            await Secure.deleteItemAsync(
              "khatm.identity." + encodeKey(recipe.label),
            );
            save(profiles.filter((p) => p.label !== recipe.label));
            set(initial);
          }}
        />
      )}
    </>
  );
}
function encodeKey(name: string) {
  return Array.from(name, (c) => c.codePointAt(0)!.toString(16)).join("-");
}
