#!/bin/sh
# Builds a flashable Magisk / KernelSU / APatch module zip in dist/
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$ROOT"

VER=$(sed -n 's/^version=//p' module.prop | tr -d '\r')
ID=$(sed -n 's/^id=//p' module.prop | tr -d '\r')
OUT_DIR="$ROOT/dist"
OUT_ZIP="$OUT_DIR/${ID}-v${VER}.zip"
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT

mkdir -p "$OUT_DIR"

# Copy module payload only (exclude tests, dist, planning docs, git metadata)
cp -a module.prop customize.sh post-fs-data.sh service.sh boot-completed.sh \
      action.sh uninstall.sh bin lib config stock flash webroot META-INF \
      "$STAGE/"

# Ensure runtime dirs exist in zip (clean of local test leftovers)
mkdir -p "$STAGE/state" "$STAGE/reports"
echo "IDLE" > "$STAGE/state/mode"

# Enforce executable bits on module scripts
chmod 0755 "$STAGE/post-fs-data.sh" "$STAGE/service.sh" "$STAGE/boot-completed.sh" \
           "$STAGE/action.sh" "$STAGE/uninstall.sh" "$STAGE/bin/rfctl" "$STAGE/lib/common.sh" \
           "$STAGE/META-INF/com/google/android/update-binary"

rm -f "$OUT_ZIP"
(cd "$STAGE" && zip -r -9 -q "$OUT_ZIP" .)

echo "Built: $OUT_ZIP ($(wc -c < "$OUT_ZIP" | tr -d ' ') bytes)"
