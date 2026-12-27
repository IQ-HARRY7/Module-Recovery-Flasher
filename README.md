# Recovery Flasher & Auto-Rollback Guard

A fast, safety-first **Magisk / KernelSU / APatch** module (`id=recovery_flasher`) for flashing `recovery`, `boot`, `init_boot`, and `vendor_boot` images via raw `dd`, keeping verified `stock/` backups, detecting boot and recovery crashes as early as Android userspace allows, saving forensic crash reports, and automatically rolling back to `stock/` on failure.

Includes a full **offline, zero-dependency WebUI** (`webroot/`) compatible with **KernelSU**, **APatch**, **MMRL**, and **KsuWebUIStandalone** (for Magisk), plus `action.sh` and the `bin/rfctl` CLI fallback.

> See [PLAN.md](PLAN.md) for the full architecture plan, crash-detection strategy, report persistence layout, speed design, and realistic boot-lifecycle boundaries.

---

## Features

- **Protected Partitions (A/B & A-only):** Auto-discovers `recovery`, `boot`, `init_boot`, and `vendor_boot` (including `_a` / `_b` slots) under `/dev/block/by-name`.
- **Backup & Target Folders:**
  - `stock/` — Verified stock backup `.img` files (preserved across module upgrades; one-tap live partition dump from WebUI).
  - `flash/` — Target `.img` files to flash (import directly from `/sdcard` inside the WebUI).
- **Pre-Flight Safety Gate:** Validates Android boot/vendor_boot magic (`ANDROID!`, `VNDRBOOT`), **blocks sparse images (`0xed26ff3a`)**, checks image size vs partition size, verifies `stock/` backup readability & fit, checks for symlinks/traversal, and warns if flashing `boot`/`init_boot` may remove Magisk/KSU/APatch root.
- **Fast `dd` Engine:** Uses aligned `4 MiB` blocks (configurable `1M` / `4M` / `8M`), explicit `sync` + `blockdev --flushbufs`, optional SHA-256 readback verification (with 1x automatic retry on rollback), and `< 5 ms` idle overhead on `post-fs-data.sh`.
- **5-Layer Crash Detection:**
  1. Hard `bootreason` panic/watchdog matching (`ro.boot.bootreason`, `sys.boot.reason`).
  2. Fresh `/sys/fs/pstore` ramoops & `/proc/last_kmsg` delta compared against a pre-flash baseline.
  3. Dead-man's switch boot attempt counter (for `boot`, `init_boot`, `vendor_boot`).
  4. Live early-userspace watchdog (`service.sh`) catching boot timeouts and `zygote` crash-loops.
  5. `/cache/recovery/last_log*` crash marker vs clean banner detection (for standalone `recovery`, restoring silently with **no extra reboot**).
- **Forensic Crash Reports (`reports/`):** Captures `summary.json`, `pstore/`, `last_kmsg.txt`, `dmesg.txt`, `logcat_boot.txt`, `recovery_logs/`, `props.txt`, and `timeline.log` — bounded by `MAX_REPORTS` auto-rotation and exportable to `/sdcard/Download/RecoveryFlasher/`.
- **Professional Offline WebUI (`webroot/`):** 6 responsive views — **Overview**, **Flash & Backup**, **Files & Images**, **Crash Reports**, **Guard & Settings**, and **Activity Log** — plus a clearly labeled **Standalone Preview Mode** when opened in a desktop browser without a root bridge.

---

## Important Limitation (Honest Boot Boundary)

No Magisk/KernelSU/APatch module can execute inside the bootloader or inside a dead kernel before `/data` is mounted (`post-fs-data.sh`).
If a bad `boot`, `init_boot`, or `vendor_boot` image hard-crashes before userspace starts (and the bootloader's own A/B fallback does not switch slots), you must recover with `fastboot`:

```sh
adb reboot bootloader
fastboot flash <partition> /path/to/<stock_backup.img>
fastboot reboot
```

The WebUI dynamically pre-fills this recovery command on the **Guard & Settings** page.

---

## Build & Install

```sh
# Run the automated integration test suite (non-destructive, uses mock block nodes)
python3 -m unittest tests/test_rfctl.py -v

# Build the flashable Magisk / KernelSU / APatch zip
./build.sh
# Output: dist/recovery_flasher-v1.0.0.zip
```

1. Flash `dist/recovery_flasher-v1.0.0.zip` in **Magisk**, **KernelSU**, or **APatch** and reboot.
2. Put your target raw `.img` files in `/data/adb/modules/recovery_flasher/flash/` (or import them in the WebUI).
3. Put verified stock backups in `/data/adb/modules/recovery_flasher/stock/` (or dump live partitions in the WebUI).
4. Open the WebUI via **KernelSU**, **APatch**, **MMRL**, or **KsuWebUIStandalone** — or tap the module's **Action** button / run `sh /data/adb/modules/recovery_flasher/bin/rfctl status`.

---

## CLI Reference (`bin/rfctl`)

All WebUI controls and boot hooks call the single-source-of-truth CLI, which outputs structured JSON:

```sh
rfctl status
rfctl partitions
rfctl files
rfctl inspect-image <flash|stock> <filename>
rfctl backup <partition> [out_filename] [--force]
rfctl browse-dir [path]
rfctl import-file <flash|stock> <src_path> [dest_name] [--force]
rfctl delete-file <flash|stock> <filename> [--force]
rfctl preflight <partition> <flash_file> <stock_file>
rfctl flash <partition> <flash_file> <stock_file> [--force]
rfctl rollback [--reason <text>] [--no-reboot]
rfctl disarm
rfctl reports
rfctl report <crash_id>
rfctl delete-report <crash_id>
rfctl export-report <crash_id>
rfctl history
rfctl config-get
rfctl config-set <KEY> <VALUE>
rfctl selftest
rfctl reboot <system|recovery|bootloader|fastboot>
```
