#!/system/bin/sh
# Magisk v28+ / KernelSU / APatch action button helper (CLI fallback when no WebUI is opened).

MODDIR=${0%/*}
RFCTL="$MODDIR/bin/rfctl"

echo "=========================================="
echo " Recovery Flasher & Auto-Rollback Guard"
echo "=========================================="
MODE="IDLE"
[ -r "$MODDIR/state/mode" ] && IFS= read -r MODE < "$MODDIR/state/mode"
echo "Guard state : $MODE"
echo "Slot suffix : $(getprop ro.boot.slot_suffix 2>/dev/null || echo 'A-only')"
echo "Boot reason : $(getprop sys.boot.reason 2>/dev/null || getprop ro.boot.bootreason 2>/dev/null || echo 'unknown')"

FLASH_CNT=$(find "$MODDIR/flash" -maxdepth 1 -type f ! -name 'README.txt' ! -name '.*' 2>/dev/null | wc -l | tr -d ' ')
STOCK_CNT=$(find "$MODDIR/stock" -maxdepth 1 -type f ! -name 'README.txt' ! -name '.*' 2>/dev/null | wc -l | tr -d ' ')
REP_CNT=$(wc -l < "$MODDIR/reports/index.jsonl" 2>/dev/null | tr -d ' ' || echo 0)

echo "flash/ imgs : ${FLASH_CNT:-0}"
echo "stock/ imgs : ${STOCK_CNT:-0}"
echo "Crash rpts  : ${REP_CNT:-0}"
echo "------------------------------------------"

if [ -x "$RFCTL" ] || [ -f "$RFCTL" ]; then
  echo "Quick self-test:"
  /system/bin/sh "$RFCTL" selftest
  echo ""
  echo "Use WebUI (KernelSU / APatch / MMRL / KsuWebUIStandalone)"
  echo "or run: sh $RFCTL <status|partitions|files|preflight|flash|rollback|reports>"
fi
