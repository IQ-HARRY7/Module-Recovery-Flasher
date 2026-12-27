# Recovery Flasher — Installer (sourced by Magisk / KernelSU / APatch update-binary)
SKIPUNZIP=0

OLD_MODDIR="/data/adb/modules/recovery_flasher"

ui_print "***********************************************"
ui_print "  Recovery Flasher & Auto-Rollback Guard v1.0.0"
ui_print "  Fast dd flasher + early-boot crash recovery"
ui_print "***********************************************"

# Create required directories
mkdir -p "$MODPATH/stock" "$MODPATH/flash" "$MODPATH/config" "$MODPATH/state" "$MODPATH/reports"

# Preserve user data across module upgrades
if [ -d "$OLD_MODDIR" ]; then
  ui_print "- Preserving existing user data from previous install..."
  for _sub in stock flash reports; do
    if [ -d "$OLD_MODDIR/$_sub" ]; then
      cp -af "$OLD_MODDIR/$_sub/." "$MODPATH/$_sub/" 2>/dev/null || true
    fi
  done
  if [ -f "$OLD_MODDIR/config/config.env" ]; then
    cp -af "$OLD_MODDIR/config/config.env" "$MODPATH/config/config.env" 2>/dev/null || true
  fi
  if [ -d "$OLD_MODDIR/state" ]; then
    cp -af "$OLD_MODDIR/state/." "$MODPATH/state/" 2>/dev/null || true
  fi
fi

# Initialize default state if absent
if [ ! -f "$MODPATH/state/mode" ]; then
  echo "IDLE" > "$MODPATH/state/mode"
fi
if [ ! -f "$MODPATH/config/config.env" ]; then
  cat > "$MODPATH/config/config.env" <<'EOF'
# Recovery Flasher configuration
MAX_BOOT_ATTEMPTS=1
WATCHDOG_TIMEOUT_SEC=120
SETTLE_DELAY_SEC=10
AUTO_REBOOT_ON_ROLLBACK=1
VERIFY_FLASH_WRITE=1
VERIFY_ROLLBACK_WRITE=1
STRICT_RECOVERY_ROLLBACK=0
CAPTURE_LOGCAT=1
DD_BLOCK_SIZE=4194304
MAX_REPORTS=15
MIRROR_REPORTS_SDCARD=0
EOF
fi

# Set permissions
set_perm_recursive "$MODPATH" 0 0 0755 0644
set_perm "$MODPATH/post-fs-data.sh" 0 0 0755
set_perm "$MODPATH/service.sh" 0 0 0755
set_perm "$MODPATH/boot-completed.sh" 0 0 0755
set_perm "$MODPATH/action.sh" 0 0 0755
set_perm "$MODPATH/uninstall.sh" 0 0 0755
set_perm "$MODPATH/bin/rfctl" 0 0 0755
set_perm "$MODPATH/lib/common.sh" 0 0 0755

# Detect device slot & warn if boot-only / no pstore
_slot=$(getprop ro.boot.slot_suffix 2>/dev/null)
if [ -n "$_slot" ]; then
  ui_print "- Detected A/B slot device (active slot: $_slot)"
else
  ui_print "- Detected A-only partition layout"
fi
if [ -d /sys/fs/pstore ]; then
  ui_print "- pstore/ramoops directory present"
else
  ui_print "! Warning: /sys/fs/pstore not found (using attempt counter + watchdog)"
fi

ui_print "- Place target images in: /data/adb/modules/recovery_flasher/flash/"
ui_print "- Place stock backups in: /data/adb/modules/recovery_flasher/stock/"
ui_print "- Open WebUI in KernelSU / APatch / MMRL / KsuWebUIStandalone"
ui_print "- Done!"
