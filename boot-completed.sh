#!/system/bin/sh
# Native KernelSU / APatch boot-completed hook (idempotent with service.sh).

MODDIR=${0%/*}
MODE_FILE="$MODDIR/state/mode"

if [ -r "$MODE_FILE" ]; then
  IFS= read -r MODE < "$MODE_FILE" 2>/dev/null || MODE="IDLE"
else
  exit 0
fi

[ "$MODE" = "ARMED_BOOT" ] || exit 0

exec /system/bin/sh "$MODDIR/bin/rfctl" hook-boot-completed
