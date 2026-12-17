import { fireEvent } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";
import Tabs from "../app/(tabs)/_layout";
import Quick from "../app/(tabs)/index";
import Insert from "../app/(tabs)/insert";
import Folder from "../app/(tabs)/folder";
import Vault from "../app/(tabs)/vault";
import Settings from "../app/settings";

const mockDb = {
  getFirstSync: jest.fn(() => null),
  getAllSync: jest.fn((): unknown[] => []),
  runSync: jest.fn(),
};
jest.mock("expo-sqlite", () => ({ useSQLiteContext: () => mockDb }));
jest.mock("@/db/importPdf", () => ({ importPdf: jest.fn() }));

test.each([
  ["/", "Open Your First PDF"],
  ["/insert", "No saved signatures"],
  ["/folder", "Your folder is empty"],
  ["/vault", "Vault · Pro"],
  ["/settings", "Appearance"],
])("renders %s", async (initialUrl, label) => {
  renderRouter(
    {
      "(tabs)/_layout": Tabs,
      "(tabs)/index": Quick,
      "(tabs)/insert": Insert,
      "(tabs)/folder": Folder,
      "(tabs)/vault": Vault,
      "settings/index": Settings,
    },
    { initialUrl },
  );
  expect(await screen.findByText(label)).toBeTruthy();
  if (initialUrl === "/settings") {
    expect(screen.queryByText("Team workspace")).toBeNull();
    for (const value of ["Dark", "Light", "System"]) {
      fireEvent.press(screen.getByText(value));
      expect(mockDb.runSync).toHaveBeenCalledWith(
        expect.stringContaining("app_settings"),
        "theme",
        value.toLowerCase(),
      );
    }
  }
});

test("pinning in Folder makes the document visible in Quick Edit", async () => {
  const doc = { id: "1", title: "Lease.pdf", is_pinned: 0 };
  mockDb.getAllSync.mockImplementation((_sql?: string, pinned?: number) =>
    pinned && !doc.is_pinned ? [] : [doc],
  );
  mockDb.runSync.mockImplementationOnce((_sql, pin, id) => {
    expect(id).toBe(doc.id);
    doc.is_pinned = pin;
    return { changes: 1 };
  });
  const navigation = renderRouter(
    {
      "(tabs)/_layout": Tabs,
      "(tabs)/index": Quick,
      "(tabs)/folder": Folder,
      "(tabs)/insert": Insert,
      "(tabs)/vault": Vault,
      "settings/index": Settings,
    },
    { initialUrl: "/folder" },
  );
  fireEvent.press(await screen.findByLabelText("Pin to Quick Edit"));
  expect(doc.is_pinned).toBe(1);
  fireEvent.press(screen.getByText("Quick Edit"));
  expect(await screen.findByText("Lease.pdf")).toBeTruthy();
  expect(navigation.getPathname()).toBe("/");
});

test("Khatm PDF keeps handwriting drafts when switching tools", async () => {
  mockDb.getAllSync.mockReturnValue([]);
  renderRouter(
    {
      "(tabs)/_layout": Tabs,
      "(tabs)/insert": Insert,
      "(tabs)/folder": Folder,
      "(tabs)/index": Quick,
      "(tabs)/vault": Vault,
      "settings/index": Settings,
    },
    { initialUrl: "/insert" },
  );
  expect(await screen.findByText("Khatm PDF")).toBeTruthy();
  fireEvent.press(screen.getByText("Type"));
  fireEvent.changeText(screen.getByPlaceholderText("Type your name"), "Mira");
  fireEvent.press(screen.getByText("Stamp"));
  expect(screen.getByText("Upload stamp")).toBeTruthy();
  fireEvent.press(screen.getByText("Type"));
  expect(screen.getByDisplayValue("Mira")).toBeTruthy();
});
