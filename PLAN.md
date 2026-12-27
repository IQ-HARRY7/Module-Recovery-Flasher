# Recovery Flasher — Architecture & Engineering Plan

A fast, safety-first **Magisk / KernelSU / APatch** module for flashing `recovery`, `boot`, `init_boot`, and `vendor_boot` images via raw `dd`, maintaining verified `stock/` backups, detecting boot/recovery crashes as early as Android userspace allows, saving rich forensic crash reports, and automatically rolling back to `stock/` when a crash occurs.

---

## 1. Realistic Boot-Lifecycle Boundaries (No Magic Claims)

A Magisk module **cannot** execute inside the device bootloader or inside a dead kernel. The earliest moment a Magisk/KSU/APatch module can run is:

| Stage | Hook | Blocking? | What It Can Catch |
|---|---|---|---|
| **Pre-Boot (Flash time)** | `bin/rfctl flash` (WebUI / CLI) | Yes | Corrupt/truncated images, sparse images, oversized images, missing/corrupt `stock/` backup, root-loss warning, pstore baseline snapshot |
| **Very Early Userspace** | `post-fs-data.sh` | **Yes** (runs before Zygote / SystemUI / services) | Hard `bootreason` panics, fresh `/sys/fs/pstore` ramoops crashes, uncompleted boot attempt from previous boot, recovery crash logs on return to Android |
| **Late Start / Booting** | `service.sh` | No (background watchdog) | Soft bootloops / frozen boot animation (`sys.boot_completed != 1` past timeout), rapid `zygote` / `surfaceflinger` crash-loops |
| **Boot Completed** | `service.sh` + `boot-completed.sh` | No | Marks state `VERIFIED` after a configurable settle window (disarms auto-rollback) |

> **Hard-brick reality:** If a flashed `boot` / `init_boot` / `vendor_boot` image prevents the Linux kernel from booting to `/data` decryption and `post-fs-data.sh` (and the bootloader's own A/B slot fallback does not switch slots), no Magisk module can run. Therefore the module prioritizes:
> 1. Strict **pre-flight safety validation** before `dd` ever touches a block device.
> 2. **Verified `stock/` backup enforcement** before every flash.
> 3. **A/B slot awareness** (displaying active vs inactive slot clearly).
> 4. **Pre-filled `fastboot` emergency recovery commands** in the WebUI.

---

## 2. Directory Layout

```text
/data/adb/modules/recovery_flasher/
├── module.prop                 # Module metadata (id=recovery_flasher)
├── customize.sh                # Installer (preserves stock/, flash/, config/, reports/ on upgrade)
├── post-fs-data.sh             # Ultra-fast early-boot guard & emergency rollback hook
├── service.sh                  # Live boot watchdog & boot-completion verifier
├── boot-completed.sh           # KernelSU/APatch native boot_completed hook (idempotent)
├── action.sh                   # Magisk v28+/KSU action button status/recovery CLI
├── uninstall.sh                # Safe cleanup hook
├── META-INF/com/google/android/
│   ├── update-binary           # Standard Magisk flashable zip installer
│   └── updater-script
├── lib/
│   └── common.sh               # Shared POSIX shell library (fast dd, parser, crash collector, JSON)
├── bin/
│   └── rfctl                   # Single-source-of-truth CLI & JSON API called by hooks + WebUI
├── stock/                      # Stock backup .img files (preserved across upgrades)
├── flash/                      # Target .img files to flash (preserved across upgrades)
├── config/
│   └── config.env              # Validated user settings
├── state/                      # Runtime state (atomic writes)
│   ├── mode                    # Single-token fast path: IDLE | ARMED_BOOT | ARMED_RECOVERY | ROLLED_BACK | VERIFIED
│   ├── active.env              # Pre-resolved partition path, hashes, sizes, timestamps, counters
│   ├── pstore_baseline.txt     # Pre-flash pstore & last_kmsg signature snapshot
│   ├── recovery_baseline.txt   # Pre-flash /cache/recovery log signature snapshot
│   ├── image_cache.db          # Cached SHA-256 & header metadata keyed by dir:name:size:mtime
│   └── history.jsonl           # Bounded audit log (last 200 entries)
├── reports/
│   ├── index.jsonl             # Compact JSONL report index (auto-rotated to MAX_REPORTS)
│   └── crash_<ts>_<id>/        # Forensic bundle per crash event
│       ├── summary.json
│       ├── timeline.log
│       ├── props.txt
│       ├── state_snapshot.env
│       ├── pstore/
│       ├── last_kmsg.txt
│       ├── dmesg.txt
│       ├── logcat_boot.txt
│       └── recovery_logs/
└── webroot/                    # Offline WebUI (KernelSU / APatch / MMRL / KsuWebUIStandalone)
    ├── index.html
    ├── css/app.css
    └── js/
        ├── bridge.js           # ksu.exec Promise bridge + standalone preview fallback
        ├── mock.js             # Strictly scoped preview-only sample telemetry (never used under root)
        └── app.js              # Full SPA console (Dashboard, Flash, Files, Crashes, Settings, Logs)
```

---

## 3. How Crash Detection Works (5 Layered Signals)

We combine multiple complementary signals so crashes are caught reliably across chipsets (Qualcomm, MediaTek, Tensor, Exynos):

1. **Hard Bootreason (`ro.boot.bootreason`, `sys.boot.reason`, `sys.boot.reason.history`)**
   - Matches panic/watchdog/fatal keywords (`kernel_panic`, `panic`, `watchdog`, `wdog`, `hang`, `hard_reset`, `dm.?verity`, `fatal`, `oops`, `crash`, `hw_reset`, `pmic_wd`, `thermal`).
   - Ignores benign reboots (`reboot`, `userrequested`, `cold`, `warm`, `shutdown`, `reboot,shell`, `reboot,recovery`) unless paired with another crash signal.
2. **Fresh Pstore / Ramoops Delta (`/sys/fs/pstore/*`, `/proc/last_kmsg`)**
   - Pre-flash baseline stores `filename|size|sha256` for every existing pstore file and `/proc/last_kmsg`.
   - After reboot, any **new or modified** file — especially `dmesg-ramoops-*` or files containing `Kernel panic`, `Unable to handle kernel`, `Call trace:`, `BUG:`, `Oops`, `Watchdog`, `Internal error` — confirms a kernel crash even if `bootreason` is generic.
3. **Dead-Man's Switch Attempt Counter (for `boot`, `init_boot`, `vendor_boot`)**
   - Flash sets `mode=ARMED_BOOT`, `attempt_count=0`, `rollback_reboot_count=0`.
   - On the very next boot, `post-fs-data.sh` atomically increments `attempt_count` and `sync`s **before** boot continues.
   - If that boot never reaches `sys.boot_completed=1` + settle window, the subsequent boot enters `post-fs-data.sh`, sees `attempt_count >= MAX_BOOT_ATTEMPTS` (default `1`), and rolls back **even on devices with no pstore/ramoops support**.
4. **Live Early-Userspace Watchdog (`service.sh`)**
   - While `mode=ARMED_BOOT`, polls `sys.boot_completed`, `init.svc.zygote`, and `init.svc.surfaceflinger` every 2 seconds.
   - Triggers immediate rollback if:
     - Boot does not complete within `WATCHDOG_TIMEOUT_SEC` (default `120s`), **OR**
     - `zygote` transitions through `>= 4` restarts (crash-loop) before `sys.boot_completed=1`.
5. **Recovery Failure Detection (`ARMED_RECOVERY`)**
   - On return to Android while `mode=ARMED_RECOVERY`, checks:
     - Signal #1 (crash `bootreason`)
     - Signal #2 (fresh `pstore` / `last_kmsg` panic delta)
     - Signal #5a (`/cache/recovery/last_log*` / `last_kmsg*` delta containing crash markers vs known clean recovery banners like `Welcome to TWRP`, `OrangeFox`, `SHRP`, `PitchBlack`, `Starting recovery`)
     - Optional `STRICT_RECOVERY_ROLLBACK=1`: roll back if no clean recovery banner or manual confirmation is present.
   - Standalone `recovery` rollback **does not force an extra reboot** — stock recovery is silently restored right in `post-fs-data.sh`, the crash report is saved, and Android finishes booting so the user sees the alert immediately.

---

## 4. Crash Report Collection & Persistence Strategy

### Priority Ordering During Emergency Rollback
To minimize crash-window exposure while preserving forensic evidence:

1. **Snapshot volatile indicators** in memory (`bootreason`, `pstore` delta check, `attempt_count`, trigger list).
2. **Flash `stock/` -> target block device FIRST** via `dd bs=4M` + `sync` (+ optional readback SHA-256 verify with 1x automatic retry on mismatch).
3. **Collect & persist crash bundle** into `reports/crash_<YYYYMMDD_HHMMSS>_<id>/`:
   - `pstore/` — raw copies of all `/sys/fs/pstore/*` files
   - `last_kmsg.txt` — bounded copy of `/proc/last_kmsg`
   - `dmesg.txt` — last 512 KB of `dmesg`
   - `logcat_boot.txt` — last 1 MB of `logcat -d -b main,system,crash` (if enabled & available)
   - `recovery_logs/` — copies of `/cache/recovery/last_log*`, `last_kmsg*`
   - `props.txt` — key boot/slot/reason/build properties
   - `state_snapshot.env` & `timeline.log` — exact rollback timeline with millisecond/second timestamps
   - `summary.json` — structured report metadata (trigger signals, hashes, rollback duration, verification status)
4. **Append compact record to `reports/index.jsonl`** and auto-prune oldest bundles beyond `MAX_REPORTS` (default `15`).
5. **Update state to `ROLLED_BACK`** (with `last_crash_id` and `rollback_reboot_count` guard so it can never reboot-loop).
6. **If `boot`/`init_boot`/`vendor_boot` and `AUTO_REBOOT_ON_ROLLBACK=1` and `rollback_reboot_count == 0`:** increment `rollback_reboot_count`, `sync`, and issue `reboot`.

---

## 5. Speed Strategy ("This Must Be Fast")

1. **Idle boot overhead < 5 ms:**
   - `post-fs-data.sh` reads the single-line `state/mode` file using a shell builtin (`read -r`). On `IDLE` / `VERIFIED` / `ROLLED_BACK`, it exits immediately with zero forks (`find`, `sha256sum`, `getprop`, `logcat` are never called).
2. **Pre-compute everything at flash time (off the emergency path):**
   - Exact resolved block device path (`/dev/block/by-name/...` realpath)
   - `stock_size`, `stock_sha256`, `flash_size`, `flash_sha256`, `part_size`
   - Baseline `pstore` & recovery log signatures
   - Cached image header metadata keyed by `dir:name:size:mtime` so WebUI stays instant even with large `.img` files.
3. **Fast raw `dd` settings:**
   - Default `bs=4194304` (`4 MiB`), configurable `1M` / `4M` / `8M` (aligned for UFS/eMMC flash erase blocks).
   - Uses `conv=fsync` only when probed as supported; otherwise runs `dd` + explicit `sync` + `blockdev --flushbufs` if present.
   - Typical UFS 3.1/4.0 flash times: ~20 ms for 8 MB `init_boot`, ~150–300 ms for 64–96 MB `boot`/`recovery`.
4. **Atomic lock + zero wasted I/O on rollback:**
   - Atomic `mkdir state/.lock` prevents races between `post-fs-data.sh`, `service.sh`, and WebUI.
   - Rollback writes `stock/` immediately without re-hashing the broken partition first.
   - Verification checks exact prefix byte count (`head -c "$size" "$dev" | sha256sum`), retrying once on mismatch.

---

## 6. Safety Gates & Preflight Checks

| Check | Severity | Rule |
|---|---|---|
| Target block device exists & is a block node | **FAIL** | Blocks non-block targets (except explicit `RF_TEST_MODE=1` test harness) |
| Flash & stock files exist, non-empty, safe basenames | **FAIL** | Rejects `../`, shell chars, missing files, symlinks |
| Android sparse image magic (`0xed26ff3a`) | **FAIL** | Refuses raw `dd` of sparse images (would brick partition) |
| Image size > partition size | **FAIL** | Refuses oversized images |
| Unrecognized boot/vendor_boot header magic | **WARN** | Requires explicit `--force` acknowledgement |
| Flashing `boot`/`init_boot` with no Magisk/KSU ramdisk hint | **WARN** | Alerts user that root may be lost |
| Stock image == Flash image (identical SHA-256) | **WARN** | Flags no-op flash |
| Pstore unreadable / unavailable | **WARN** | Notes reliance on attempt counter & watchdog |

---

## 7. WebUI Architecture (`webroot/`)

- **100% offline, zero external dependencies** (works inside KernelSU WebUI, APatch WebUI, MMRL, and KsuWebUIStandalone for Magisk without internet access).
- **Single backend contract:** all root operations go through `bin/rfctl` via `ksu.exec` (`js/bridge.js`).
- **Dual-mode preview:** if opened in a regular browser with no `window.ksu` bridge, displays a clear *Preview Mode* banner with representative sample telemetry (`js/mock.js`) so the UI can be inspected cleanly without executing anything.
- **6 views:**
  1. **Overview** — Guard status hero, KPI strip, 5-stage protection pipeline, recent audit events, hard-brick notice.
  2. **Flash & Backup** — Partition + A/B slot selector, `flash/` & `stock/` image pickers, `/sdcard` browser/import, live partition dump, itemized pre-flight safety gate, confirmation modal, live execution progress & throughput report.
  3. **Files & Storage** — `flash/` and `stock/` managers, binary Android boot header inspector, SHA-256 copy, safe deletion guard.
  4. **Crash Reports** — Unread crash alert banner, filterable list, full tabbed forensic viewer (Summary, Pstore, Kernel, Logcat/Recovery, Props & Timeline), export to `/sdcard/Download`.
  5. **Guard & Settings** — Watchdog & `dd` tuning, dry-run diagnostic benchmark, safe power actions, dynamic `fastboot` recovery cheat-sheet.
  6. **Activity Log** — Searchable, filterable JSONL audit trail.
