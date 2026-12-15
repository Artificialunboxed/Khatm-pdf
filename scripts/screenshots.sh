#!/bin/bash
set -euo pipefail
trap 'echo "::error::Simulator capture failed at line $LINENO"' ERR
mkdir -p screenshots
app=com.vellumpdf.app
for family in 'iPhone 17 Pro Max' 'iPad Pro 13-inch'; do
  id=$(xcrun simctl list devices available -j | FAMILY="$family" python3 -c 'import json,os,sys; print(next((d["udid"] for ds in json.load(sys.stdin)["devices"].values() for d in ds if d["name"].startswith(os.environ["FAMILY"])), ""))')
  if [[ -z "$id" ]]; then xcrun simctl list devices available; exit 1; fi
  platform=${family%% *}
  xcrun simctl bootstatus "$id" -b
  xcrun simctl install "$id" ios/build/Build/Products/Release-iphonesimulator/KhatmPDF.app
  xcrun simctl status_bar "$id" override --time 9:41 --batteryState charged --batteryLevel 100 || true
  xcrun simctl launch "$id" "$app"
  sleep 12
  container=$(xcrun simctl get_app_container "$id" "$app" data)
  db=$(find "$container" -name vellum.db -print -quit)
  test -n "$db"
  xcrun simctl terminate "$id" "$app"
  sqlite3 "$db" "INSERT OR REPLACE INTO app_settings VALUES('intro','done');"
  xcrun simctl launch "$id" "$app"
  sleep 6
  for route in home scan insert templates vault; do
    if [[ "$route" != home ]]; then
      xcrun simctl terminate "$id" "$app"
      sqlite3 "$db" "INSERT OR REPLACE INTO app_settings VALUES('captureRoute','$route');"
      xcrun simctl launch "$id" "$app"
      sleep 7
    fi
    xcrun simctl io "$id" screenshot "screenshots/$platform-$route.png"
  done
  xcrun simctl shutdown "$id"
done
xcrun swift scripts/validate-shots.swift
