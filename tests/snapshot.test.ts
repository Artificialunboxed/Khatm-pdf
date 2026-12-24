import { snapshotFilter } from "@/engines/snapshot";
test("snapshot sync skips exact repeats, keeps conflicts and ignores unrelated files", async () => {
  const bytes = Uint8Array.of(1, 2);
  const read = jest.fn(async () => bytes);
  const accept = snapshotFilter([
    {title: "Sample", file_size_bytes: 2},
    {title: "Other", file_size_bytes: 3},
  ], read);
  expect(await accept("Sample", Uint8Array.of(1, 2))).toBe(false);
  expect(await accept("Sample", Uint8Array.of(2, 1))).toBe(true);
  expect(await accept("Sample", Uint8Array.of(2, 1))).toBe(false);
  expect(await accept("Other", Uint8Array.of(1, 2))).toBe(true);
  expect(read).toHaveBeenCalledTimes(1);
  expect([...bytes]).toEqual([0, 0]);
});
