import { requestReview } from "@/engines/reviewAccess";
import { review, external, prompt } from "@/engines/aiBridge";
import { useAppStore } from "@/store/useAppStore";
import { setStringAsync } from "expo-clipboard";
import { shareFiles } from "@/db/files";
import type { Database } from "@/db/schema";
import type { Document } from "@/db/queries";
const mockText = jest.fn(async () => "x".repeat(35000));
jest.mock("@/engines/nativePdf", () => ({ extract: () => mockText() }));
jest.mock("@/db/files", () => ({
  shareFiles: jest.fn(),
  local: () => ({ uri: "local.pdf" }),
}));
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn() }));
const db: Database = {
  runSync: jest.fn(),
  getFirstSync: jest.fn(),
  execSync: jest.fn(),
  getAllSync: jest.fn(),
};
const doc = { id: "a", title: "local.pdf" } as Document;
const url = process.env.EXPO_PUBLIC_AI_REVIEW_URL;
const originalFetch = global.fetch;
const request = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = request;
  process.env.EXPO_PUBLIC_AI_REVIEW_URL = "https://example.invalid/review";
  useAppStore.setState({ ai: true, pro: true });
});
afterEach(() => {
  global.fetch = originalFetch;
  if (url === undefined) delete process.env.EXPO_PUBLIC_AI_REVIEW_URL;
  else process.env.EXPO_PUBLIC_AI_REVIEW_URL = url;
  useAppStore.setState({ ai: false, pro: false });
});
test("Normal, free and exhausted plans never extract or send text", async () => {
  useAppStore.setState({ ai: false });
  await expect(review(db, doc)).rejects.toThrow();
  useAppStore.setState({ ai: true, pro: false });
  await expect(review(db, doc)).rejects.toThrow();
  useAppStore.setState({ pro: true });
  jest.mocked(db.getFirstSync).mockReturnValueOnce({ value: "30" });
  await expect(review(db, doc)).rejects.toThrow(/30/);
  expect(request).not.toHaveBeenCalled();
  expect(mockText).not.toHaveBeenCalled();
});
test("approved review caps text and records usage only on valid responses", async () => {
  request.mockResolvedValueOnce({ ok: true, json: async () => ({}) });
  await expect(review(db, doc)).rejects.toThrow();
  expect(db.runSync).not.toHaveBeenCalled();
  request.mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      summary: ["Brief"],
      keyFacts: [],
      redFlags: [],
      suggestedEdits: [],
    }),
  });
  expect(await review(db, doc)).toContain("Brief");
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({
    text: "x".repeat(25000),
  });
  expect(db.runSync).toHaveBeenCalledTimes(1);
});
test("revoking Pro during extraction prevents transmission", async () => {
  mockText.mockImplementationOnce(async () => {
    useAppStore.setState({ pro: false });
    return "private";
  });
  await expect(review(db, doc)).rejects.toThrow();
  await expect(external(db, doc)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
  expect(shareFiles).not.toHaveBeenCalled();
});
test("external handoff copies a prompt and uses the share sheet", async () => {
  await external(db, doc);
  expect(setStringAsync).toHaveBeenCalledWith(prompt);
  expect(shareFiles).toHaveBeenCalledWith(db, [doc]);
  expect(request).not.toHaveBeenCalled();
});

test("discard a response if AI was disabled while waiting", async () => {
  request.mockResolvedValueOnce({
    ok: true,
    json: async () => {
      useAppStore.setState({ ai: false });
      return { summary: ["Brief"], keyFacts: [], redFlags: [], suggestedEdits: [] };
    },
  });
  await expect(review(db, doc)).rejects.toThrow();
  expect(db.runSync).not.toHaveBeenCalled();
});

test.each(["http://example.invalid/review", "https://example.invalid/review?key=test",
  "https://test@example.invalid/review", "https://example.invalid/#test"])(
  "unapproved review URL shape does not extract or send text (%s)", async url => {
    process.env.EXPO_PUBLIC_AI_REVIEW_URL = url;
    await expect(review(db, doc)).rejects.toThrow();
    expect(mockText).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  },
);

test("question reviews stop at the service limits and omit cookies", async () => {
  await expect(requestReview({text: "Example", question: "Q".repeat(1001)})).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce({ok: true, json: async () => {
    useAppStore.setState({pro: false});
    return {answer: "Example"};
  }});
  await expect(requestReview({text: "Example", task: "Review contract risks"})).rejects.toThrow();
  expect(request.mock.calls[0][1]).toMatchObject({credentials: "omit", redirect: "error"});
});
