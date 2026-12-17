import { useAppStore } from "@/store/useAppStore";
import { fireEventAsync } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";
import scan from "../app/scan";
import tools from "../app/tools";
import organize from "../app/organize";
import requests from "../app/requests";
import backup from "../app/backup";
import redact from "../app/redact";
beforeEach(() => {
  useAppStore.setState({ pro: true });
});
jest.mock("react-native-webview", () => ({
  __esModule: true,
  default: "WebView",
}));

const mockDoc = {
  id: "one",
  title: "Invoice.pdf",
  page_count: 2,
  file_uri: "invoice.pdf",
  is_pinned: 1,
};
const mockDb = {
  getFirstSync: () => mockDoc,
  getAllSync: (sql: string) =>
    sql.includes("FROM documents") ? [mockDoc] : [],
};
jest.mock("expo-sqlite", () => ({ useSQLiteContext: () => mockDb }));
jest.mock("expo-file-system", () => ({
  Paths: { document: "file:///docs/", cache: "file:///cache/" },
  File: class {
    uri = "file:///docs/invoice.pdf";
    size = 4096;
    async bytes() {
      return new Uint8Array(0);
    }
  },
}));
jest.mock("@/engines/nativePdf", () => ({
  nativePdf: () => ({ render: jest.fn() }),
}));
jest.mock("@/engines/documentTools", () => ({
  ...jest.requireActual("@/engines/documentTools"),
  pageSizes: async () => [{ width: 100, height: 200 }],
}));
const routes = { scan, tools, organize, requests, backup, redact };
test.each([
  ["scan", "Start scanner"],
  ["tools", "Read text · OCR"],
  ["organize", "Split here"],
  ["requests", "Prepare request"],
  ["backup", "Restore from file"],
  ["redact", "Add box"],
])("opens the %s screen", async (route, label) => {
  renderRouter(routes, { initialUrl: "/" + route + "?id=one" });
  expect(await screen.findByText(label)).toBeTruthy();
});
test("compression previews do not offer to save unprocessed files", async () => {
  renderRouter(routes, { initialUrl: "/tools?id=one" });
  await fireEventAsync.press(await screen.findByText("Compress"));
  expect(screen.getByText("Balanced")).toBeTruthy();
  expect(screen.queryByText("Save smaller copy")).toBeNull();
});
test("reordering clears an outdated split point", async () => {
  renderRouter(routes, { initialUrl: "/organize?id=one" });
  await fireEventAsync.press(await screen.findByText("Split here"));
  expect(screen.getByText("Split after page 1")).toBeTruthy();
  await fireEventAsync.press(screen.getAllByText("Down")[0]);
  expect(screen.getByText("Save copy")).toBeTruthy();
});
test.each(["tools", "redact", "requests", "backup"])(
  "free users cannot bypass %s by deep link",
  async (route) => {
    useAppStore.setState({ pro: false });
    renderRouter(routes, { initialUrl: "/" + route + "?id=one" });
    expect(await screen.findByText("View Pro plans")).toBeTruthy();
  },
);
test("free organizer keeps split and merge and hides advanced controls", async () => {
  useAppStore.setState({ pro: false });
  renderRouter(routes, { initialUrl: "/organize?id=one" });
  expect(await screen.findByText("Split here")).toBeTruthy();
  expect(screen.getByText("Append PDF")).toBeTruthy();
  expect(screen.queryByText("Rotate")).toBeNull();
  expect(screen.queryByText("Remove")).toBeNull();
});
