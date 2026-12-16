const { defineConfig } = require("eslint/config");
module.exports = defineConfig([
  require("eslint-config-expo/flat"),
  { ignores: ["dist/**", ".expo/**", "launch/site/export.min.js"] },
]);
