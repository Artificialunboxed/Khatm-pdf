/* global __dirname */
const { withAppDelegate } = require("expo/config-plugins");
const fs = require("node:fs"),
  path = require("node:path");
module.exports = (config) =>
  withAppDelegate(config, (c) => {
    const source = c.modResults.contents;
    if (!source.includes("func indexKhatmTools")) {
      c.modResults.contents =
        source
          .replace(
            "let delegate = ReactNativeDelegate()",
            "indexKhatmTools()\n    let delegate = ReactNativeDelegate()",
          )
          .replace(
            "let result = RCTLinkingManager.application",
            `if let id = userActivity.userInfo?[CSSearchableItemActivityIdentifier] as? String, id.hasPrefix("khatm."),let url=URL(string:"khatmpdf:///"+String(id.dropFirst(6))) {
      application.open(url)
      return true
    }
    let result = RCTLinkingManager.application`,
          ) + fs.readFileSync(path.join(__dirname, "Shortcuts.swift"), "utf8");
    }
    return c;
  });
