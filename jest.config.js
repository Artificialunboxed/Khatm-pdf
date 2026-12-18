module.exports = {
  transformIgnorePatterns: require("jest-expo/jest-preset").transformIgnorePatterns.map(
    (pattern) => pattern.replace(".pnpm|", ".pnpm|decode-uri-component|"),
  ),
  preset: "jest-expo",
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
};
