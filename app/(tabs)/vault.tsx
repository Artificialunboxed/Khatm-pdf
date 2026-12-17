import { tr } from "@/theme/locale";
import { ProGate } from "@/components/ProGate";
import { useCallback, useState, useRef, useEffect } from "react";
import { View, Text, AppState, ScrollView, Alert } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useIsFocused } from "@react-navigation/native";
import { useFocusEffect, router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { serif } from "@/components/Brand";
import { LockKeyhole } from "lucide-react-native";

import { Action, Field, Row } from "@/components/Controls";
import { tokens, space as s, type } from "@/theme/tokens";
import { records, library } from "@/db/queries";
import {
  configured,
  setupPin,
  unlock,
  lockFile,
  restore,
} from "@/engines/vaultCrypto";
import { useAppStore } from "@/store/useAppStore";

export default function Vault() {
  const db = useSQLiteContext(),
    focused = useIsFocused(),
    pro = useAppStore((v) => v.pro);
  const { move } = useLocalSearchParams<{ move?: string }>();
  const [pin, setPin] = useState(""),
    [confirm, setConfirm] = useState("");
  const [hasPin, setHasPin] = useState<boolean>();
  const [opened, setOpened] = useState(false),
    [picking, setPicking] = useState(false);
  const key = useRef<Uint8Array | null>(null);
  const epoch = useRef(0);
  const visible = useRef(false);
  const lock = useCallback(() => {
    epoch.current++;
    key.current?.fill(0);
    key.current = null;
    setOpened(false);
    setPin("");
    setConfirm("");
    setPicking(false);
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") lock();
    });
    return () => sub.remove();
  }, [lock]);
  useFocusEffect(
    useCallback(() => {
      visible.current = true;
      configured()
        .then(setHasPin)
        .catch(() => setHasPin(undefined));
      return () => {
        visible.current = false;
        lock();
      };
    }, [lock]),
  );
  async function enter(bio = false) {
    const token = epoch.current;
    try {
      const secret = await unlock(db, bio ? null : pin, pro);
      if (
        (!bio && token !== epoch.current) ||
        !visible.current ||
        AppState.currentState !== "active" ||
        !focused
      ) {
        secret.fill(0);
        return;
      }
      key.current = secret;
      setConfirm("");
      setOpened(true);
      setPicking(!!move);
    } finally {
      setPin("");
      setHasPin(await configured());
    }
  }
  const vault = records(db);
  if (!pro && (!vault.vault().length || move))
    return <ProGate title="Vault · Pro" />;
  const items = opened ? vault.vault() : [];
  const armed = pro && opened && vault.setting("wipe") === "on";
  const c = tokens.colors;
  const copy = { ...type.body, color: c.bgCanvas };
  return (
    <ScrollView
      style={{ backgroundColor: c.vaultBg }}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        backgroundColor: c.vaultBg,
        width: "100%",
        maxWidth: 620,
        alignSelf: "center",
        flexGrow: 1,
        padding: s.lg,
        gap: s.md,
      }}
    >
      {focused && <StatusBar style="light" />}
      <View
        style={{
          alignSelf: "center",
          marginTop: opened ? 0 : 32,
          padding: 22,
          backgroundColor: c.vaultSurface,
          borderRadius: 48,
        }}
      >
        <LockKeyhole size={31} strokeWidth={1.5} color={c.bgCanvas} />
      </View>
      <Text
        style={{
          fontSize: 30,
          fontFamily: serif,
          textAlign: "center",
          color: c.bgSurface,
        }}
      >
        {opened ? tr("Private Vault") : tr("Vault is locked")}
      </Text>
      {!opened ? (
        <>
          <Text
            style={[
              copy,
              { textAlign: "center", color: c.border, marginBottom: 12 },
            ]}
          >
            {hasPin
              ? tr("Unlock with your six-digit PIN or biometrics.")
              : tr(
                  "Create a six-digit PIN. Keep a backup elsewhere. Files that fail integrity checks cannot be restored.",
                )}
          </Text>
          <Field
            secureTextEntry
            keyboardType="number-pad"
            maxLength={6}
            value={pin}
            onChangeText={setPin}
            placeholder="6-digit PIN"
          />
          {hasPin === false && (
            <Field
              secureTextEntry
              keyboardType="number-pad"
              maxLength={6}
              value={confirm}
              onChangeText={setConfirm}
              placeholder="Confirm PIN"
            />
          )}
          {hasPin ? (
            <>
              <Action
                primary
                label="Unlock"
                disabled={pin.length !== 6}
                onPress={() => enter()}
              />
              <Action label="Use biometrics" onPress={() => enter(true)} />
            </>
          ) : (
            <Action
              primary
              label="Create Vault"
              disabled={
                hasPin === undefined || pin.length !== 6 || pin !== confirm
              }
              onPress={async () => {
                if (records(db).vault().length)
                  throw Error(
                    "Vault credentials unavailable. Setup cannot replace an existing Vault.",
                  );
                await setupPin(pin);
                setHasPin(true);
                await enter();
              }}
            />
          )}
        </>
      ) : (
        <>
          <Row>
            <Action label="Lock now" onPress={lock} />
            <Action
              label="Lock a PDF"
              onPress={() =>
                !pro
                  ? router.push("/paywall")
                  : (router.setParams({ move: "" }), setPicking(!picking))
              }
            />
          </Row>
          <Action
            label={"Erase after 5 incorrect PINs · " + (armed ? "On" : "Off")}
            onPress={() => {
              if (!pro) return router.push("/paywall");
              if (armed) {
                vault.set("wipe", "off");
                lock();
                return;
              }
              Alert.alert(
                tr("Permanently erase all Vault files?"),
                tr(
                  "After five consecutive incorrect PINs every Vault file and its key will be destroyed. This cannot be undone.",
                ),
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Enable auto-wipe",
                    style: "destructive",
                    onPress: () => {
                      if (key.current) {
                        vault.set("wipe", "on");
                        lock();
                      }
                    },
                  },
                ],
              );
            }}
          />
          {pro &&
            picking &&
            library(db)
              .list()
              .filter((doc) => !move || doc.id === move)
              .map((doc) => (
                <Action
                  key={doc.id}
                  label={"Move to Vault · " + doc.title}
                  onPress={async () => {
                    if (key.current) {
                      if (!pro) return router.push("/paywall");
                      await lockFile(db, doc, key.current, pro);
                      router.setParams({ move: "" });
                      lock();
                    }
                  }}
                />
              ))}
          {!items.length && (
            <Text style={copy}>{tr("No encrypted files yet.")}</Text>
          )}
          {items.map((item) => (
            <View
              key={item.id}
              style={{
                backgroundColor: c.vaultSurface,
                borderRadius: 16,
                padding: s.md,
                gap: s.sm,
              }}
            >
              <Text style={copy}>{item.original_title}</Text>
              <Action
                label="Restore unencrypted to Folder"
                onPress={async () => {
                  try {
                    if (key.current) await restore(db, item, key.current);
                  } finally {
                    lock();
                    setHasPin(await configured());
                  }
                }}
              />
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}
