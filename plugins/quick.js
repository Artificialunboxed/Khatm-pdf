/* global __dirname */
const {
  withAndroidManifest,
  withDangerousMod,
} = require("expo/config-plugins");
const fs = require("node:fs"),
  path = require("node:path");
module.exports = function (config) {
  config = withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application[0];
    app.receiver ??= [];
    app.receiver.push({
      $: { "android:name": ".KhatmWidget", "android:exported": "false" },
      "intent-filter": [
        {
          action: [
            {
              $: {
                "android:name": "android.appwidget.action.APPWIDGET_UPDATE",
              },
            },
          ],
        },
      ],
      "meta-data": [
        {
          $: {
            "android:name": "android.appwidget.provider",
            "android:resource": "@xml/khatm_widget",
          },
        },
      ],
    });
    app.service ??= [];
    app.service.push({
      $: {
        "android:name": ".KhatmTile",
        "android:label": "Scan PDF",
        "android:icon": "@drawable/khatm_scan",
        "android:permission": "android.permission.BIND_QUICK_SETTINGS_TILE",
        "android:exported": "true",
      },
      "intent-filter": [
        {
          action: [
            {
              $: {
                "android:name": "android.service.quicksettings.action.QS_TILE",
              },
            },
          ],
        },
      ],
    });
    return c;
  });
  return withDangerousMod(config, [
    "android",
    (c) => {
      const root = path.join(c.modRequest.platformProjectRoot, "app/src/main");
      function write(file, data) {
        const filePath = path.join(root, file);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, data);
      }
      write(
        "res/xml/khatm_widget.xml",
        '<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android" android:minWidth="180dp" android:minHeight="50dp" android:updatePeriodMillis="0" android:initialLayout="@layout/khatm_tools" android:resizeMode="horizontal" android:widgetCategory="home_screen"/>',
      );
      write(
        "res/drawable/khatm_scan.xml",
        '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24"><path android:fillColor="#FFFFFFFF" android:pathData="M3,3h6v2H5v4H3zM15,3h6v6h-2V5h-4zM3,15h2v4h4v2H3zM19,15h2v6h-6v-2h4zM2,11h20v2H2z"/></vector>',
      );
      write(
        "res/layout/khatm_tools.xml",
        '<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android" android:layout_width="match_parent" android:layout_height="match_parent" android:background="#1E40AF" android:orientation="horizontal">' +
          ["Scan", "Sign", "Folder"]
            .map(
              (t) =>
                '<TextView android:id="@+id/khatm_' +
                t.toLowerCase() +
                '" android:layout_width="0dp" android:layout_weight="1" android:layout_height="match_parent" android:gravity="center" android:textColor="#FFFFFF" android:text="' +
                t +
                '"/>',
            )
            .join("") +
          "</LinearLayout>",
      );
      write(
        "java/com/vellumpdf/app/KhatmWidget.kt",
        fs.readFileSync(path.join(__dirname, "KhatmWidget.kt"), "utf8"),
      );
      return c;
    },
  ]);
};
