/* Recovery Flasher — Preview-only sample telemetry (NEVER used when root bridge is active) */
(function () {
  "use strict";

  const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const nowEpoch = () => Math.floor(Date.now() / 1000);

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function makeHash(seed) {
    const chars = "0123456789abcdef";
    let h = 2166136261;
    let out = "";
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    for (let i = 0; i < 64; i++) {
      h = Math.imul(h ^ (i + 17), 16777619);
      out += chars[(h >>> 0) % 16];
    }
    return out;
  }

  const state = {
    mode: "ROLLED_BACK",
    config: {
      MAX_BOOT_ATTEMPTS: 1,
      WATCHDOG_TIMEOUT_SEC: 120,
      SETTLE_DELAY_SEC: 10,
      AUTO_REBOOT_ON_ROLLBACK: 1,
      VERIFY_FLASH_WRITE: 1,
      VERIFY_ROLLBACK_WRITE: 1,
      STRICT_RECOVERY_ROLLBACK: 0,
      CAPTURE_LOGCAT: 1,
      DD_BLOCK_SIZE: 4194304,
      MAX_REPORTS: 15,
      MIRROR_REPORTS_SDCARD: 0
    },
    partitions: [
      { name: "recovery", base: "recovery", slot: "", by_name: "/dev/block/by-name/recovery", real_path: "/dev/block/sda21", size: 100663296, is_active: false, is_critical: false, writable: true },
      { name: "boot_a", base: "boot", slot: "_a", by_name: "/dev/block/by-name/boot_a", real_path: "/dev/block/sde14", size: 67108864, is_active: true, is_critical: true, writable: true },
      { name: "boot_b", base: "boot", slot: "_b", by_name: "/dev/block/by-name/boot_b", real_path: "/dev/block/sde39", size: 67108864, is_active: false, is_critical: true, writable: true },
      { name: "init_boot_a", base: "init_boot", slot: "_a", by_name: "/dev/block/by-name/init_boot_a", real_path: "/dev/block/sde15", size: 8388608, is_active: true, is_critical: true, writable: true },
      { name: "init_boot_b", base: "init_boot", slot: "_b", by_name: "/dev/block/by-name/init_boot_b", real_path: "/dev/block/sde40", size: 8388608, is_active: false, is_critical: true, writable: true },
      { name: "vendor_boot_a", base: "vendor_boot", slot: "_a", by_name: "/dev/block/by-name/vendor_boot_a", real_path: "/dev/block/sde16", size: 100663296, is_active: true, is_critical: true, writable: true },
      { name: "vendor_boot_b", base: "vendor_boot", slot: "_b", by_name: "/dev/block/by-name/vendor_boot_b", real_path: "/dev/block/sde41", size: 100663296, is_active: false, is_critical: true, writable: true }
    ],
    flash: [
      { dir: "flash", name: "OrangeFox-R11.1_recovery.img", size: 67108864, mtime: nowEpoch() - 3600, sha256: makeHash("ofox-11"), format: "boot_v4", magic: "ANDROID!", header_version: 4, page_size: 4096, kernel_size: 38291456, ramdisk_size: 18421000, os_version: "14.0.0", patch_level: "2026-10", is_sparse: 0, valid_magic: 1, root_hint: "unpatched_or_compressed", is_armed: false },
      { dir: "flash", name: "twrp-3.7.1_14-test.img", size: 58720256, mtime: nowEpoch() - 7200, sha256: makeHash("twrp-371"), format: "boot_v4", magic: "ANDROID!", header_version: 4, page_size: 4096, kernel_size: 32011200, ramdisk_size: 15810400, os_version: "14.0.0", patch_level: "2026-08", is_sparse: 0, valid_magic: 1, root_hint: "unpatched_or_compressed", is_armed: false },
      { dir: "flash", name: "init_boot_magisk_patched.img", size: 8388608, mtime: nowEpoch() - 1800, sha256: makeHash("init-magisk"), format: "boot_v4", magic: "ANDROID!", header_version: 4, page_size: 4096, kernel_size: 0, ramdisk_size: 3128400, os_version: "15.0.0", patch_level: "2026-11", is_sparse: 0, valid_magic: 1, root_hint: "magisk", is_armed: false },
      { dir: "flash", name: "vendor_boot_broken_sparse.img", size: 42100224, mtime: nowEpoch() - 900, sha256: makeHash("sparse-bad"), format: "sparse", magic: "SPARSE", header_version: 0, page_size: 0, kernel_size: 0, ramdisk_size: 0, os_version: "", patch_level: "", is_sparse: 1, valid_magic: 0, root_hint: "unknown", is_armed: false }
    ],
    stock: [
      { dir: "stock", name: "stock_recovery_20261225.img", size: 100663296, mtime: nowEpoch() - 86400, sha256: makeHash("stock-rec"), format: "boot_v4", magic: "ANDROID!", header_version: 4, page_size: 4096, kernel_size: 39100000, ramdisk_size: 14122000, os_version: "15.0.0", patch_level: "2026-11", is_sparse: 0, valid_magic: 1, root_hint: "unpatched_or_compressed", is_armed: false },
      { dir: "stock", name: "stock_boot_a_magisk.img", size: 67108864, mtime: nowEpoch() - 43200, sha256: makeHash("stock-boot-a"), format: "boot_v4", magic: "ANDROID!", header_version: 4, page_size: 4096, kernel_size: 36500480, ramdisk_size: 10440000, os_version: "15.0.0", patch_level: "2026-11", is_sparse: 0, valid_magic: 1, root_hint: "magisk", is_armed: false },
      { dir: "stock", name: "stock_init_boot_a.img", size: 8388608, mtime: nowEpoch() - 40000, sha256: makeHash("stock-init-a"), format: "boot_v4", magic: "ANDROID!", header_version: 4, page_size: 4096, kernel_size: 0, ramdisk_size: 2681200, os_version: "15.0.0", patch_level: "2026-11", is_sparse: 0, valid_magic: 1, root_hint: "magisk", is_armed: false },
      { dir: "stock", name: "stock_vendor_boot_a.img", size: 100663296, mtime: nowEpoch() - 39000, sha256: makeHash("stock-vb-a"), format: "vendor_boot_v4", magic: "VNDRBOOT", header_version: 4, page_size: 4096, kernel_size: 0, ramdisk_size: 22190336, os_version: "", patch_level: "", is_sparse: 0, valid_magic: 1, root_hint: "unknown", is_armed: false }
    ],
    active: {
      partition: "boot_a",
      base_part: "boot",
      block_path: "/dev/block/sde14",
      part_size: 67108864,
      slot: "_a",
      flash_file: "OrangeFox-R11.1_recovery.img",
      flash_size: 67108864,
      flash_sha256: makeHash("ofox-11"),
      stock_file: "stock_boot_a_magisk.img",
      stock_size: 67108864,
      stock_sha256: makeHash("stock-boot-a"),
      attempt_count: 1,
      max_attempts: 1,
      rollback_reboot_count: 1,
      armed_at: "2026-12-26T15:52:10Z",
      armed_epoch: nowEpoch() - 1200,
      flash_ms: 214,
      verify_ms: 148,
      flash_mbps: "299.1",
      last_rollback_at: "2026-12-26T15:53:42Z",
      last_rollback_ms: 192,
      last_rollback_verified: 1,
      last_crash_id: "crash_20261226_155342_7a3c",
      last_error: "",
      last_trigger: "post_fs_data_crash_signal",
      verified_at: "",
      watchdog_timeout_sec: 120,
      settle_delay_sec: 10,
      auto_reboot_on_rollback: 1,
      strict_recovery_rollback: 0
    },
    reports: [
      {
        summary: {
          id: "crash_20261226_155342_7a3c",
          ts: "2026-12-26T15:53:42Z",
          trigger: "post_fs_data_crash_signal",
          signals: "bootreason:kernel_panic,pstore_panic",
          summary: "Crash bootreason detected (kernel_panic)",
          partition: "boot_a",
          base_part: "boot",
          block_path: "/dev/block/sde14",
          slot: "_a",
          flash_file: "OrangeFox-R11.1_recovery.img",
          flash_sha256: makeHash("ofox-11"),
          stock_file: "stock_boot_a_magisk.img",
          stock_sha256: makeHash("stock-boot-a"),
          attempt_count: 1,
          max_attempts: 1,
          bootreason: "kernel_panic",
          bootreason_raw: "kernel_panic",
          rollback_ok: true,
          rollback_ms: 192,
          rollback_verify_ms: 141,
          rollback_verified: true,
          rollback_mbps: "333.3",
          rollback_error: "",
          pstore_files: 1,
          has_last_kmsg: true,
          has_dmesg: true,
          has_logcat: true,
          recovery_log_files: 0,
          device_model: "Pixel 9 Pro (Preview)",
          device_code: "caiman",
          android_version: "15",
          kernel: "6.1.99-android15-g12ab34cd",
          read: false
        },
        pstore: [
          {
            name: "dmesg-ramoops-0",
            size: 1120,
            content:
`[    2.104812] init: First stage mount starting...
[    2.481022] f2fs: Mounted userdata with inlinecrypt
[    3.012445] Unable to handle kernel NULL pointer dereference at virtual address 0000000000000018
[    3.012511] Internal error: Oops: 0000000096000005 [#1] PREEMPT SMP
[    3.012640] Call trace:
[    3.012688]  recovery_touch_probe+0x44/0x110
[    3.012714]  platform_probe+0x68/0xc0
[    3.012740]  really_probe+0x148/0x380
[    3.012801] Kernel panic - not syncing: Attempted to kill init! exitcode=0x0000000b
[    3.012855] rebooting in 3 seconds..`
          }
        ],
        recovery_logs: [],
        last_kmsg: `[    0.000000] Booting Linux on physical CPU 0x0
[    2.998102] WARNING: dtb mismatch for panel_driver
[    3.012801] Kernel panic - not syncing: Attempted to kill init! exitcode=0x0000000b`,
        dmesg: `[    1.210440] recovery_flasher: post-fs-data guard entered (mode=ARMED_BOOT)
[    1.214011] recovery_flasher: bootreason=kernel_panic pstore_delta=PANIC
[    1.215900] dd restored stock_boot_a_magisk.img -> /dev/block/sde14 (192ms, 333.3 MB/s)
[    1.356812] readback SHA-256 VERIFIED (match)
[    1.402190] rebooting into restored stock boot_a`,
        logcat: `12-26 15:53:40.101     1     1 I init    : post-fs-data started
12-26 15:53:40.822   412   412 E Zygote  : Skipped — emergency rollback triggered earlier
12-26 15:53:41.004   490   490 I RecoveryFlasher: Stock backup restored cleanly`,
        props: `timestamp=2026-12-26T15:53:42Z
kernel=6.1.99-android15-g12ab34cd
ro.product.model=Pixel 9 Pro (Preview)
ro.product.device=caiman
ro.build.version.release=15
ro.build.version.security_patch=2026-11-05
ro.boot.slot_suffix=_a
ro.build.ab_update=true
ro.boot.dynamic_partitions=true
ro.boot.bootreason=kernel_panic
sys.boot.reason=kernel_panic
sys.boot_completed=0`,
        timeline: `[2026-12-26T15:53:41Z] Rollback initiated (trigger=post_fs_data_crash_signal, signals=bootreason:kernel_panic,pstore_panic)
[2026-12-26T15:53:41Z] Target: boot_a (/dev/block/sde14) <- stock/stock_boot_a_magisk.img
[2026-12-26T15:53:41Z] Starting fast dd restore (bs=4194304, verify=1, retry=1)
[2026-12-26T15:53:42Z] dd restore SUCCESS in 192ms (333.3 MB/s), verify_ms=141ms, verified=1
[2026-12-26T15:53:42Z] Collecting crash diagnostics (pstore, last_kmsg, dmesg, logcat, recovery logs, props)`
      }
    ],
    history: [
      { id: "h5", ts: "2026-12-26T15:53:42Z", type: "reboot", status: "info", partition: "boot_a", message: "Auto-rebooting into restored stock boot_a", detail: "crash_20261226_155342_7a3c" },
      { id: "h4", ts: "2026-12-26T15:53:42Z", type: "rollback", status: "ok", partition: "boot_a", message: "Restored stock/stock_boot_a_magisk.img to boot_a in 192ms", detail: "trigger=post_fs_data_crash_signal,crash=crash_20261226_155342_7a3c" },
      { id: "h3", ts: "2026-12-26T15:52:10Z", type: "flash", status: "ok", partition: "boot_a", message: "Flashed flash/OrangeFox-R11.1_recovery.img -> boot_a (214ms, 299.1 MB/s) & armed ARMED_BOOT", detail: "stock=stock_boot_a_magisk.img" },
      { id: "h2", ts: "2026-12-26T14:30:05Z", type: "backup", status: "ok", partition: "boot_a", message: "Backed up boot_a to stock/stock_boot_a_magisk.img (208ms, 307.7 MB/s)", detail: "stock_boot_a_magisk.img" },
      { id: "h1", ts: "2026-12-26T14:22:18Z", type: "import", status: "ok", partition: "", message: "Imported OrangeFox-R11.1_recovery.img into flash/", detail: "/sdcard/Download/OrangeFox-R11.1_recovery.img" }
    ],
    sdEntries: {
      "/sdcard": [
        { name: "Download", path: "/sdcard/Download", type: "dir", size: 0, mtime: nowEpoch() - 500 },
        { name: "Backups", path: "/sdcard/Backups", type: "dir", size: 0, mtime: nowEpoch() - 3600 }
      ],
      "/sdcard/Download": [
        { name: "twrp-3.7.1_15-latest.img", path: "/sdcard/Download/twrp-3.7.1_15-latest.img", type: "file", size: 67108864, mtime: nowEpoch() - 600 },
        { name: "stock_boot_a_ota.img", path: "/sdcard/Download/stock_boot_a_ota.img", type: "file", size: 67108864, mtime: nowEpoch() - 1200 }
      ],
      "/sdcard/Backups": [
        { name: "factory_vendor_boot.img", path: "/sdcard/Backups/factory_vendor_boot.img", type: "file", size: 100663296, mtime: nowEpoch() - 72000 }
      ]
    }
  };

  function addHistory(type, status, message, partition, detail) {
    state.history.unshift({
      id: "h_" + Date.now() + "_" + Math.random().toString(16).slice(2, 6),
      ts: nowIso(),
      type, status, partition: partition || "", message, detail: detail || ""
    });
  }

  function runPreflight(partName, flashName, stockName) {
    const part = state.partitions.find(p => p.name === partName);
    const flash = state.flash.find(f => f.name === flashName);
    const stock = state.stock.find(s => s.name === stockName);
    const checks = [];
    let fails = 0, warns = 0;
    const add = (id, level, title, detail) => {
      if (level === "fail") fails++;
      if (level === "warn") warns++;
      checks.push({ id, level, title, detail });
    };

    if (!part) add("partition", "fail", "Partition not found", "Select a valid target partition.");
    else add("partition", "pass", "Partition node resolved", `${part.by_name} -> ${part.real_path} (${part.size} bytes)`);

    if (!flash) add("flash_file", "fail", "Flash image missing", "Select a flash image from flash/.");
    else {
      if (flash.is_sparse) {
        add("flash_sparse", "fail", "Sparse image blocked", `flash/${flash.name} is Android sparse (0xed26ff3a). Convert with simg2img before raw dd.`);
      } else {
        add("flash_format", flash.valid_magic ? "pass" : "warn",
          `Flash header ${flash.valid_magic ? "valid" : "unrecognized"} (${flash.format})`,
          `Magic ${flash.magic}, size ${flash.size} bytes.`);
      }
      if (part && flash.size > part.size) {
        add("flash_fit", "fail", "Flash image exceeds partition", `${flash.size} > ${part.size} bytes.`);
      } else if (part) {
        add("flash_fit", "pass", "Flash image fits partition", `${flash.size} / ${part.size} bytes.`);
      }
      if (part && part.base === "vendor_boot" && flash.magic === "ANDROID!") {
        add("magic_mismatch", "warn", "Header/partition mismatch", "vendor_boot normally uses VNDRBOOT magic, but image has ANDROID!.");
      }
      if (part && (part.base === "boot" || part.base === "init_boot")) {
        if (["magisk", "kernelsu", "apatch"].includes(flash.root_hint)) {
          add("root_hint", "pass", "Root patch signature detected", `Detected '${flash.root_hint}' markers inside flash/${flash.name}.`);
        } else {
          add("root_hint", "warn", "Possible root loss warning", `No Magisk/KSU/APatch marker detected in flash/${flash.name}. Flashing may temporarily remove root.`);
        }
      }
    }

    if (!stock) add("stock_file", "fail", "Stock backup missing", "Select a verified backup from stock/.");
    else {
      add("stock_format", stock.valid_magic ? "pass" : "warn",
        `Stock backup verified (${stock.format})`,
        `Magic ${stock.magic}, SHA-256 prefix ${stock.sha256.slice(0, 12)}.`);
      if (part && stock.size > part.size) add("stock_fit", "fail", "Stock exceeds partition", `${stock.size} > ${part.size} bytes.`);
      else if (part) add("stock_fit", "pass", "Stock backup fits partition", `${stock.size} / ${part.size} bytes.`);
    }

    if (flash && stock && flash.sha256 === stock.sha256) {
      add("identical", "warn", "Flash and stock are identical", "Both images share the same SHA-256 checksum.");
    }

    if (part && part.is_critical) {
      add("boot_risk", "warn", `Critical boot partition (${part.name})`, "Magisk/KSU runs after /data mounts (post-fs-data). Hard kernel crashes before userspace need A/B fallback or fastboot.");
    } else if (part) {
      add("boot_risk", "pass", "Standalone recovery partition", "Android boots normally even if recovery crashes; post-fs-data restores stock silently.");
    }

    add("pstore", "pass", "pstore/ramoops accessible", "/sys/fs/pstore is readable for kernel panic detection.");

    return {
      ok: true,
      can_flash: fails === 0,
      fail_count: fails,
      warn_count: warns,
      partition: partName,
      block_path: part ? part.real_path : "",
      part_size: part ? part.size : 0,
      slot: part ? part.slot : "",
      is_critical: part ? part.is_critical : false,
      flash_file: flashName,
      flash_size: flash ? flash.size : 0,
      flash_sha256: flash ? flash.sha256 : "",
      flash_format: flash ? flash.format : "",
      flash_root_hint: flash ? flash.root_hint : "",
      stock_file: stockName,
      stock_size: stock ? stock.size : 0,
      stock_sha256: stock ? stock.sha256 : "",
      stock_format: stock ? stock.format : "",
      est_flash_ms: flash ? Math.max(18, Math.round(flash.size / 1048576 / 260 * 1000)) : 0,
      est_rollback_ms: stock ? Math.max(18, Math.round(stock.size / 1048576 / 260 * 1000)) : 0,
      checks
    };
  }

  window.RFMock = {
    async exec(cmd, args) {
      await new Promise(r => setTimeout(r, cmd === "flash" || cmd === "backup" ? 420 : 110));
      switch (cmd) {
        case "status": {
          const unread = state.reports.filter(r => !r.summary.read).length;
          return clone({
            ok: true,
            version: "1.0.0",
            version_code: 100,
            mode: state.mode,
            moddir: "/data/adb/modules/recovery_flasher",
            root_framework: "Magisk (Preview)",
            device: {
              model: "Pixel 9 Pro (Preview)",
              codename: "caiman",
              android: "15",
              patch_level: "2026-11-05",
              kernel: "6.1.99-android15-g12ab34cd",
              slot_suffix: "_a",
              ab_update: "true",
              dynamic_partitions: "true",
              bootreason: "kernel_panic",
              boot_completed: "1"
            },
            capabilities: {
              pstore_readable: true,
              pstore_files: 1,
              last_kmsg_readable: true,
              free_bytes: 48318382080,
              test_mode: false
            },
            counts: {
              flash: state.flash.length,
              stock: state.stock.length,
              reports: state.reports.length,
              unread_reports: unread
            },
            active: state.active,
            config: state.config,
            latest_report: state.reports[0] ? state.reports[0].summary : null
          });
        }
        case "partitions":
          return clone({ ok: true, slot_suffix: "_a", partitions: state.partitions });
        case "files":
          return clone({ ok: true, flash: state.flash, stock: state.stock });
        case "preflight":
          return clone(runPreflight(args[0], args[1], args[2]));
        case "flash": {
          const pf = runPreflight(args[0], args[1], args[2]);
          const force = args.includes("--force");
          if (!pf.can_flash) return { ok: false, code: "PREFLIGHT_FAIL", error: "Pre-flight safety checks failed", ...pf };
          if (pf.warn_count > 0 && !force) return { ok: false, code: "CONFIRM_WARNINGS", error: "Warnings require acknowledgement", ...pf };
          const mode = pf.is_critical ? "ARMED_BOOT" : "ARMED_RECOVERY";
          state.mode = mode;
          state.active = {
            ...state.active,
            partition: pf.partition,
            block_path: pf.block_path,
            part_size: pf.part_size,
            slot: pf.slot,
            flash_file: pf.flash_file,
            flash_size: pf.flash_size,
            flash_sha256: pf.flash_sha256,
            stock_file: pf.stock_file,
            stock_size: pf.stock_size,
            stock_sha256: pf.stock_sha256,
            attempt_count: 0,
            max_attempts: state.config.MAX_BOOT_ATTEMPTS,
            rollback_reboot_count: 0,
            armed_at: nowIso(),
            armed_epoch: nowEpoch(),
            flash_ms: pf.est_flash_ms,
            verify_ms: state.config.VERIFY_FLASH_WRITE ? Math.round(pf.est_flash_ms * 0.7) : 0,
            flash_mbps: "312.4",
            last_error: ""
          };
          addHistory("flash", "ok", `Flashed flash/${pf.flash_file} -> ${pf.partition} (${pf.est_flash_ms}ms, 312.4 MB/s) & armed ${mode}`, pf.partition, `stock=${pf.stock_file}`);
          return {
            ok: true, mode, partition: pf.partition, block_path: pf.block_path,
            flash_file: pf.flash_file, flash_sha256: pf.flash_sha256,
            stock_file: pf.stock_file, stock_sha256: pf.stock_sha256,
            flash_ms: pf.est_flash_ms,
            verify_ms: state.active.verify_ms,
            verified: state.config.VERIFY_FLASH_WRITE === 1,
            mbps: "312.4",
            readback_sha256: pf.flash_sha256,
            armed_at: state.active.armed_at
          };
        }
        case "rollback": {
          const cid = "crash_" + nowIso().replace(/[-:TZ]/g, "").slice(0, 14) + "_demo";
          state.mode = "ROLLED_BACK";
          state.active.last_rollback_at = nowIso();
          state.active.last_rollback_ms = 186;
          state.active.last_rollback_verified = 1;
          state.active.last_crash_id = cid;
          state.reports.unshift({
            summary: {
              ...clone(state.reports[0].summary),
              id: cid, ts: nowIso(), trigger: "manual_rollback",
              signals: "user_triggered", summary: "Manual emergency rollback executed (Preview)",
              partition: state.active.partition, stock_file: state.active.stock_file,
              flash_file: state.active.flash_file, rollback_ms: 186, read: false
            },
            pstore: [], recovery_logs: [], last_kmsg: "",
            dmesg: "[preview] Simulated manual dd restore completed cleanly in 186ms.",
            logcat: "", props: "mode=preview", timeline: `[${nowIso()}] Manual rollback completed (186ms, verified)`
          });
          addHistory("rollback", "ok", `Restored stock/${state.active.stock_file} to ${state.active.partition} in 186ms`, state.active.partition, `trigger=manual_rollback,crash=${cid}`);
          return { ok: true, mode: state.mode, partition: state.active.partition, stock_file: state.active.stock_file, rollback_ms: 186, verified: true, crash_id: cid };
        }
        case "disarm":
          state.mode = "VERIFIED";
          state.active.verified_at = nowIso();
          state.active.attempt_count = 0;
          addHistory("verify", "ok", "Guard manually disarmed / marked verified", state.active.partition, "");
          return { ok: true, mode: "VERIFIED", verified_at: state.active.verified_at };
        case "backup": {
          const part = state.partitions.find(p => p.name === args[0]);
          if (!part) return { ok: false, error: "Partition not found" };
          const name = args[1] || `stock_${part.name}_${nowEpoch()}.img`;
          const item = {
            dir: "stock", name, size: part.size, mtime: nowEpoch(), sha256: makeHash(name),
            format: part.base === "vendor_boot" ? "vendor_boot_v4" : "boot_v4",
            magic: part.base === "vendor_boot" ? "VNDRBOOT" : "ANDROID!",
            header_version: 4, page_size: 4096, kernel_size: 0, ramdisk_size: 16000000,
            os_version: "15.0.0", patch_level: "2026-11", is_sparse: 0, valid_magic: 1,
            root_hint: "magisk", is_armed: false
          };
          state.stock = state.stock.filter(s => s.name !== name);
          state.stock.unshift(item);
          addHistory("backup", "ok", `Backed up ${part.name} to stock/${name} (204ms, 313.7 MB/s)`, part.name, name);
          return { ok: true, elapsed_ms: 204, mbps: "313.7", image: clone(item) };
        }
        case "browse-dir": {
          const p = args[0] || "/sdcard";
          const parent = p === "/sdcard" ? "" : "/sdcard";
          return { ok: true, path: p, parent, entries: clone(state.sdEntries[p] || []) };
        }
        case "import-file": {
          const dk = args[0], src = args[1], dest = args[2] || src.split("/").pop();
          const item = {
            dir: dk, name: dest, size: 67108864, mtime: nowEpoch(), sha256: makeHash(dest),
            format: "boot_v4", magic: "ANDROID!", header_version: 4, page_size: 4096,
            kernel_size: 35000000, ramdisk_size: 14000000, os_version: "15.0.0", patch_level: "2026-11",
            is_sparse: 0, valid_magic: 1, root_hint: "unpatched_or_compressed", is_armed: false
          };
          state[dk] = state[dk].filter(x => x.name !== dest);
          state[dk].unshift(item);
          addHistory("import", "ok", `Imported ${dest} into ${dk}/`, "", src);
          return { ok: true, image: clone(item) };
        }
        case "delete-file": {
          const dk = args[0], name = args[1];
          state[dk] = state[dk].filter(x => x.name !== name);
          addHistory("delete", "ok", `Deleted ${dk}/${name}`, "", "");
          return { ok: true, deleted: `${dk}/${name}` };
        }
        case "reports":
          return clone({ ok: true, reports: state.reports.map(r => r.summary) });
        case "report": {
          const found = state.reports.find(r => r.summary.id === args[0]);
          if (!found) return { ok: false, error: "Report not found" };
          found.summary.read = true;
          return clone({ ok: true, ...found });
        }
        case "delete-report":
          state.reports = state.reports.filter(r => r.summary.id !== args[0]);
          return { ok: true, deleted: args[0] };
        case "export-report":
          addHistory("export", "ok", `Exported crash report ${args[0]}`, "", `/sdcard/Download/RecoveryFlasher/${args[0]}.tar.gz`);
          return { ok: true, path: `/sdcard/Download/RecoveryFlasher/${args[0]}.tar.gz` };
        case "history":
          return clone({ ok: true, events: state.history });
        case "config-get":
          return clone({ ok: true, config: state.config });
        case "config-set": {
          const k = args[0], v = Number(args[1]);
          state.config[k] = v;
          addHistory("config", "ok", `Updated ${k}=${v}`, "", "");
          return clone({ ok: true, config: state.config });
        }
        case "selftest":
          return {
            ok: true,
            tested_partition: "init_boot_a",
            read_ms: 21,
            read_mbps: "381.0",
            dd_block_size: state.config.DD_BLOCK_SIZE,
            tools: { sha256sum: true, od: true, tar: true, blockdev: true },
            signals: { pstore: true, last_kmsg: true, recovery_cache: true }
          };
        case "reboot":
          addHistory("reboot", "info", `Preview: reboot(${args[0] || "system"}) suppressed`, "", "");
          return { ok: true, target: args[0] || "system" };
        default:
          return { ok: false, error: "Unknown preview command: " + cmd };
      }
    }
  };
})();
