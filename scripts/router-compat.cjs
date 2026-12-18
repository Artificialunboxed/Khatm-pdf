// Expo Router 55 uses query-string 7 (CJS). The patched decoder is ESM.
const fs = require("node:fs");
const file = require.resolve("query-string");
const source = fs.readFileSync(file, "utf8");
const original = "const decodeComponent = require('decode-uri-component');";
const replacement =
  "const decodeComponent = require('decode-uri-component').default;";
if (source.includes(original))
  fs.writeFileSync(file, source.replace(original, replacement));
if (require("query-string").parse("name=Khatm%20PDF").name !== "Khatm PDF") {
  throw new Error("Router query decoding failed");
}
