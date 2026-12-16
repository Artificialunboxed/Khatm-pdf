const { getDefaultConfig } = require("expo/metro-config");
const fs = require("node:fs");
const path = require("node:path");
const { gunzipSync } = require("node:zlib");
const config = getDefaultConfig(__dirname);
// Bundle the LSTM engine and language packs as binary assets, outside the JS heap at launch.
const dir = path.join(__dirname, "assets/ocr");
fs.mkdirSync(dir, { recursive: true });
function asset(name, data) {
  const file = path.join(dir, name + ".bin");
  if (!fs.existsSync(file) || !fs.readFileSync(file).equals(data))
    fs.writeFileSync(file, data);
}
asset(
  "core",
  fs.readFileSync(
    require.resolve("tesseract.js-core/tesseract-core-lstm.wasm.js"),
  ),
);
for (const lang of ["hin", "ara", "spa"]) {
  asset(
    lang,
    gunzipSync(
      fs.readFileSync(
        require.resolve(
          "@tesseract.js-data/" +
            lang +
            "/4.0.0_best_int/" +
            lang +
            ".traineddata.gz",
        ),
      ),
    ),
  );
}
config.resolver.assetExts.push("bin");
module.exports = config;
const worker = require("esbuild").buildSync({
  entryPoints: [path.join(__dirname, "scripts/worker/protect.mjs")],
  bundle: true,
  platform: "browser",
  target: "es2022",
  minify: true,
  write: false,
});
asset("protect", Buffer.from(worker.outputFiles[0].contents));
