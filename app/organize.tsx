import { tr } from "@/theme/locale";
import { useAppStore } from "@/store/useAppStore";
import { useState } from "react";
import { Text, View, Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Page, usePaper } from "@/components/Paper";
import { Action, Row } from "@/components/Controls";
import { library, type Document } from "@/db/queries";
import { local, persist } from "@/db/files";
import { organize, type Leaf } from "@/engines/documentTools";
const leaves = (doc: Document) =>
  Array.from({ length: doc.page_count }, (_, index) => ({
    id: doc.id,
    index,
    rotation: 0,
  }));
export default function Organize() {
  const styles = usePaper();
  const pro = useAppStore((v) => v.pro);
  const db = useSQLiteContext(),
    { id } = useLocalSearchParams<{ id: string }>(),
    docs = library(db).list(),
    find = (key: string) => docs.find((d) => d.id === key)!;
  const [plan, set] = useState<Leaf[]>(() =>
      find(id) ? leaves(find(id)) : [],
    ),
    [adding, toggle] = useState(false),
    [split, divide] = useState(0);
  function update(next: Leaf[]) {
    set(next);
    divide(0);
  }
  function move(i: number, n: number) {
    const next = [...plan];
    next.splice(i, 1);
    next.splice(i + n, 0, plan[i]);
    update(next);
  }
  async function save() {
    const groups = split ? [plan.slice(0, split), plan.slice(split)] : [plan];
    const created = [];
    for (const [i, group] of groups.entries()) {
      const bytes = await organize(group, (key) => local(find(key)).bytes());
      created.push(
        await persist(
          db,
          (split ? "Part " + (i + 1) : "Organized") + " · " + find(id).title,
          bytes,
          "converted",
          split ? "SPLIT" : "ORGANIZE",
        ),
      );
    }
    if (split) Alert.alert(tr("Both parts saved in Folder"));
    router.replace({ pathname: "/editor/[id]", params: { id: created[0].id } });
  }
  return (
    <Page title={plan.length + " pages"}>
      <Text style={styles.body}>
        {tr(
          "Append PDFs to merge them or choose a split point. Changes create new files. Interactive forms and digital signatures may be lost.",
        )}
      </Text>
      <Action
        label={adding ? "Close list" : "Append PDF"}
        onPress={() => toggle(!adding)}
      />
      {adding &&
        docs.map((d) => (
          <Action
            quiet
            key={d.id}
            label={d.title}
            onPress={() => {
              if (new Set([...plan.map((p) => p.id), d.id]).size > 20)
                throw Error(tr("Share up to 20 PDFs."));
              update(plan.concat(leaves(d)));
              toggle(false);
            }}
          />
        ))}
      <Action
        primary
        label={split ? "Split after page " + split : "Save copy"}
        disabled={!plan.length}
        onPress={save}
      />
      {plan.map((p, i) => (
        <View key={i} style={styles.card}>
          <Text style={styles.heading}>
            {i + 1} · {find(p.id)?.title}
          </Text>
          <Text style={styles.meta}>
            {tr("Source page")}
            {p.index + 1} · +{p.rotation}°
          </Text>
          {pro && (
            <Row>
              <Action
                quiet
                label="Up"
                disabled={!i}
                onPress={() => move(i, -1)}
              />
              <Action
                quiet
                label="Down"
                disabled={i === plan.length - 1}
                onPress={() => move(i, 1)}
              />
              <Action
                quiet
                label="Rotate"
                onPress={() =>
                  update(
                    plan.map((v, n) =>
                      n === i ? { ...p, rotation: (p.rotation + 90) % 360 } : v,
                    ),
                  )
                }
              />
              <Action
                quiet
                danger
                label="Remove"
                onPress={() => update(plan.filter((_, n) => n !== i))}
              />
            </Row>
          )}
          {i < plan.length - 1 && (
            <Action
              primary={split === i + 1}
              label={split === i + 1 ? "Clear split" : "Split here"}
              onPress={() => divide(split === i + 1 ? 0 : i + 1)}
            />
          )}
        </View>
      ))}
    </Page>
  );
}
