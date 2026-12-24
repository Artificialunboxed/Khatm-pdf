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
    subprocess.run(["xcrun","simctl", *args], check=True, timeout={"bootstatus": 360, "launch": 120, "install": 120}.get(args[0], 60))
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
  sim bootstatus "$id" -b
  for attempt in 1 2 3; do
    if sim install "$id" ios/build/Build/Products/Release-iphonesimulator/KhatmPDF.app; then break; fi
    sleep 10
  done
  sim status_bar "$id" override --time 9:41 --batteryState charged --batteryLevel 100 || true
  for attempt in 1 2 3; do
    if sim launch "$id" "$app"; then break; fi
    sleep 10
  done
  sleep 20
  container=$(xcrun simctl get_app_container "$id" "$app" data)
  db=$(find "$container" -name vellum.db -print -quit)
  if [[ -z "$db" ]]; then
    sim io "$id" screenshot "screenshots/$platform-startup.png" || true
    echo "::error::No library created on $platform"
    exit 1
  fi
  sim terminate "$id" "$app"
  sqlite3 "$db" "INSERT OR REPLACE INTO app_settings VALUES('intro','done');"
  sim launch "$id" "$app"
  sleep 6
  for route in home scan insert folder vault; do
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
