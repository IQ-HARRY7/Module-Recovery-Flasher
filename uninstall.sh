#!/system/bin/sh
# Safe uninstall hook — notifies user without destroying exported /sdcard backups.

MODDIR=${0%/*}
rm -rf "$MODDIR/state/.lock" 2>/dev/null || true
