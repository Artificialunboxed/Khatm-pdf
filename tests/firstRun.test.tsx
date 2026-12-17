import { keyboardSpace } from "@/components/KeyboardScroll";
import { fireEvent } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";
import { Text } from "react-native";
import Insert from "../app/(tabs)/insert";
import { Welcome } from "@/components/Welcome";
import { resolveLanguage, loadLanguage, tr } from "@/theme/locale";
import ar from "@/theme/ar.json";
import es from "@/theme/es.json";
import hi from "@/theme/hi.json";
import { startStroke, padPoint } from "@/utils/signature";
const mockDb = {
  getFirstSync: jest.fn(() => null),
  getAllSync: jest.fn(() => []),
  runSync: jest.fn(),
};
jest.mock("expo-crypto", () => ({ randomUUID: () => "test-id" }));
jest.mock("expo-sqlite", () => ({ useSQLiteContext: () => mockDb }));
jest.mock("expo-file-system", () => ({
  Paths: { document: "files" },
  File: class {
    name = "test.png";
    create() {}
    write() {}
  },
}));
jest.mock("@/engines/captureName", () => ({
  captureName: async () => new Uint8Array([1]),
}));
jest.mock("@/components/SealStudio", () => ({
  SealStudio: ({
    save,
  }: {
    save: (name: string, data: Uint8Array) => void;
  }) => {
    const { Text } = jest.requireActual("react-native");
    return (
      <Text onPress={() => save("stamp", new Uint8Array([1]))}>
        Save test stamp
      </Text>
    );
  },
}));
afterEach(() => {
  loadLanguage("en");
});
test("locale packs match device regions and allow overrides", () => {
  for (const [locale, lang, heading] of [
    ["ar-AE", "ar", "تعديل سريع"],
    ["hi_IN", "hi", "तुरंत संपादन"],
    ["es-MX", "es", "Edición rápida"],
    ["fr-FR", "en", "Quick Edit"],
  ]) {
    expect(resolveLanguage("system", locale)).toBe(lang);
    expect(resolveLanguage("en", locale)).toBe("en");
    loadLanguage(lang);
    expect(tr("Quick Edit")).toBe(heading);
  }
  for (const pack of [hi, es]) {
    expect(Object.keys(pack)).toEqual(Object.keys(ar));
    expect(Object.values(pack).every((s) => !!s.trim())).toBe(true);
  }
});
test("strokes stay at the original pad origin, ignoring another finger and out-of-bounds touches", () => {
  const t = {
    identifier: 4,
    pageX: 180,
    pageY: 420,
    locationX: 40,
    locationY: 35,
  };
  const start = startStroke(t),
    box = { width: 300, height: 180 };
  const other = { ...t, identifier: 8 };
  expect(
    padPoint(
      start,
      [other, { ...t, pageX: 215, pageY: 430, locationX: 2, locationY: 1 }],
      box,
    ),
  ).toEqual({ x: 75, y: 45 });
  expect(padPoint(start, [other], box)).toBeNull();
  expect(padPoint(start, [{ ...t, pageX: 15 }], box)).toBeNull();
});
test.each(["Save test stamp", "Skip to Quick Edit"])(
  "first typed signature leads to stamp then Quick Edit via %s",
  async (action) => {
    const nav = renderRouter({
      index: () => (
        <>
          <Text>Quick Edit</Text>
          <Welcome />
        </>
      ),
      insert: Insert,
    });
    fireEvent.press(await screen.findByText("Create or upload signature"));
    fireEvent.press(await screen.findByText("Type"));
    fireEvent.changeText(screen.getByPlaceholderText("Type your name"), "Test");
    fireEvent.press(screen.getByText("Save name"));
    expect(await screen.findByText("Create or upload stamp")).toBeTruthy();
    expect(mockDb.runSync).toHaveBeenCalledWith(
      expect.stringContaining("app_settings"),
      "intro",
      "stamp",
    );
    fireEvent.press(screen.getByText(action));
    expect(await screen.findByText("Quick Edit")).toBeTruthy();
    expect(nav.getPathname()).toBe("/");
    expect(mockDb.runSync).toHaveBeenCalledWith(
      expect.stringContaining("app_settings"),
      "intro",
      "done",
    );
  },
);

test("language selection updates the welcome screen immediately", async () => {
  renderRouter({ index: Welcome });
  fireEvent.press(await screen.findByText("Language · English"));
  fireEvent.press(await screen.findByText("Español"));
  expect(await screen.findByText("Crear o subir firma")).toBeTruthy();
  expect(mockDb.runSync).toHaveBeenCalledWith(
    expect.stringContaining("app_settings"),
    "language",
    "es",
  );
  fireEvent.press(screen.getByText("Idioma · Español"));
  fireEvent.press(await screen.findByText("English"));
  expect(await screen.findByText("Create or upload signature")).toBeTruthy();
});
test("keyboard clearance accounts for a header and does not pad an already resized window", () => {
  expect(keyboardSpace(90, 670, 470)).toEqual({ overlap: 290, offset: 270 });
  expect(keyboardSpace(90, 380, 470)).toEqual({ overlap: 0, offset: 270 });
  expect(keyboardSpace(40, 300, 190)).toEqual({ overlap: 150, offset: 90 });
});
