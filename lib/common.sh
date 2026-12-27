#!/system/bin/sh
# Recovery Flasher — Shared POSIX shell library
# Portable across Android mksh, Magisk BusyBox ash, Toybox, bash, dash.

RF_VERSION="1.0.0"
RF_VERSION_CODE="100"
RF_MODULE_ID="recovery_flasher"

# Overridable paths for isolated automated testing
RF_MODDIR="${RF_MODDIR:-/data/adb/modules/recovery_flasher}"
RF_BLOCK_ROOT="${RF_BLOCK_ROOT:-/dev/block}"
RF_PSTORE_DIR="${RF_PSTORE_DIR:-/sys/fs/pstore}"
RF_LAST_KMSG="${RF_LAST_KMSG:-/proc/last_kmsg}"
RF_RECOVERY_CACHE="${RF_RECOVERY_CACHE:-/cache/recovery}"
RF_RECOVERY_CACHE_ALT="${RF_RECOVERY_CACHE_ALT:-/data/cache/recovery}"
RF_SDCARD_EXPORT_DIR="${RF_SDCARD_EXPORT_DIR:-/sdcard/Download/RecoveryFlasher}"
RF_BROWSE_ROOTS="${RF_BROWSE_ROOTS:-/sdcard:/storage/emulated/0:/data/media/0}"
RF_UPTIME_FILE="${RF_UPTIME_FILE:-/proc/uptime}"
RF_TEST_MODE="${RF_TEST_MODE:-0}"

# Overridable system commands for dependency injection in tests
RF_BIN_GETPROP="${RF_BIN_GETPROP:-getprop}"
RF_BIN_REBOOT="${RF_BIN_REBOOT:-reboot}"
RF_BIN_DMESG="${RF_BIN_DMESG:-dmesg}"
RF_BIN_LOGCAT="${RF_BIN_LOGCAT:-logcat}"
RF_BIN_BLOCKDEV="${RF_BIN_BLOCKDEV:-blockdev}"
RF_BIN_SYNC="${RF_BIN_SYNC:-sync}"
RF_BIN_DF="${RF_BIN_DF:-df}"
RF_BIN_PS="${RF_BIN_PS:-ps}"

# Derived module directories
RF_STOCK_DIR="$RF_MODDIR/stock"
RF_FLASH_DIR="$RF_MODDIR/flash"
RF_CONFIG_DIR="$RF_MODDIR/config"
RF_CONFIG_FILE="$RF_CONFIG_DIR/config.env"
RF_STATE_DIR="$RF_MODDIR/state"
RF_MODE_FILE="$RF_STATE_DIR/mode"
RF_ACTIVE_FILE="$RF_STATE_DIR/active.env"
RF_PSTORE_BASE_FILE="$RF_STATE_DIR/pstore_baseline.txt"
RF_RECLOG_BASE_FILE="$RF_STATE_DIR/recovery_baseline.txt"
RF_CACHE_FILE="$RF_STATE_DIR/image_cache.db"
RF_HISTORY_FILE="$RF_STATE_DIR/history.jsonl"
RF_LOCK_DIR="$RF_STATE_DIR/.lock"
RF_REPORTS_DIR="$RF_MODDIR/reports"
RF_REPORTS_INDEX="$RF_REPORTS_DIR/index.jsonl"

# Default config values
rf_config_defaults() {
  CFG_MAX_BOOT_ATTEMPTS=1
  CFG_WATCHDOG_TIMEOUT_SEC=120
  CFG_SETTLE_DELAY_SEC=10
  CFG_AUTO_REBOOT_ON_ROLLBACK=1
  CFG_VERIFY_FLASH_WRITE=1
  CFG_VERIFY_ROLLBACK_WRITE=1
  CFG_STRICT_RECOVERY_ROLLBACK=0
  CFG_CAPTURE_LOGCAT=1
  CFG_DD_BLOCK_SIZE=4194304
  CFG_MAX_REPORTS=15
  CFG_MIRROR_REPORTS_SDCARD=0
}

rf_ensure_dirs() {
  mkdir -p "$RF_STOCK_DIR" "$RF_FLASH_DIR" "$RF_CONFIG_DIR" "$RF_STATE_DIR" "$RF_REPORTS_DIR" 2>/dev/null || true
}

# ---------------------------------------------------------------------------
# Time & formatting helpers
# ---------------------------------------------------------------------------

rf_now_epoch() {
  date +%s 2>/dev/null || echo 0
}

rf_now_iso() {
  date -u +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date +"%Y-%m-%dT%H:%M:%S" 2>/dev/null || echo "unknown"
}

rf_now_stamp() {
  date -u +"%Y%m%d_%H%M%S" 2>/dev/null || echo "00000000_000000"
}

# Monotonic milliseconds from /proc/uptime (zero subshells when possible)
rf_uptime_ms() {
  if [ -r "$RF_UPTIME_FILE" ]; then
    IFS=' ' read -r _up _rest < "$RF_UPTIME_FILE" 2>/dev/null || _up=""
    case "$_up" in
      *.*)
        _sec="${_up%%.*}"
        _frac="${_up#*.}"
        _frac="${_frac}000"
        _ms=$(printf '%.3s' "$_frac")
        # Strip leading zeros safely to avoid octal interpretation
        _ms="${_ms#0}"
        _ms="${_ms#0}"
        [ -z "$_ms" ] && _ms=0
        case "$_sec" in ''|*[!0-9]*) _sec=0 ;; esac
        case "$_ms" in ''|*[!0-9]*) _ms=0 ;; esac
        echo $((_sec * 1000 + _ms))
        return 0
        ;;
    esac
  fi
  _d=$(date +%s%3N 2>/dev/null || echo "")
  case "$_d" in
    ''|*[!0-9]*) echo $(( $(rf_now_epoch) * 1000 )) ;;
    *) echo "$_d" ;;
  esac
}

rf_getprop() {
  _prop="$1"
  if command -v "$RF_BIN_GETPROP" >/dev/null 2>&1 || [ -x "$RF_BIN_GETPROP" ]; then
    "$RF_BIN_GETPROP" "$_prop" 2>/dev/null | tr -d '\r'
  else
    echo ""
  fi
}

rf_sync() {
  if command -v "$RF_BIN_SYNC" >/dev/null 2>&1 || [ -x "$RF_BIN_SYNC" ]; then
    "$RF_BIN_SYNC" 2>/dev/null || true
  fi
}

rf_file_size() {
  _f="$1"
  if [ -f "$_f" ]; then
    wc -c < "$_f" 2>/dev/null | tr -d ' \t\r\n'
  else
    echo 0
  fi
}

rf_file_mtime() {
  _f="$1"
  _m=$(stat -c %Y "$_f" 2>/dev/null || echo "")
  case "$_m" in
    ''|*[!0-9]*)
      _m=$(date -r "$_f" +%s 2>/dev/null || echo 0)
      ;;
  esac
  echo "${_m:-0}"
}

rf_sha256() {
  _f="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$_f" 2>/dev/null | awk '{print $1}'
  elif command -v busybox >/dev/null 2>&1; then
    busybox sha256sum "$_f" 2>/dev/null | awk '{print $1}'
  else
    echo ""
  fi
}

rf_sha256_prefix() {
  _f="$1"
  _n="$2"
  if [ -z "$_n" ] || [ "$_n" -le 0 ] 2>/dev/null; then
    echo ""
    return 1
  fi
  head -c "$_n" "$_f" 2>/dev/null | sha256sum 2>/dev/null | awk '{print $1}'
}

rf_block_size() {
  _dev="$1"
  if [ "$RF_TEST_MODE" = "1" ] && [ -f "$_dev" ]; then
    rf_file_size "$_dev"
    return 0
  fi
  _sz=""
  if command -v "$RF_BIN_BLOCKDEV" >/dev/null 2>&1 || [ -x "$RF_BIN_BLOCKDEV" ]; then
    _sz=$("$RF_BIN_BLOCKDEV" --getsize64 "$_dev" 2>/dev/null | tr -d ' \t\r\n')
  fi
  case "$_sz" in
    ''|0|*[!0-9]*)
      _base=$(basename "$_dev")
      if [ -r "/sys/class/block/$_base/size" ]; then
        _sectors=$(cat "/sys/class/block/$_base/size" 2>/dev/null | tr -d ' \t\r\n')
        case "$_sectors" in
          ''|*[!0-9]*) _sz=0 ;;
          *) _sz=$((_sectors * 512)) ;;
        esac
      else
        _sz=0
      fi
      ;;
  esac
  echo "${_sz:-0}"
}

rf_realpath() {
  _p="$1"
  if command -v readlink >/dev/null 2>&1; then
    _r=$(readlink -f "$_p" 2>/dev/null || echo "")
    if [ -n "$_r" ]; then
      echo "$_r"
      return 0
    fi
  fi
  echo "$_p"
}

rf_free_bytes() {
  _dir="$1"
  _kb=$( (command -v "$RF_BIN_DF" >/dev/null 2>&1 || [ -x "$RF_BIN_DF" ]) && "$RF_BIN_DF" -Pk "$_dir" 2>/dev/null | awk 'NR==2 {print $4}' )
  case "$_kb" in
    ''|*[!0-9]*) echo 0 ;;
    *) echo $((_kb * 1024)) ;;
  esac
}

# ---------------------------------------------------------------------------
# JSON escaping & formatting
# ---------------------------------------------------------------------------

# Escape an argument as a JSON string (without surrounding quotes)
rf_json_str() {
  printf '%s' "$1" | awk '
    BEGIN { ORS="" }
    {
      if (NR > 1) printf "\\n"
      gsub(/\\/, "\\\\")
      gsub(/"/, "\\\"")
      gsub(/\r/, "\\r")
      gsub(/\t/, "\\t")
      for (i = 1; i <= length($0); i++) {
        c = substr($0, i, 1)
        printf "%s", c
      }
    }
  ' | tr -d '\001-\010\013\014\016-\037'
}

rf_json_file_str() {
  _f="$1"
  _max="${2:-65536}"
  if [ ! -r "$_f" ]; then
    return 0
  fi
  tail -c "$_max" "$_f" 2>/dev/null | tr -d '\000-\010\013\014\016-\037' | awk '
    BEGIN { ORS="" }
    {
      if (NR > 1) printf "\\n"
      gsub(/\\/, "\\\\")
      gsub(/"/, "\\\"")
      gsub(/\r/, "")
      gsub(/\t/, "\\t")
      printf "%s", $0
    }
  '
}

rf_json_error() {
  _msg="$1"
  _code="${2:-ERR}"
  printf '{"ok":false,"code":"%s","error":"%s"}\n' "$(rf_json_str "$_code")" "$(rf_json_str "$_msg")"
}

# ---------------------------------------------------------------------------
# Strict input validation (prevent path traversal / injection)
# ---------------------------------------------------------------------------

rf_valid_filename() {
  _n="$1"
  [ -n "$_n" ] || return 1
  case "$_n" in
    .|..|-*|*/*|*\\*) return 1 ;;
    *[!A-Za-z0-9._+-]*) return 1 ;;
  esac
  return 0
}

rf_valid_dir_key() {
  case "$1" in
    flash|stock) return 0 ;;
    *) return 1 ;;
  esac
}

rf_dir_for_key() {
  case "$1" in
    flash) echo "$RF_FLASH_DIR" ;;
    stock) echo "$RF_STOCK_DIR" ;;
    *) return 1 ;;
  esac
}

rf_valid_partition() {
  case "$1" in
    recovery|recovery_a|recovery_b|boot|boot_a|boot_b|init_boot|init_boot_a|init_boot_b|vendor_boot|vendor_boot_a|vendor_boot_b)
      return 0 ;;
    *)
      return 1 ;;
  esac
}

rf_base_partition() {
  case "$1" in
    *_a) echo "${1%_a}" ;;
    *_b) echo "${1%_b}" ;;
    *) echo "$1" ;;
  esac
}

rf_is_critical_boot_part() {
  case "$(rf_base_partition "$1")" in
    boot|init_boot|vendor_boot) return 0 ;;
    *) return 1 ;;
  esac
}

rf_valid_report_id() {
  _id="$1"
  [ -n "$_id" ] || return 1
  case "$_id" in
    crash_*) ;;
    *) return 1 ;;
  esac
  case "$_id" in
    *[!A-Za-z0-9_-]*) return 1 ;;
  esac
  return 0
}

rf_valid_uint() {
  case "$1" in
    ''|*[!0-9]*) return 1 ;;
    *) return 0 ;;
  esac
}

rf_path_under_allowed_root() {
  _pr_target="$1"
  case "$_pr_target" in
    ""|*"/.."*|*"../"*|*\\*) return 1 ;;
  esac
  _pr_real=$(rf_realpath "$_pr_target")
  _pr_old_ifs="$IFS"
  IFS=':'
  for _pr_root in $RF_BROWSE_ROOTS; do
    [ -z "$_pr_root" ] && continue
    _pr_rroot=$(rf_realpath "$_pr_root")
    case "$_pr_real" in
      "$_pr_rroot"|"$_pr_rroot"/*)
        IFS="$_pr_old_ifs"
        echo "$_pr_real"
        return 0
        ;;
    esac
  done
  IFS="$_pr_old_ifs"
  return 1
}

# ---------------------------------------------------------------------------
# Atomic writes & single-instance lock
# ---------------------------------------------------------------------------

rf_atomic_write() {
  _dest="$1"
  _content="$2"
  _dir=$(dirname "$_dest")
  mkdir -p "$_dir" 2>/dev/null || true
  _tmp="${_dest}.tmp.$$"
  printf '%s' "$_content" > "$_tmp" || return 1
  rf_sync
  mv -f "$_tmp" "$_dest" || { rm -f "$_tmp"; return 1; }
  return 0
}

rf_lock_acquire() {
  rf_ensure_dirs
  _tries=0
  while ! mkdir "$RF_LOCK_DIR" 2>/dev/null; do
    _tries=$((_tries + 1))
    if [ -r "$RF_LOCK_DIR/pid" ]; then
      _pid=$(cat "$RF_LOCK_DIR/pid" 2>/dev/null | tr -d ' \t\r\n')
      if rf_valid_uint "$_pid" && ! kill -0 "$_pid" 2>/dev/null; then
        rm -rf "$RF_LOCK_DIR" 2>/dev/null || true
        continue
      fi
    else
      # Stale lock without pid after brief wait
      if [ "$_tries" -ge 10 ]; then
        rm -rf "$RF_LOCK_DIR" 2>/dev/null || true
        continue
      fi
    fi
    if [ "$_tries" -ge 50 ]; then
      return 1
    fi
    sleep 0.1 2>/dev/null || sleep 1
  done
  echo "$$" > "$RF_LOCK_DIR/pid" 2>/dev/null || true
  return 0
}

rf_lock_release() {
  if [ -d "$RF_LOCK_DIR" ]; then
    _pid=$(cat "$RF_LOCK_DIR/pid" 2>/dev/null | tr -d ' \t\r\n')
    if [ -z "$_pid" ] || [ "$_pid" = "$$" ]; then
      rm -rf "$RF_LOCK_DIR" 2>/dev/null || true
    fi
  fi
}

# ---------------------------------------------------------------------------
# Safe key=value config & active transaction state (NO eval / NO dot-source)
# ---------------------------------------------------------------------------

rf_config_load() {
  rf_config_defaults
  [ -r "$RF_CONFIG_FILE" ] || return 0
  while IFS='=' read -r _clk _clv; do
    _clk=$(printf '%s' "$_clk" | tr -d ' \t\r')
    _clv=$(printf '%s' "$_clv" | tr -d '\r')
    case "$_clk" in
      ''|'#'*) continue ;;
      MAX_BOOT_ATTEMPTS)
        rf_valid_uint "$_clv" && [ "$_clv" -ge 1 ] && [ "$_clv" -le 5 ] && CFG_MAX_BOOT_ATTEMPTS="$_clv" ;;
      WATCHDOG_TIMEOUT_SEC)
        rf_valid_uint "$_clv" && [ "$_clv" -ge 30 ] && [ "$_clv" -le 600 ] && CFG_WATCHDOG_TIMEOUT_SEC="$_clv" ;;
      SETTLE_DELAY_SEC)
        rf_valid_uint "$_clv" && [ "$_clv" -ge 0 ] && [ "$_clv" -le 60 ] && CFG_SETTLE_DELAY_SEC="$_clv" ;;
      AUTO_REBOOT_ON_ROLLBACK)
        case "$_clv" in 0|1) CFG_AUTO_REBOOT_ON_ROLLBACK="$_clv" ;; esac ;;
      VERIFY_FLASH_WRITE)
        case "$_clv" in 0|1) CFG_VERIFY_FLASH_WRITE="$_clv" ;; esac ;;
      VERIFY_ROLLBACK_WRITE)
        case "$_clv" in 0|1) CFG_VERIFY_ROLLBACK_WRITE="$_clv" ;; esac ;;
      STRICT_RECOVERY_ROLLBACK)
        case "$_clv" in 0|1) CFG_STRICT_RECOVERY_ROLLBACK="$_clv" ;; esac ;;
      CAPTURE_LOGCAT)
        case "$_clv" in 0|1) CFG_CAPTURE_LOGCAT="$_clv" ;; esac ;;
      DD_BLOCK_SIZE)
        case "$_clv" in 1048576|4194304|8388608) CFG_DD_BLOCK_SIZE="$_clv" ;; esac ;;
      MAX_REPORTS)
        rf_valid_uint "$_clv" && [ "$_clv" -ge 3 ] && [ "$_clv" -le 50 ] && CFG_MAX_REPORTS="$_clv" ;;
      MIRROR_REPORTS_SDCARD)
        case "$_clv" in 0|1) CFG_MIRROR_REPORTS_SDCARD="$_clv" ;; esac ;;
    esac
  done < "$RF_CONFIG_FILE"
}

rf_config_save() {
  _body="# Recovery Flasher configuration
MAX_BOOT_ATTEMPTS=$CFG_MAX_BOOT_ATTEMPTS
WATCHDOG_TIMEOUT_SEC=$CFG_WATCHDOG_TIMEOUT_SEC
SETTLE_DELAY_SEC=$CFG_SETTLE_DELAY_SEC
AUTO_REBOOT_ON_ROLLBACK=$CFG_AUTO_REBOOT_ON_ROLLBACK
VERIFY_FLASH_WRITE=$CFG_VERIFY_FLASH_WRITE
VERIFY_ROLLBACK_WRITE=$CFG_VERIFY_ROLLBACK_WRITE
STRICT_RECOVERY_ROLLBACK=$CFG_STRICT_RECOVERY_ROLLBACK
CAPTURE_LOGCAT=$CFG_CAPTURE_LOGCAT
DD_BLOCK_SIZE=$CFG_DD_BLOCK_SIZE
MAX_REPORTS=$CFG_MAX_REPORTS
MIRROR_REPORTS_SDCARD=$CFG_MIRROR_REPORTS_SDCARD
"
  rf_atomic_write "$RF_CONFIG_FILE" "$_body"
}

rf_config_json() {
  printf '{"MAX_BOOT_ATTEMPTS":%s,"WATCHDOG_TIMEOUT_SEC":%s,"SETTLE_DELAY_SEC":%s,"AUTO_REBOOT_ON_ROLLBACK":%s,"VERIFY_FLASH_WRITE":%s,"VERIFY_ROLLBACK_WRITE":%s,"STRICT_RECOVERY_ROLLBACK":%s,"CAPTURE_LOGCAT":%s,"DD_BLOCK_SIZE":%s,"MAX_REPORTS":%s,"MIRROR_REPORTS_SDCARD":%s}' \
    "$CFG_MAX_BOOT_ATTEMPTS" "$CFG_WATCHDOG_TIMEOUT_SEC" "$CFG_SETTLE_DELAY_SEC" \
    "$CFG_AUTO_REBOOT_ON_ROLLBACK" "$CFG_VERIFY_FLASH_WRITE" "$CFG_VERIFY_ROLLBACK_WRITE" \
    "$CFG_STRICT_RECOVERY_ROLLBACK" "$CFG_CAPTURE_LOGCAT" "$CFG_DD_BLOCK_SIZE" \
    "$CFG_MAX_REPORTS" "$CFG_MIRROR_REPORTS_SDCARD"
}

rf_mode_get() {
  if [ -r "$RF_MODE_FILE" ]; then
    IFS= read -r _m < "$RF_MODE_FILE" 2>/dev/null || _m="IDLE"
    case "$_m" in
      IDLE|ARMED_BOOT|ARMED_RECOVERY|ROLLING_BACK|ROLLED_BACK|VERIFIED|ERROR)
        echo "$_m" ;;
      *) echo "IDLE" ;;
    esac
  else
    echo "IDLE"
  fi
}

rf_mode_set() {
  rf_atomic_write "$RF_MODE_FILE" "$1
"
}

rf_active_reset() {
  ACT_PARTITION=""
  ACT_BASE_PART=""
  ACT_BLOCK_PATH=""
  ACT_PART_SIZE=0
  ACT_SLOT=""
  ACT_FLASH_FILE=""
  ACT_FLASH_SIZE=0
  ACT_FLASH_SHA256=""
  ACT_STOCK_FILE=""
  ACT_STOCK_SIZE=0
  ACT_STOCK_SHA256=""
  ACT_ATTEMPT_COUNT=0
  ACT_MAX_ATTEMPTS=1
  ACT_ROLLBACK_REBOOT_COUNT=0
  ACT_ARMED_AT=""
  ACT_ARMED_EPOCH=0
  ACT_FLASH_MS=0
  ACT_VERIFY_MS=0
  ACT_FLASH_MBPS="0"
  ACT_LAST_ROLLBACK_AT=""
  ACT_LAST_ROLLBACK_MS=0
  ACT_LAST_ROLLBACK_VERIFIED=0
  ACT_LAST_CRASH_ID=""
  ACT_LAST_ERROR=""
  ACT_LAST_TRIGGER=""
  ACT_VERIFIED_AT=""
  ACT_VERIFY_FLASH=1
  ACT_VERIFY_ROLLBACK=1
  ACT_WATCHDOG_TIMEOUT=120
  ACT_SETTLE_DELAY=10
  ACT_AUTO_REBOOT=1
  ACT_STRICT_RECOVERY=0
  ACT_DD_BS=4194304
}

rf_active_load() {
  rf_active_reset
  [ -r "$RF_ACTIVE_FILE" ] || return 0
  while IFS='=' read -r _alk _alv; do
    _alk=$(printf '%s' "$_alk" | tr -d ' \t\r')
    _alv=$(printf '%s' "$_alv" | tr -d '\r')
    case "$_alk" in
      ''|'#'*) continue ;;
      ACT_PARTITION) ACT_PARTITION="$_alv" ;;
      ACT_BASE_PART) ACT_BASE_PART="$_alv" ;;
      ACT_BLOCK_PATH) ACT_BLOCK_PATH="$_alv" ;;
      ACT_PART_SIZE) rf_valid_uint "$_alv" && ACT_PART_SIZE="$_alv" ;;
      ACT_SLOT) ACT_SLOT="$_alv" ;;
      ACT_FLASH_FILE) ACT_FLASH_FILE="$_alv" ;;
      ACT_FLASH_SIZE) rf_valid_uint "$_alv" && ACT_FLASH_SIZE="$_alv" ;;
      ACT_FLASH_SHA256) ACT_FLASH_SHA256="$_alv" ;;
      ACT_STOCK_FILE) ACT_STOCK_FILE="$_alv" ;;
      ACT_STOCK_SIZE) rf_valid_uint "$_alv" && ACT_STOCK_SIZE="$_alv" ;;
      ACT_STOCK_SHA256) ACT_STOCK_SHA256="$_alv" ;;
      ACT_ATTEMPT_COUNT) rf_valid_uint "$_alv" && ACT_ATTEMPT_COUNT="$_alv" ;;
      ACT_MAX_ATTEMPTS) rf_valid_uint "$_alv" && ACT_MAX_ATTEMPTS="$_alv" ;;
      ACT_ROLLBACK_REBOOT_COUNT) rf_valid_uint "$_alv" && ACT_ROLLBACK_REBOOT_COUNT="$_alv" ;;
      ACT_ARMED_AT) ACT_ARMED_AT="$_alv" ;;
      ACT_ARMED_EPOCH) rf_valid_uint "$_alv" && ACT_ARMED_EPOCH="$_alv" ;;
      ACT_FLASH_MS) rf_valid_uint "$_alv" && ACT_FLASH_MS="$_alv" ;;
      ACT_VERIFY_MS) rf_valid_uint "$_alv" && ACT_VERIFY_MS="$_alv" ;;
      ACT_FLASH_MBPS) ACT_FLASH_MBPS="$_alv" ;;
      ACT_LAST_ROLLBACK_AT) ACT_LAST_ROLLBACK_AT="$_alv" ;;
      ACT_LAST_ROLLBACK_MS) rf_valid_uint "$_alv" && ACT_LAST_ROLLBACK_MS="$_alv" ;;
      ACT_LAST_ROLLBACK_VERIFIED) rf_valid_uint "$_alv" && ACT_LAST_ROLLBACK_VERIFIED="$_alv" ;;
      ACT_LAST_CRASH_ID) ACT_LAST_CRASH_ID="$_alv" ;;
      ACT_LAST_ERROR) ACT_LAST_ERROR="$_alv" ;;
      ACT_LAST_TRIGGER) ACT_LAST_TRIGGER="$_alv" ;;
      ACT_VERIFIED_AT) ACT_VERIFIED_AT="$_alv" ;;
      ACT_VERIFY_FLASH) rf_valid_uint "$_alv" && ACT_VERIFY_FLASH="$_alv" ;;
      ACT_VERIFY_ROLLBACK) rf_valid_uint "$_alv" && ACT_VERIFY_ROLLBACK="$_alv" ;;
      ACT_WATCHDOG_TIMEOUT) rf_valid_uint "$_alv" && ACT_WATCHDOG_TIMEOUT="$_alv" ;;
      ACT_SETTLE_DELAY) rf_valid_uint "$_alv" && ACT_SETTLE_DELAY="$_alv" ;;
      ACT_AUTO_REBOOT) rf_valid_uint "$_alv" && ACT_AUTO_REBOOT="$_alv" ;;
      ACT_STRICT_RECOVERY) rf_valid_uint "$_alv" && ACT_STRICT_RECOVERY="$_alv" ;;
      ACT_DD_BS) rf_valid_uint "$_alv" && ACT_DD_BS="$_alv" ;;
    esac
  done < "$RF_ACTIVE_FILE"
}

rf_active_save() {
  # Strip newlines from any text field to preserve single-line format
  _clean_err=$(printf '%s' "$ACT_LAST_ERROR" | tr '\r\n' '  ')
  _clean_trig=$(printf '%s' "$ACT_LAST_TRIGGER" | tr '\r\n' '  ')
  _body="ACT_PARTITION=$ACT_PARTITION
ACT_BASE_PART=$ACT_BASE_PART
ACT_BLOCK_PATH=$ACT_BLOCK_PATH
ACT_PART_SIZE=$ACT_PART_SIZE
ACT_SLOT=$ACT_SLOT
ACT_FLASH_FILE=$ACT_FLASH_FILE
ACT_FLASH_SIZE=$ACT_FLASH_SIZE
ACT_FLASH_SHA256=$ACT_FLASH_SHA256
ACT_STOCK_FILE=$ACT_STOCK_FILE
ACT_STOCK_SIZE=$ACT_STOCK_SIZE
ACT_STOCK_SHA256=$ACT_STOCK_SHA256
ACT_ATTEMPT_COUNT=$ACT_ATTEMPT_COUNT
ACT_MAX_ATTEMPTS=$ACT_MAX_ATTEMPTS
ACT_ROLLBACK_REBOOT_COUNT=$ACT_ROLLBACK_REBOOT_COUNT
ACT_ARMED_AT=$ACT_ARMED_AT
ACT_ARMED_EPOCH=$ACT_ARMED_EPOCH
ACT_FLASH_MS=$ACT_FLASH_MS
ACT_VERIFY_MS=$ACT_VERIFY_MS
ACT_FLASH_MBPS=$ACT_FLASH_MBPS
ACT_LAST_ROLLBACK_AT=$ACT_LAST_ROLLBACK_AT
ACT_LAST_ROLLBACK_MS=$ACT_LAST_ROLLBACK_MS
ACT_LAST_ROLLBACK_VERIFIED=$ACT_LAST_ROLLBACK_VERIFIED
ACT_LAST_CRASH_ID=$ACT_LAST_CRASH_ID
ACT_LAST_ERROR=$_clean_err
ACT_LAST_TRIGGER=$_clean_trig
ACT_VERIFIED_AT=$ACT_VERIFIED_AT
ACT_VERIFY_FLASH=$ACT_VERIFY_FLASH
ACT_VERIFY_ROLLBACK=$ACT_VERIFY_ROLLBACK
ACT_WATCHDOG_TIMEOUT=$ACT_WATCHDOG_TIMEOUT
ACT_SETTLE_DELAY=$ACT_SETTLE_DELAY
ACT_AUTO_REBOOT=$ACT_AUTO_REBOOT
ACT_STRICT_RECOVERY=$ACT_STRICT_RECOVERY
ACT_DD_BS=$ACT_DD_BS
"
  rf_atomic_write "$RF_ACTIVE_FILE" "$_body"
}

rf_active_json() {
  printf '{"partition":"%s","base_part":"%s","block_path":"%s","part_size":%s,"slot":"%s","flash_file":"%s","flash_size":%s,"flash_sha256":"%s","stock_file":"%s","stock_size":%s,"stock_sha256":"%s","attempt_count":%s,"max_attempts":%s,"rollback_reboot_count":%s,"armed_at":"%s","armed_epoch":%s,"flash_ms":%s,"verify_ms":%s,"flash_mbps":"%s","last_rollback_at":"%s","last_rollback_ms":%s,"last_rollback_verified":%s,"last_crash_id":"%s","last_error":"%s","last_trigger":"%s","verified_at":"%s","watchdog_timeout_sec":%s,"settle_delay_sec":%s,"auto_reboot_on_rollback":%s,"strict_recovery_rollback":%s}' \
    "$(rf_json_str "$ACT_PARTITION")" "$(rf_json_str "$ACT_BASE_PART")" "$(rf_json_str "$ACT_BLOCK_PATH")" \
    "${ACT_PART_SIZE:-0}" "$(rf_json_str "$ACT_SLOT")" \
    "$(rf_json_str "$ACT_FLASH_FILE")" "${ACT_FLASH_SIZE:-0}" "$(rf_json_str "$ACT_FLASH_SHA256")" \
    "$(rf_json_str "$ACT_STOCK_FILE")" "${ACT_STOCK_SIZE:-0}" "$(rf_json_str "$ACT_STOCK_SHA256")" \
    "${ACT_ATTEMPT_COUNT:-0}" "${ACT_MAX_ATTEMPTS:-1}" "${ACT_ROLLBACK_REBOOT_COUNT:-0}" \
    "$(rf_json_str "$ACT_ARMED_AT")" "${ACT_ARMED_EPOCH:-0}" \
    "${ACT_FLASH_MS:-0}" "${ACT_VERIFY_MS:-0}" "$(rf_json_str "$ACT_FLASH_MBPS")" \
    "$(rf_json_str "$ACT_LAST_ROLLBACK_AT")" "${ACT_LAST_ROLLBACK_MS:-0}" "${ACT_LAST_ROLLBACK_VERIFIED:-0}" \
    "$(rf_json_str "$ACT_LAST_CRASH_ID")" "$(rf_json_str "$ACT_LAST_ERROR")" \
    "$(rf_json_str "$ACT_LAST_TRIGGER")" "$(rf_json_str "$ACT_VERIFIED_AT")" \
    "${ACT_WATCHDOG_TIMEOUT:-120}" "${ACT_SETTLE_DELAY:-10}" \
    "${ACT_AUTO_REBOOT:-1}" "${ACT_STRICT_RECOVERY:-0}"
}

# ---------------------------------------------------------------------------
# Audit history (bounded JSONL, last 200 lines)
# ---------------------------------------------------------------------------

rf_history_add() {
  _type="$1"
  _status="$2"
  _msg="$3"
  _part="${4:-}"
  _detail="${5:-}"
  rf_ensure_dirs
  _ts=$(rf_now_iso)
  _id="$(rf_now_epoch)_$$"
  _line=$(printf '{"id":"%s","ts":"%s","type":"%s","status":"%s","partition":"%s","message":"%s","detail":"%s"}' \
    "$(rf_json_str "$_id")" "$(rf_json_str "$_ts")" \
    "$(rf_json_str "$_type")" "$(rf_json_str "$_status")" \
    "$(rf_json_str "$_part")" "$(rf_json_str "$_msg")" \
    "$(rf_json_str "$_detail")")
  printf '%s\n' "$_line" >> "$RF_HISTORY_FILE" 2>/dev/null || return 0
  # Keep bounded to last 200 lines
  _cnt=$(wc -l < "$RF_HISTORY_FILE" 2>/dev/null | tr -d ' \t\r\n')
  if rf_valid_uint "$_cnt" && [ "$_cnt" -gt 240 ]; then
    _tmp="${RF_HISTORY_FILE}.tmp.$$"
    tail -n 200 "$RF_HISTORY_FILE" > "$_tmp" && mv -f "$_tmp" "$RF_HISTORY_FILE"
  fi
}

# ---------------------------------------------------------------------------
# Binary Android image header parser (pure POSIX: dd + od + awk)
# ---------------------------------------------------------------------------

# Read little-endian uint32 at byte offset
rf_read_u32_le() {
  _f="$1"
  _off="$2"
  od -An -j "$_off" -N 4 -tu1 "$_f" 2>/dev/null | awk '{
    if (NF == 4) printf "%.0f\n", $1 + ($2 * 256) + ($3 * 65536) + ($4 * 16777216)
    else print 0
  }'
}

rf_decode_os_version() {
  _raw="$1"
  if ! rf_valid_uint "$_raw" || [ "$_raw" -eq 0 ]; then
    echo "|"
    return 0
  fi
  awk -v v="$_raw" 'BEGIN {
    ver = int(v / 2048)
    lvl = v % 2048
    maj = int(ver / 16384)
    min = int((ver % 16384) / 128)
    pat = ver % 128
    yr = 2000 + int(lvl / 16)
    mo = lvl % 16
    if (maj == 0 && min == 0) osv = ""
    else osv = maj "." min "." pat
    if (mo >= 1 && mo <= 12) pl = sprintf("%04d-%02d", yr, mo)
    else pl = ""
    printf "%s|%s\n", osv, pl
  }'
}

# Fast cached image inspection -> sets HDR_* variables
rf_inspect_image_vars() {
  _dir_key="$1"
  _name="$2"
  _dir=$(rf_dir_for_key "$_dir_key") || return 1
  _path="$_dir/$_name"
  [ -f "$_path" ] && [ ! -L "$_path" ] || return 1

  HDR_SIZE=$(rf_file_size "$_path")
  HDR_MTIME=$(rf_file_mtime "$_path")
  HDR_CACHE_KEY="${_dir_key}:${_name}:${HDR_SIZE}:${HDR_MTIME}"

  HDR_SHA256=""
  HDR_FORMAT="unknown"
  HDR_MAGIC="none"
  HDR_VERSION=0
  HDR_PAGE_SIZE=0
  HDR_KERNEL_SIZE=0
  HDR_RAMDISK_SIZE=0
  HDR_OS_VERSION=""
  HDR_PATCH_LEVEL=""
  HDR_IS_SPARSE=0
  HDR_IS_VALID_MAGIC=0
  HDR_ROOT_HINT="unknown"

  # Check cache first
  if [ -r "$RF_CACHE_FILE" ]; then
    _hit=$(awk -F'|' -v k="$HDR_CACHE_KEY" '$1 == k { print; exit }' "$RF_CACHE_FILE" 2>/dev/null)
    if [ -n "$_hit" ]; then
      IFS='|' read -r _ck HDR_SHA256 HDR_FORMAT HDR_MAGIC HDR_VERSION HDR_PAGE_SIZE \
        HDR_KERNEL_SIZE HDR_RAMDISK_SIZE HDR_OS_VERSION HDR_PATCH_LEVEL \
        HDR_IS_SPARSE HDR_IS_VALID_MAGIC HDR_ROOT_HINT <<EOF
$_hit
EOF
      return 0
    fi
  fi

  # Cache miss — compute SHA-256 and parse header
  HDR_SHA256=$(rf_sha256 "$_path")

  if [ "$HDR_SIZE" -ge 64 ]; then
    _magic_hex=$(od -An -j 0 -N 8 -tx1 "$_path" 2>/dev/null | tr -d ' \t\r\n')
    _magic4="${_magic_hex%????????}"
    if [ "$_magic4" = "3aff26ed" ]; then
      HDR_FORMAT="sparse"
      HDR_MAGIC="SPARSE"
      HDR_IS_SPARSE=1
      HDR_IS_VALID_MAGIC=0
    elif [ "$_magic_hex" = "414e44524f494421" ]; then
      HDR_MAGIC="ANDROID!"
      HDR_IS_VALID_MAGIC=1
      HDR_VERSION=$(rf_read_u32_le "$_path" 40)
      HDR_FORMAT="boot_v${HDR_VERSION}"
      HDR_KERNEL_SIZE=$(rf_read_u32_le "$_path" 8)
      if [ "$HDR_VERSION" -ge 3 ] 2>/dev/null; then
        HDR_PAGE_SIZE=4096
        HDR_RAMDISK_SIZE=$(rf_read_u32_le "$_path" 12)
        _os_raw=$(rf_read_u32_le "$_path" 16)
      else
        HDR_RAMDISK_SIZE=$(rf_read_u32_le "$_path" 16)
        HDR_PAGE_SIZE=$(rf_read_u32_le "$_path" 36)
        _os_raw=$(rf_read_u32_le "$_path" 44)
      fi
      _decoded=$(rf_decode_os_version "$_os_raw")
      HDR_OS_VERSION="${_decoded%%|*}"
      HDR_PATCH_LEVEL="${_decoded#*|}"
    elif [ "$_magic_hex" = "564e4452424f4f54" ]; then
      HDR_MAGIC="VNDRBOOT"
      HDR_IS_VALID_MAGIC=1
      HDR_VERSION=$(rf_read_u32_le "$_path" 8)
      HDR_FORMAT="vendor_boot_v${HDR_VERSION}"
      HDR_PAGE_SIZE=$(rf_read_u32_le "$_path" 12)
      HDR_RAMDISK_SIZE=$(rf_read_u32_le "$_path" 24)
    elif [ "$_magic4" = "41564230" ]; then
      HDR_MAGIC="AVB0"
      HDR_FORMAT="vbmeta"
      HDR_IS_VALID_MAGIC=0
    else
      HDR_FORMAT="raw_unknown"
      HDR_MAGIC="${_magic4:-none}"
      HDR_IS_VALID_MAGIC=0
    fi
  else
    HDR_FORMAT="too_small"
    HDR_MAGIC="none"
    HDR_IS_VALID_MAGIC=0
  fi

  # Lightweight root patch hint (best-effort; never blocks if grep lacks -a)
  if [ "$HDR_IS_VALID_MAGIC" = "1" ] && [ "$HDR_SIZE" -le 268435456 ]; then
    if grep -qa -E 'MAGISK|magiskinit' "$_path" 2>/dev/null; then
      HDR_ROOT_HINT="magisk"
    elif grep -qa -E 'ksuinit|KernelSU|kernelsu' "$_path" 2>/dev/null; then
      HDR_ROOT_HINT="kernelsu"
    elif grep -qa -E 'apatch|kpatch' "$_path" 2>/dev/null; then
      HDR_ROOT_HINT="apatch"
    else
      HDR_ROOT_HINT="unpatched_or_compressed"
    fi
  fi

  # Persist cache entry (prune if > 300 entries)
  rf_ensure_dirs
  _entry="${HDR_CACHE_KEY}|${HDR_SHA256}|${HDR_FORMAT}|${HDR_MAGIC}|${HDR_VERSION}|${HDR_PAGE_SIZE}|${HDR_KERNEL_SIZE}|${HDR_RAMDISK_SIZE}|${HDR_OS_VERSION}|${HDR_PATCH_LEVEL}|${HDR_IS_SPARSE}|${HDR_IS_VALID_MAGIC}|${HDR_ROOT_HINT}"
  {
    if [ -r "$RF_CACHE_FILE" ]; then
      awk -F'|' -v k="$HDR_CACHE_KEY" '$1 != k { print }' "$RF_CACHE_FILE" 2>/dev/null | tail -n 250
    fi
    printf '%s\n' "$_entry"
  } > "${RF_CACHE_FILE}.tmp.$$" 2>/dev/null && mv -f "${RF_CACHE_FILE}.tmp.$$" "$RF_CACHE_FILE" 2>/dev/null || rm -f "${RF_CACHE_FILE}.tmp.$$"
  return 0
}

rf_inspect_image_json() {
  _ij_dir="$1"
  _ij_name="$2"
  rf_inspect_image_vars "$_ij_dir" "$_ij_name" || return 1
  _ij_armed=0
  rf_active_load
  if [ "$_ij_dir" = "flash" ] && [ "$ACT_FLASH_FILE" = "$_ij_name" ]; then _ij_armed=1; fi
  if [ "$_ij_dir" = "stock" ] && [ "$ACT_STOCK_FILE" = "$_ij_name" ]; then _ij_armed=1; fi
  _ij_mode=$(rf_mode_get)
  case "$_ij_mode" in
    ARMED_BOOT|ARMED_RECOVERY|ROLLING_BACK) ;;
    *) _ij_armed=0 ;;
  esac

  printf '{"dir":"%s","name":"%s","size":%s,"mtime":%s,"sha256":"%s","format":"%s","magic":"%s","header_version":%s,"page_size":%s,"kernel_size":%s,"ramdisk_size":%s,"os_version":"%s","patch_level":"%s","is_sparse":%s,"valid_magic":%s,"root_hint":"%s","is_armed":%s}' \
    "$(rf_json_str "$_ij_dir")" "$(rf_json_str "$_ij_name")" \
    "${HDR_SIZE:-0}" "${HDR_MTIME:-0}" "$(rf_json_str "$HDR_SHA256")" \
    "$(rf_json_str "$HDR_FORMAT")" "$(rf_json_str "$HDR_MAGIC")" \
    "${HDR_VERSION:-0}" "${HDR_PAGE_SIZE:-0}" \
    "${HDR_KERNEL_SIZE:-0}" "${HDR_RAMDISK_SIZE:-0}" \
    "$(rf_json_str "$HDR_OS_VERSION")" "$(rf_json_str "$HDR_PATCH_LEVEL")" \
    "${HDR_IS_SPARSE:-0}" "${HDR_IS_VALID_MAGIC:-0}" \
    "$(rf_json_str "$HDR_ROOT_HINT")" "$_ij_armed"
}

# ---------------------------------------------------------------------------
# Partition discovery (recovery, boot, init_boot, vendor_boot + A/B slots)
# ---------------------------------------------------------------------------

rf_resolve_partition_node() {
  _name="$1"
  rf_valid_partition "$_name" || return 1
  for _cand in \
    "$RF_BLOCK_ROOT/by-name/$_name" \
    "$RF_BLOCK_ROOT/bootdevice/by-name/$_name" \
    "$RF_BLOCK_ROOT/platform"/*/*/by-name/"$_name" \
    "$RF_BLOCK_ROOT/platform"/*/by-name/"$_name"
  do
    if [ -e "$_cand" ]; then
      if [ -b "$_cand" ] || { [ "$RF_TEST_MODE" = "1" ] && [ -f "$_cand" ]; }; then
        echo "$_cand"
        return 0
      fi
    fi
  done
  return 1
}

rf_list_partitions_json() {
  _slot_suffix=$(rf_getprop ro.boot.slot_suffix)
  _first=1
  printf '['
  for _base in recovery boot init_boot vendor_boot; do
    for _sfx in "" "_a" "_b"; do
      _pname="${_base}${_sfx}"
      _node=$(rf_resolve_partition_node "$_pname" 2>/dev/null) || continue
      _real=$(rf_realpath "$_node")
      _size=$(rf_block_size "$_real")
      _is_active=false
      if [ -n "$_slot_suffix" ] && [ "$_sfx" = "$_slot_suffix" ]; then
        _is_active=true
      elif [ -z "$_slot_suffix" ] && [ -z "$_sfx" ]; then
        _is_active=true
      fi
      _is_crit=false
      rf_is_critical_boot_part "$_pname" && _is_crit=true
      _writable=false
      [ -w "$_real" ] && _writable=true
      if [ "$_first" -eq 0 ]; then printf ','; fi
      _first=0
      printf '{"name":"%s","base":"%s","slot":"%s","by_name":"%s","real_path":"%s","size":%s,"is_active":%s,"is_critical":%s,"writable":%s}' \
        "$(rf_json_str "$_pname")" "$(rf_json_str "$_base")" "$(rf_json_str "$_sfx")" \
        "$(rf_json_str "$_node")" "$(rf_json_str "$_real")" "${_size:-0}" \
        "$_is_active" "$_is_crit" "$_writable"
    done
  done
  printf ']'
}

# ---------------------------------------------------------------------------
# Fast dd engine with timing + optional SHA-256 readback verification
# ---------------------------------------------------------------------------

# Writes $src -> $dst using optimal block size.
# Sets DD_ELAPSED_MS, DD_VERIFY_MS, DD_MBPS, DD_VERIFIED, DD_READBACK_SHA, DD_ERR
rf_dd_flash() {
  _src="$1"
  _dst="$2"
  _bs="${3:-4194304}"
  _verify="${4:-1}"
  _expected_sha="${5:-}"
  _retries="${6:-0}"

  DD_ELAPSED_MS=0
  DD_VERIFY_MS=0
  DD_MBPS="0"
  DD_VERIFIED=0
  DD_READBACK_SHA=""
  DD_ERR=""

  if [ ! -f "$_src" ] || [ ! -r "$_src" ]; then
    DD_ERR="Source image not readable: $_src"
    return 1
  fi
  _src_size=$(rf_file_size "$_src")
  if [ "$_src_size" -le 0 ] 2>/dev/null; then
    DD_ERR="Source image is empty"
    return 1
  fi

  if [ "$RF_TEST_MODE" != "1" ] && [ ! -b "$_dst" ]; then
    DD_ERR="Target is not a block device: $_dst"
    return 1
  fi
  if [ "$RF_TEST_MODE" = "1" ] && [ ! -b "$_dst" ] && [ ! -f "$_dst" ]; then
    DD_ERR="Target does not exist: $_dst"
    return 1
  fi

  _extra_conv=""
  if [ -f "$_dst" ]; then
    _extra_conv="conv=notrunc"
  fi

  _attempt=0
  while :; do
    _attempt=$((_attempt + 1))
    _t0=$(rf_uptime_ms)
    if [ -n "$_extra_conv" ]; then
      dd if="$_src" of="$_dst" bs="$_bs" "$_extra_conv" >/dev/null 2>&1
    else
      dd if="$_src" of="$_dst" bs="$_bs" >/dev/null 2>&1
    fi
    _rc=$?
    rf_sync
    if [ "$RF_TEST_MODE" != "1" ] && { command -v "$RF_BIN_BLOCKDEV" >/dev/null 2>&1 || [ -x "$RF_BIN_BLOCKDEV" ]; }; then
      "$RF_BIN_BLOCKDEV" --flushbufs "$_dst" >/dev/null 2>&1 || true
    fi
    _t1=$(rf_uptime_ms)
    DD_ELAPSED_MS=$((_t1 - _t0))
    [ "$DD_ELAPSED_MS" -lt 1 ] && DD_ELAPSED_MS=1

    if [ "$_rc" -ne 0 ]; then
      DD_ERR="dd failed with exit code $_rc"
      if [ "$_attempt" -le "$_retries" ]; then
        continue
      fi
      return 1
    fi

    DD_MBPS=$(awk -v b="$_src_size" -v ms="$DD_ELAPSED_MS" 'BEGIN {
      if (ms <= 0) ms = 1
      printf "%.1f", (b / 1048576.0) / (ms / 1000.0)
    }')

    if [ "$_verify" = "1" ]; then
      _tv0=$(rf_uptime_ms)
      DD_READBACK_SHA=$(rf_sha256_prefix "$_dst" "$_src_size")
      _tv1=$(rf_uptime_ms)
      DD_VERIFY_MS=$((_tv1 - _tv0))
      [ "$DD_VERIFY_MS" -lt 0 ] && DD_VERIFY_MS=0

      _want="$_expected_sha"
      [ -z "$_want" ] && _want=$(rf_sha256 "$_src")
      if [ -n "$_want" ] && [ "$DD_READBACK_SHA" = "$_want" ]; then
        DD_VERIFIED=1
        return 0
      fi
      DD_VERIFIED=0
      DD_ERR="Readback SHA-256 mismatch (expected $_want, got ${DD_READBACK_SHA:-empty})"
      if [ "$_attempt" -le "$_retries" ]; then
        continue
      fi
      return 1
    else
      DD_VERIFIED=0
      return 0
    fi
  done
}

# ---------------------------------------------------------------------------
# Pstore / ramoops / recovery log baseline & crash signal detection
# ---------------------------------------------------------------------------

rf_build_dir_sig() {
  _dir="$1"
  [ -d "$_dir" ] || return 0
  for _f in "$_dir"/*; do
    [ -f "$_f" ] || continue
    _bn=$(basename "$_f")
    _sz=$(rf_file_size "$_f")
    _sh=$(rf_sha256 "$_f")
    printf '%s|%s|%s\n' "$_bn" "$_sz" "$_sh"
  done | sort
}

rf_snapshot_baselines() {
  rf_ensure_dirs
  _pbase=""
  if [ -d "$RF_PSTORE_DIR" ]; then
    _pbase=$(rf_build_dir_sig "$RF_PSTORE_DIR")
  fi
  if [ -r "$RF_LAST_KMSG" ]; then
    _ksz=$(rf_file_size "$RF_LAST_KMSG")
    _ksh=$(rf_sha256 "$RF_LAST_KMSG")
    _pbase="${_pbase}
__last_kmsg__|${_ksz}|${_ksh}"
  fi
  rf_atomic_write "$RF_PSTORE_BASE_FILE" "${_pbase}
"

  _rbase=""
  for _rdir in "$RF_RECOVERY_CACHE" "$RF_RECOVERY_CACHE_ALT"; do
    [ -d "$_rdir" ] || continue
    for _rf in "$_rdir"/last_log* "$_rdir"/last_kmsg*; do
      [ -f "$_rf" ] || continue
      _sz=$(rf_file_size "$_rf")
      _sh=$(rf_sha256 "$_rf")
      _rbase="${_rbase}
${_rf}|${_sz}|${_sh}"
    done
  done
  rf_atomic_write "$RF_RECLOG_BASE_FILE" "${_rbase}
"
}

rf_is_crash_bootreason() {
  _reason="$1"
  [ -n "$_reason" ] || return 1
  printf '%s' "$_reason" | grep -iqE 'kernel_panic|panic|watchdog|wdog|hang|hard_reset|dm.?verity|verity|bootloader.*fail|reboot,panic|reboot,watchdog|recovery.*fail|cold,watchdog|fatal|oops|crash|hw_reset|pmic_wd|thermal_reset'
}

rf_text_has_panic() {
  _f="$1"
  [ -r "$_f" ] || return 1
  grep -iqE 'Kernel panic|Unable to handle kernel|Call trace:|Internal error:|BUG:|Oops -|Kernel BUG|watchdog|Watchdog bite|dm-verity|Fatal exception|rebooting in [0-9]+ sec|Segmentation fault|SIGSEGV|SIGABRT' "$_f" 2>/dev/null
}

# Sets SIG_CRASH (0/1), SIG_LIST (comma-separated), SIG_SUMMARY, SIG_REASON, SIG_CLEAN_RECOVERY (0/1)
rf_detect_crash_signals() {
  _mode="$1"
  SIG_CRASH=0
  SIG_LIST=""
  SIG_SUMMARY=""
  SIG_CLEAN_RECOVERY=0

  _br1=$(rf_getprop ro.boot.bootreason)
  _br2=$(rf_getprop sys.boot.reason)
  SIG_REASON="${_br2:-$_br1}"

  # Signal 1: Hard bootreason
  if rf_is_crash_bootreason "$_br1" || rf_is_crash_bootreason "$_br2"; then
    SIG_CRASH=1
    SIG_LIST="bootreason:${SIG_REASON}"
    SIG_SUMMARY="Crash bootreason detected (${SIG_REASON})"
  fi

  # Signal 2: Fresh pstore / ramoops / last_kmsg delta
  _base=""
  [ -r "$RF_PSTORE_BASE_FILE" ] && _base=$(cat "$RF_PSTORE_BASE_FILE" 2>/dev/null)
  _pstore_changed=0
  _pstore_panic=0
  if [ -d "$RF_PSTORE_DIR" ]; then
    for _f in "$RF_PSTORE_DIR"/*; do
      [ -f "$_f" ] || continue
      _bn=$(basename "$_f")
      _sz=$(rf_file_size "$_f")
      _sh=$(rf_sha256 "$_f")
      _line="${_bn}|${_sz}|${_sh}"
      if ! printf '%s\n' "$_base" | grep -Fqx "$_line"; then
        _pstore_changed=1
        case "$_bn" in
          dmesg-ramoops*|dmesg-*|panic*) _pstore_panic=1 ;;
        esac
        if rf_text_has_panic "$_f"; then
          _pstore_panic=1
        fi
      fi
    done
  fi
  if [ -r "$RF_LAST_KMSG" ]; then
    _ksz=$(rf_file_size "$RF_LAST_KMSG")
    _ksh=$(rf_sha256 "$RF_LAST_KMSG")
    _kline="__last_kmsg__|${_ksz}|${_ksh}"
    if ! printf '%s\n' "$_base" | grep -Fqx "$_kline"; then
      if rf_text_has_panic "$RF_LAST_KMSG"; then
        _pstore_changed=1
        _pstore_panic=1
      fi
    fi
  fi
  if [ "$_pstore_panic" = "1" ]; then
    SIG_CRASH=1
    SIG_LIST="${SIG_LIST:+${SIG_LIST},}pstore_panic"
    SIG_SUMMARY="${SIG_SUMMARY:-Fresh pstore/ramoops kernel crash log detected}"
  elif [ "$_pstore_changed" = "1" ] && [ "$_mode" = "ARMED_RECOVERY" ]; then
    SIG_LIST="${SIG_LIST:+${SIG_LIST},}pstore_delta"
  fi

  # Signal 3: Recovery log delta
  _rbase=""
  [ -r "$RF_RECLOG_BASE_FILE" ] && _rbase=$(cat "$RF_RECLOG_BASE_FILE" 2>/dev/null)
  for _rdir in "$RF_RECOVERY_CACHE" "$RF_RECOVERY_CACHE_ALT"; do
    [ -d "$_rdir" ] || continue
    for _rf in "$_rdir"/last_log* "$_rdir"/last_kmsg*; do
      [ -f "$_rf" ] || continue
      _sz=$(rf_file_size "$_rf")
      _sh=$(rf_sha256 "$_rf")
      _rline="${_rf}|${_sz}|${_sh}"
      if ! printf '%s\n' "$_rbase" | grep -Fqx "$_rline"; then
        if rf_text_has_panic "$_rf"; then
          SIG_CRASH=1
          SIG_LIST="${SIG_LIST:+${SIG_LIST},}recovery_log_crash"
          SIG_SUMMARY="${SIG_SUMMARY:-Crash marker detected in recovery log $(basename "$_rf")}"
        elif grep -iqE 'Welcome to TWRP|OrangeFox|SkyHawk|SHRP|PitchBlack|Starting recovery' "$_rf" 2>/dev/null; then
          SIG_CLEAN_RECOVERY=1
          SIG_LIST="${SIG_LIST:+${SIG_LIST},}recovery_clean_banner"
        fi
      fi
    done
  done
}

# ---------------------------------------------------------------------------
# Crash Report Collector & Index Manager
# ---------------------------------------------------------------------------

rf_reports_prune() {
  _max="${1:-15}"
  rf_valid_uint "$_max" || _max=15
  [ -r "$RF_REPORTS_INDEX" ] || return 0
  _cnt=$(wc -l < "$RF_REPORTS_INDEX" 2>/dev/null | tr -d ' \t\r\n')
  if ! rf_valid_uint "$_cnt" || [ "$_cnt" -le "$_max" ]; then
    return 0
  fi
  _drop=$((_cnt - _max))
  head -n "$_drop" "$RF_REPORTS_INDEX" | while IFS= read -r _line; do
    _rid=$(printf '%s' "$_line" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
    if rf_valid_report_id "$_rid"; then
      rm -rf "$RF_REPORTS_DIR/$_rid" 2>/dev/null || true
    fi
  done
  _tmp="${RF_REPORTS_INDEX}.tmp.$$"
  tail -n "$_max" "$RF_REPORTS_INDEX" > "$_tmp" && mv -f "$_tmp" "$RF_REPORTS_INDEX"
}

rf_collect_crash_report() {
  _trigger="$1"
  _signals="$2"
  _summary_msg="$3"
  _rollback_ok="$4"
  _rollback_ms="$5"
  _rollback_verify_ms="$6"
  _rollback_verified="$7"
  _rollback_mbps="$8"
  _rollback_err="$9"
  _timeline="${10}"

  rf_ensure_dirs
  rf_config_load
  _rand=$(awk 'BEGIN { srand(); printf "%04x", int(rand() * 65535) }')
  _cid="crash_$(rf_now_stamp)_${_rand}"
  _cdir="$RF_REPORTS_DIR/$_cid"
  mkdir -p "$_cdir/pstore" "$_cdir/recovery_logs" 2>/dev/null || return 1

  _now_iso=$(rf_now_iso)
  _bootreason=$(rf_getprop sys.boot.reason)
  [ -z "$_bootreason" ] && _bootreason=$(rf_getprop ro.boot.bootreason)
  _bootreason_raw=$(rf_getprop ro.boot.bootreason)
  _device_model=$(rf_getprop ro.product.model)
  _device_code=$(rf_getprop ro.product.device)
  _android_ver=$(rf_getprop ro.build.version.release)
  _slot=$(rf_getprop ro.boot.slot_suffix)
  _kernel=$(uname -r 2>/dev/null || echo "unknown")

  # Copy pstore files (bounded per file to 512KB)
  _pstore_count=0
  if [ -d "$RF_PSTORE_DIR" ]; then
    for _pf in "$RF_PSTORE_DIR"/*; do
      [ -f "$_pf" ] && [ -r "$_pf" ] || continue
      _bn=$(basename "$_pf")
      tail -c 524288 "$_pf" > "$_cdir/pstore/$_bn" 2>/dev/null && _pstore_count=$((_pstore_count + 1))
    done
  fi

  # Copy last_kmsg
  _has_last_kmsg=false
  if [ -r "$RF_LAST_KMSG" ]; then
    tail -c 524288 "$RF_LAST_KMSG" > "$_cdir/last_kmsg.txt" 2>/dev/null && _has_last_kmsg=true
  fi

  # Snapshot dmesg (bounded 512KB)
  _has_dmesg=false
  if command -v "$RF_BIN_DMESG" >/dev/null 2>&1 || [ -x "$RF_BIN_DMESG" ]; then
    "$RF_BIN_DMESG" 2>/dev/null | tail -c 524288 > "$_cdir/dmesg.txt" && [ -s "$_cdir/dmesg.txt" ] && _has_dmesg=true
  fi

  # Snapshot logcat (if enabled & available, bounded 1MB)
  _has_logcat=false
  if [ "$CFG_CAPTURE_LOGCAT" = "1" ] && { command -v "$RF_BIN_LOGCAT" >/dev/null 2>&1 || [ -x "$RF_BIN_LOGCAT" ]; }; then
    "$RF_BIN_LOGCAT" -d -b main,system,crash 2>/dev/null | tail -c 1048576 > "$_cdir/logcat_boot.txt" && [ -s "$_cdir/logcat_boot.txt" ] && _has_logcat=true
  fi

  # Copy recovery logs
  _rec_log_count=0
  for _rdir in "$RF_RECOVERY_CACHE" "$RF_RECOVERY_CACHE_ALT"; do
    [ -d "$_rdir" ] || continue
    for _rf in "$_rdir"/last_log* "$_rdir"/last_kmsg*; do
      [ -f "$_rf" ] && [ -r "$_rf" ] || continue
      _bn="$(basename "$_rdir")_$(basename "$_rf")"
      tail -c 524288 "$_rf" > "$_cdir/recovery_logs/$_bn" 2>/dev/null && _rec_log_count=$((_rec_log_count + 1))
    done
  done

  # Key system properties
  {
    printf 'timestamp=%s\n' "$_now_iso"
    printf 'kernel=%s\n' "$_kernel"
    for _p in ro.product.model ro.product.device ro.product.manufacturer ro.build.version.release ro.build.version.security_patch ro.build.fingerprint ro.boot.slot_suffix ro.build.ab_update ro.boot.bootreason sys.boot.reason sys.boot.reason.history sys.boot_completed init.svc.zygote init.svc.surfaceflinger ro.boot.flash.locked ro.boot.verifiedbootstate ro.boot.dynamic_partitions; do
      printf '%s=%s\n' "$_p" "$(rf_getprop "$_p")"
    done
  } > "$_cdir/props.txt"

  # State snapshot & timeline
  [ -r "$RF_ACTIVE_FILE" ] && cp "$RF_ACTIVE_FILE" "$_cdir/state_snapshot.env" 2>/dev/null || true
  printf '%s\n' "$_timeline" > "$_cdir/timeline.log"

  _rb_ok_bool=false
  [ "$_rollback_ok" = "1" ] && _rb_ok_bool=true
  _rb_ver_bool=false
  [ "$_rollback_verified" = "1" ] && _rb_ver_bool=true

  _summary_json=$(printf '{"id":"%s","ts":"%s","trigger":"%s","signals":"%s","summary":"%s","partition":"%s","base_part":"%s","block_path":"%s","slot":"%s","flash_file":"%s","flash_sha256":"%s","stock_file":"%s","stock_sha256":"%s","attempt_count":%s,"max_attempts":%s,"bootreason":"%s","bootreason_raw":"%s","rollback_ok":%s,"rollback_ms":%s,"rollback_verify_ms":%s,"rollback_verified":%s,"rollback_mbps":"%s","rollback_error":"%s","pstore_files":%s,"has_last_kmsg":%s,"has_dmesg":%s,"has_logcat":%s,"recovery_log_files":%s,"device_model":"%s","device_code":"%s","android_version":"%s","kernel":"%s","read":false}' \
    "$(rf_json_str "$_cid")" "$(rf_json_str "$_now_iso")" \
    "$(rf_json_str "$_trigger")" "$(rf_json_str "$_signals")" "$(rf_json_str "$_summary_msg")" \
    "$(rf_json_str "$ACT_PARTITION")" "$(rf_json_str "$ACT_BASE_PART")" "$(rf_json_str "$ACT_BLOCK_PATH")" \
    "$(rf_json_str "${ACT_SLOT:-$_slot}")" \
    "$(rf_json_str "$ACT_FLASH_FILE")" "$(rf_json_str "$ACT_FLASH_SHA256")" \
    "$(rf_json_str "$ACT_STOCK_FILE")" "$(rf_json_str "$ACT_STOCK_SHA256")" \
    "${ACT_ATTEMPT_COUNT:-0}" "${ACT_MAX_ATTEMPTS:-1}" \
    "$(rf_json_str "$_bootreason")" "$(rf_json_str "$_bootreason_raw")" \
    "$_rb_ok_bool" "${_rollback_ms:-0}" "${_rollback_verify_ms:-0}" "$_rb_ver_bool" \
    "$(rf_json_str "$_rollback_mbps")" "$(rf_json_str "$_rollback_err")" \
    "$_pstore_count" "$_has_last_kmsg" "$_has_dmesg" "$_has_logcat" "$_rec_log_count" \
    "$(rf_json_str "$_device_model")" "$(rf_json_str "$_device_code")" \
    "$(rf_json_str "$_android_ver")" "$(rf_json_str "$_kernel")")

  rf_atomic_write "$_cdir/summary.json" "$_summary_json
"
  printf '%s\n' "$_summary_json" >> "$RF_REPORTS_INDEX" 2>/dev/null || true
  rf_reports_prune "$CFG_MAX_REPORTS"
  rf_sync

  LAST_CREATED_CRASH_ID="$_cid"
  return 0
}
