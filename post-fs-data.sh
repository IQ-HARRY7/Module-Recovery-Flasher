#!/system/bin/sh
# Ultra-fast early-boot guard hook (runs synchronously before Zygote/SystemUI).
# On 99.9% of boots (IDLE / VERIFIED / ROLLED_BACK), exits in ~1-2ms with zero extra forks.

MODDIR=${0%/*}
MODE_FILE="$MODDIR/state/mode"

if [ -r "$MODE_FILE" ]; then
  IFS= read -r MODE < "$MODE_FILE" 2>/dev/null || MODE="IDLE"
else
  exit 0
fi

case "$MODE" in
  ARMED_BOOT|ARMED_RECOVERY)
    exec /system/bin/sh "$MODDIR/bin/rfctl" hook-post-fs-data
    ;;
  *)
    exit 0
    ;;
esac
