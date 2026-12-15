#!/bin/bash
set -euo pipefail
trap 'echo "::error::Simulator capture failed at line $LINENO"' ERR
mkdir -p screenshots
# Bound individual simulator operations and report which device needs attention.
sim() {
  python3 - "$@" <<'PYTHON'
import subprocess, sys
args = sys.argv[1:]
try:
    subprocess.run(["xcrun","simctl", *args], check=True, timeout=210 if args[0]=="bootstatus" else 55)
except subprocess.TimeoutExpired:
    sys.exit("::error::Simulator timeout at "+args[0])
PYTHON
}
app=com.vellumpdf.app
for family in 'iPhone 17 Pro Max' 'iPad Pro 13-inch'; do
  device_type=$(xcrun simctl list devicetypes -j | FAMILY="$family" python3 -c 'import json,os,sys; print([d["identifier"] for d in json.load(sys.stdin)["devicetypes"] if d["name"].startswith(os.environ["FAMILY"])][-1])')
  runtime=$(xcrun simctl list runtimes -j | python3 -c 'import json,sys; print(max([r for r in json.load(sys.stdin)["runtimes"] if r["isAvailable"] and r["name"].startswith("iOS ")],key=lambda r:tuple(map(int,r["version"].split("."))))["identifier"])')
  id=$(xcrun simctl create "Khatm Preview" "$device_type" "$runtime")
  platform=${family%% *}
  echo "::notice::Starting $platform"
  echo "::notice::$device_type on $runtime"
  sim boot "$id"
  sleep 25
  for attempt in 1 2 3; do
    if sim install "$id" ios/build/Build/Products/Release-iphonesimulator/KhatmPDF.app; then break; fi
    sleep 10
  done
  sim status_bar "$id" override --time 9:41 --batteryState charged --batteryLevel 100 || true
  for attempt in 1 2 3; do
    if sim launch "$id" "$app"; then break; fi
    sleep 10
  done
  sleep 15
  container=$(xcrun simctl get_app_container "$id" "$app" data)
  db=$(find "$container" -name vellum.db -print -quit)
  test -n "$db"
  sim terminate "$id" "$app"
  sqlite3 "$db" "INSERT OR REPLACE INTO app_settings VALUES('intro','done');"
  sim launch "$id" "$app"
  sleep 6
  for route in home scan insert templates vault; do
    if [[ "$route" != home ]]; then
      sim terminate "$id" "$app"
      sqlite3 "$db" "INSERT OR REPLACE INTO app_settings VALUES('captureRoute','$route');"
      sim launch "$id" "$app"
      sleep 7
    fi
    echo "::notice::Capturing $platform $route"
    sim io "$id" screenshot "screenshots/$platform-$route.png"
  done
  sim shutdown "$id" || true
done
xcrun swift scripts/validate-shots.swift
