#!/usr/bin/env python3
"""Comprehensive integration test suite for Recovery Flasher (rfctl & hooks)."""

import hashlib
import json
import os
import shutil
import struct
import subprocess
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def make_boot_v4(payload_tag: bytes, os_major=15, os_minor=0, os_patch=0,
                 year=2026, month=11, total_size=65536, marker=b"") -> bytes:
    """Create a realistic synthetic ANDROID! boot image v4."""
    buf = bytearray(total_size)
    buf[0:8] = b"ANDROID!"
    kernel_size = 8192
    ramdisk_size = 4096
    os_ver = (((os_major << 14) | (os_minor << 7) | os_patch) << 11) | (((year - 2000) << 4) | month)
    struct.pack_into("<IIII", buf, 8, kernel_size, ramdisk_size, os_ver, 1580)
    struct.pack_into("<I", buf, 40, 4)  # header_version = 4
    buf[4096:4096 + len(payload_tag)] = payload_tag
    if marker:
        buf[8192:8192 + len(marker)] = marker
    return bytes(buf)


def make_boot_v2(payload_tag: bytes, total_size=65536) -> bytes:
    buf = bytearray(total_size)
    buf[0:8] = b"ANDROID!"
    struct.pack_into("<I", buf, 8, 4096)   # kernel_size
    struct.pack_into("<I", buf, 16, 2048)  # ramdisk_size
    struct.pack_into("<I", buf, 36, 4096)  # page_size
    struct.pack_into("<I", buf, 40, 2)     # header_version = 2
    buf[4096:4096 + len(payload_tag)] = payload_tag
    return bytes(buf)


def make_vendor_boot_v4(total_size=65536) -> bytes:
    buf = bytearray(total_size)
    buf[0:8] = b"VNDRBOOT"
    struct.pack_into("<II", buf, 8, 4, 4096)
    struct.pack_into("<I", buf, 24, 16384)
    return bytes(buf)


def make_sparse_image(total_size=65536) -> bytes:
    buf = bytearray(total_size)
    struct.pack_into("<I", buf, 0, 0xED26FF3A)
    return bytes(buf)


class TestRecoveryFlasher(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="rf_test_"))
        self.mod = self.tmp / "mod"
        self.block_root = self.tmp / "dev_block"
        self.by_name = self.block_root / "by-name"
        self.pstore = self.tmp / "pstore"
        self.reccache = self.tmp / "cache_recovery"
        self.sdcard = self.tmp / "sdcard"
        self.export_dir = self.sdcard / "Download" / "RecoveryFlasher"
        self.fakebin = self.tmp / "fakebin"
        self.props_file = self.tmp / "props.env"
        self.reboot_log = self.tmp / "reboot.log"
        self.last_kmsg = self.tmp / "last_kmsg"

        for d in [self.mod, self.by_name, self.pstore, self.reccache,
                  self.sdcard / "Download", self.fakebin]:
            d.mkdir(parents=True, exist_ok=True)

        # Copy module code into temp moddir
        for item in ["lib", "bin", "config", "post-fs-data.sh", "service.sh",
                     "boot-completed.sh", "action.sh", "uninstall.sh", "module.prop"]:
            src = REPO / item
            dst = self.mod / item
            if src.is_dir():
                shutil.copytree(src, dst)
            else:
                shutil.copy2(src, dst)
        for d in ["stock", "flash", "state", "reports"]:
            (self.mod / d).mkdir(exist_ok=True)
        (self.mod / "state" / "mode").write_text("IDLE\n")

        # Create mock partitions (regular files under RF_TEST_MODE=1)
        self.part_size = 131072
        self.stock_boot = make_boot_v4(b"STOCK_BOOT_PAYLOAD", total_size=65536, marker=b"MAGISK")
        self.custom_boot = make_boot_v4(b"CUSTOM_BOOT_PAYLOAD", total_size=65536, marker=b"MAGISK")
        self.unpatched_boot = make_boot_v4(b"UNPATCHED_BOOT", total_size=65536)
        self.stock_recovery = make_boot_v4(b"STOCK_RECOVERY", total_size=65536)
        self.custom_recovery = make_boot_v2(b"TWRP_RECOVERY", total_size=65536)
        self.vendor_boot = make_vendor_boot_v4(total_size=65536)
        self.sparse_img = make_sparse_image(total_size=65536)
        self.oversized_img = make_boot_v4(b"TOO_BIG", total_size=self.part_size + 4096)

        for name, initial in [
            ("boot_a", self.stock_boot),
            ("boot_b", self.stock_boot),
            ("init_boot_a", make_boot_v4(b"INIT_A", total_size=65536, marker=b"ksuinit")),
            ("vendor_boot_a", self.vendor_boot),
            ("recovery", self.stock_recovery),
        ]:
            padded = initial.ljust(self.part_size, b"\x00")
            (self.by_name / name).write_bytes(padded)

        # Populate flash/ and stock/
        (self.mod / "stock" / "stock_boot_a.img").write_bytes(self.stock_boot)
        (self.mod / "stock" / "stock_recovery.img").write_bytes(self.stock_recovery)
        (self.mod / "flash" / "custom_boot.img").write_bytes(self.custom_boot)
        (self.mod / "flash" / "unpatched_boot.img").write_bytes(self.unpatched_boot)
        (self.mod / "flash" / "twrp_recovery.img").write_bytes(self.custom_recovery)
        (self.mod / "flash" / "bad_sparse.img").write_bytes(self.sparse_img)
        (self.mod / "flash" / "oversized.img").write_bytes(self.oversized_img)

        # Fake getprop / reboot / dmesg / logcat
        self.set_props({
            "ro.product.model": "TestPhone",
            "ro.product.device": "testdev",
            "ro.build.version.release": "15",
            "ro.build.version.security_patch": "2026-11-05",
            "ro.boot.slot_suffix": "_a",
            "ro.build.ab_update": "true",
            "ro.boot.dynamic_partitions": "true",
            "ro.boot.bootreason": "reboot,userrequested",
            "sys.boot.reason": "reboot,userrequested",
            "sys.boot_completed": "0",
            "init.svc.zygote": "running",
        })

        getprop_sh = self.fakebin / "getprop"
        getprop_sh.write_text(f"""#!/bin/sh
grep -F "$1=" "{self.props_file}" 2>/dev/null | head -n 1 | cut -d= -f2-
""")
        reboot_sh = self.fakebin / "reboot"
        reboot_sh.write_text(f"""#!/bin/sh
echo "reboot $*" >> "{self.reboot_log}"
""")
        dmesg_sh = self.fakebin / "dmesg"
        dmesg_sh.write_text("""#!/bin/sh
echo "[    1.000] test dmesg line with \\"quotes\\" and \\\\backslash\\\\"
echo "[    2.000] Kernel panic - mock test"
""")
        logcat_sh = self.fakebin / "logcat"
        logcat_sh.write_text("""#!/bin/sh
echo "12-26 16:00:00.001 1 1 E TestLogcat: mock boot log"
""")
        for f in [getprop_sh, reboot_sh, dmesg_sh, logcat_sh]:
            f.chmod(0o755)

        self.env = os.environ.copy()
        self.env.update({
            "RF_MODDIR": str(self.mod),
            "RF_BLOCK_ROOT": str(self.block_root),
            "RF_PSTORE_DIR": str(self.pstore),
            "RF_LAST_KMSG": str(self.last_kmsg),
            "RF_RECOVERY_CACHE": str(self.reccache),
            "RF_RECOVERY_CACHE_ALT": str(self.tmp / "no_alt"),
            "RF_SDCARD_EXPORT_DIR": str(self.export_dir),
            "RF_BROWSE_ROOTS": str(self.sdcard),
            "RF_TEST_MODE": "1",
            "RF_BIN_GETPROP": str(getprop_sh),
            "RF_BIN_REBOOT": str(reboot_sh),
            "RF_BIN_DMESG": str(dmesg_sh),
            "RF_BIN_LOGCAT": str(logcat_sh),
            "RF_WATCHDOG_POLL_SEC": "1",
        })

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def set_props(self, props: dict):
        self.props_file.write_text("".join(f"{k}={v}\n" for k, v in props.items()))

    def rfctl(self, *args, check_json=True):
        proc = subprocess.run(
            ["sh", str(self.mod / "bin" / "rfctl"), *args],
            env=self.env, capture_output=True, text=True, timeout=30
        )
        if check_json:
            try:
                data = json.loads(proc.stdout.strip())
            except json.JSONDecodeError as e:
                self.fail(f"Invalid JSON for rfctl {args}: {e}\nSTDOUT={proc.stdout!r}\nSTDERR={proc.stderr!r}")
            return proc.returncode, data
        return proc.returncode, proc.stdout

    def test_01_shell_syntax_all_scripts(self):
        scripts = [
            REPO / "lib/common.sh",
            REPO / "bin/rfctl",
            REPO / "post-fs-data.sh",
            REPO / "service.sh",
            REPO / "boot-completed.sh",
            REPO / "action.sh",
            REPO / "uninstall.sh",
            REPO / "customize.sh",
            REPO / "META-INF/com/google/android/update-binary",
            REPO / "build.sh",
        ]
        for s in scripts:
            p = subprocess.run(["sh", "-n", str(s)], capture_output=True, text=True)
            self.assertEqual(p.returncode, 0, f"Syntax error in {s}: {p.stderr}")

    def test_02_status_partitions_and_header_parsing(self):
        rc, st = self.rfctl("status")
        self.assertEqual(rc, 0)
        self.assertTrue(st["ok"])
        self.assertEqual(st["mode"], "IDLE")
        self.assertEqual(st["device"]["slot_suffix"], "_a")

        rc, pt = self.rfctl("partitions")
        self.assertEqual(rc, 0)
        names = {p["name"] for p in pt["partitions"]}
        self.assertTrue({"recovery", "boot_a", "boot_b", "init_boot_a", "vendor_boot_a"}.issubset(names))
        boot_a = next(p for p in pt["partitions"] if p["name"] == "boot_a")
        self.assertTrue(boot_a["is_active"])
        self.assertTrue(boot_a["is_critical"])

        rc, fl = self.rfctl("files")
        self.assertEqual(rc, 0)
        flash_map = {f["name"]: f for f in fl["flash"]}
        self.assertEqual(flash_map["custom_boot.img"]["format"], "boot_v4")
        self.assertEqual(flash_map["custom_boot.img"]["os_version"], "15.0.0")
        self.assertEqual(flash_map["custom_boot.img"]["patch_level"], "2026-11")
        self.assertEqual(flash_map["custom_boot.img"]["root_hint"], "magisk")
        self.assertEqual(flash_map["twrp_recovery.img"]["format"], "boot_v2")
        self.assertEqual(flash_map["bad_sparse.img"]["is_sparse"], 1)

    def test_03_preflight_blocks_dangerous_images(self):
        # Sparse image hard fail
        rc, pf = self.rfctl("preflight", "boot_a", "bad_sparse.img", "stock_boot_a.img")
        self.assertEqual(rc, 2)
        self.assertFalse(pf["can_flash"])
        self.assertTrue(any(c["id"] == "flash_sparse" and c["level"] == "fail" for c in pf["checks"]))

        # Flash with --force MUST STILL refuse sparse hard fail!
        rc, res = self.rfctl("flash", "boot_a", "bad_sparse.img", "stock_boot_a.img", "--force")
        self.assertNotEqual(rc, 0)
        self.assertFalse(res["ok"])

        # Oversized image hard fail
        rc, pf = self.rfctl("preflight", "boot_a", "oversized.img", "stock_boot_a.img")
        self.assertEqual(rc, 2)
        self.assertFalse(pf["can_flash"])

        # Missing stock hard fail
        rc, pf = self.rfctl("preflight", "boot_a", "custom_boot.img", "nonexistent.img")
        self.assertEqual(rc, 2)
        self.assertFalse(pf["can_flash"])

        # Unpatched boot warns about root loss
        rc, pf = self.rfctl("preflight", "boot_a", "unpatched_boot.img", "stock_boot_a.img")
        self.assertEqual(rc, 0)
        self.assertTrue(pf["can_flash"])
        self.assertTrue(any(c["id"] == "root_hint" and c["level"] == "warn" for c in pf["checks"]))

        # Clean standalone recovery passes with zero warnings!
        rc, pf = self.rfctl("preflight", "recovery", "twrp_recovery.img", "stock_recovery.img")
        self.assertEqual(rc, 0)
        self.assertTrue(pf["can_flash"])
        self.assertEqual(pf["warn_count"], 0)

    def test_04_security_validation_rejects_traversal_and_symlinks(self):
        rc, res = self.rfctl("inspect-image", "flash", "../config/config.env")
        self.assertNotEqual(rc, 0)
        self.assertFalse(res["ok"])

        rc, res = self.rfctl("browse-dir", "/etc")
        self.assertNotEqual(rc, 0)
        self.assertFalse(res["ok"])

        rc, res = self.rfctl("config-set", "MAX_BOOT_ATTEMPTS", "99")
        self.assertNotEqual(rc, 0)

        sym = self.mod / "flash" / "evil_sym.img"
        sym.symlink_to(self.mod / "module.prop")
        rc, pf = self.rfctl("preflight", "recovery", "evil_sym.img", "stock_recovery.img")
        self.assertEqual(rc, 2)
        self.assertFalse(pf["can_flash"])

    def test_05_boot_flash_deadman_rollback_and_anti_reboot_loop(self):
        # Flashing critical boot requires --force to acknowledge critical_boot warning
        rc, res = self.rfctl("flash", "boot_a", "custom_boot.img", "stock_boot_a.img")
        self.assertNotEqual(rc, 0)
        self.assertEqual(res["code"], "CONFIRM_WARNINGS")

        rc, res = self.rfctl("flash", "boot_a", "custom_boot.img", "stock_boot_a.img", "--force")
        self.assertEqual(rc, 0)
        self.assertTrue(res["verified"])
        self.assertEqual(res["mode"], "ARMED_BOOT")
        written = (self.by_name / "boot_a").read_bytes()[:len(self.custom_boot)]
        self.assertEqual(written, self.custom_boot)

        # Armed files must be protected from deletion
        rc, d = self.rfctl("delete-file", "stock", "stock_boot_a.img", "--force")
        self.assertNotEqual(rc, 0)
        self.assertEqual(d["code"], "ARMED_PROTECT")

        # Boot #1 (normal reboot reason): increments attempt 0->1, does NOT roll back
        self.rfctl("hook-post-fs-data", check_json=False)
        self.assertEqual((self.mod / "state" / "mode").read_text().strip(), "ARMED_BOOT")
        self.assertFalse(self.reboot_log.exists())

        # Boot #2 (previous boot never reached boot_completed!): dead-man rollback triggers!
        self.rfctl("hook-post-fs-data", check_json=False)
        self.assertEqual((self.mod / "state" / "mode").read_text().strip(), "ROLLED_BACK")
        restored = (self.by_name / "boot_a").read_bytes()[:len(self.stock_boot)]
        self.assertEqual(sha256_bytes(restored), sha256_bytes(self.stock_boot))
        self.assertEqual(len(self.reboot_log.read_text().strip().splitlines()), 1)

        # Next boot after ROLLED_BACK exits immediately (zero extra reboot!)
        self.rfctl("hook-post-fs-data", check_json=False)
        self.assertEqual(len(self.reboot_log.read_text().strip().splitlines()), 1)

        # Verify crash report saved cleanly with JSON escaping on quotes/backslashes
        rc, rps = self.rfctl("reports")
        self.assertEqual(len(rps["reports"]), 1)
        rid = rps["reports"][0]["id"]
        rc, detail = self.rfctl("report", rid)
        self.assertEqual(rc, 0)
        self.assertTrue(detail["summary"]["rollback_ok"])
        self.assertTrue(detail["summary"]["rollback_verified"])
        self.assertIn("quotes", detail["dmesg"])

        # Export report
        rc, exp = self.rfctl("export-report", rid)
        self.assertTrue(exp["ok"])
        self.assertTrue(Path(exp["path"]).exists())

    def test_06_pstore_panic_delta_triggers_instant_rollback(self):
        # Pre-existing benign pstore file before flash
        (self.pstore / "console-ramoops-0").write_text("old benign boot log\n")
        rc, res = self.rfctl("flash", "boot_a", "custom_boot.img", "stock_boot_a.img", "--force")
        self.assertEqual(rc, 0)

        # New panic file appears in pstore while bootreason stays generic "reboot"
        (self.pstore / "dmesg-ramoops-0").write_text(
            "Unable to handle kernel NULL pointer dereference\nKernel panic - not syncing\n"
        )
        self.rfctl("hook-post-fs-data", check_json=False)
        self.assertEqual((self.mod / "state" / "mode").read_text().strip(), "ROLLED_BACK")
        restored = (self.by_name / "boot_a").read_bytes()[:len(self.stock_boot)]
        self.assertEqual(restored, self.stock_boot)

        rc, rps = self.rfctl("reports")
        self.assertIn("pstore_panic", rps["reports"][0]["signals"])
        rc, detail = self.rfctl("report", rps["reports"][0]["id"])
        self.assertTrue(any(p["name"] == "dmesg-ramoops-0" for p in detail["pstore"]))

    def test_07_recovery_crash_restores_silently_without_reboot(self):
        rc, res = self.rfctl("flash", "recovery", "twrp_recovery.img", "stock_recovery.img")
        self.assertEqual(rc, 0)
        self.assertEqual(res["mode"], "ARMED_RECOVERY")
        self.assertEqual((self.by_name / "recovery").read_bytes()[:len(self.custom_recovery)], self.custom_recovery)

        # Crash marker written to /cache/recovery/last_log
        (self.reccache / "last_log").write_text("Starting recovery...\nSegmentation fault (core dumped)\n")
        self.rfctl("hook-post-fs-data", check_json=False)
        self.assertEqual((self.mod / "state" / "mode").read_text().strip(), "ROLLED_BACK")
        self.assertEqual((self.by_name / "recovery").read_bytes()[:len(self.stock_recovery)], self.stock_recovery)
        # MUST NOT reboot for standalone recovery!
        self.assertFalse(self.reboot_log.exists())

    def test_08_strict_recovery_guard_honors_clean_banner(self):
        rc, res = self.rfctl("config-set", "STRICT_RECOVERY_ROLLBACK", "1")
        self.assertEqual(rc, 0, res)
        self.assertEqual(res["config"]["STRICT_RECOVERY_ROLLBACK"], 1)
        rc, _ = self.rfctl("flash", "recovery", "twrp_recovery.img", "stock_recovery.img")
        self.assertEqual(rc, 0)

        # Clean TWRP banner -> stays ARMED_RECOVERY, NOT rolled back
        (self.reccache / "last_log").write_text("Welcome to TWRP 3.7.1\nMounted /data\n")
        self.rfctl("hook-post-fs-data", check_json=False)
        self.assertEqual((self.mod / "state" / "mode").read_text().strip(), "ARMED_RECOVERY")
        self.assertEqual((self.by_name / "recovery").read_bytes()[:len(self.custom_recovery)], self.custom_recovery)

        # Remove banner & flash again -> strict guard rolls back!
        (self.reccache / "last_log").unlink()
        rc, _ = self.rfctl("flash", "recovery", "twrp_recovery.img", "stock_recovery.img")
        self.assertEqual(rc, 0)
        self.rfctl("hook-post-fs-data", check_json=False)
        self.assertEqual((self.mod / "state" / "mode").read_text().strip(), "ROLLED_BACK")

    def test_09_watchdog_boot_completed_and_timeout(self):
        # Set short settle delay & test boot_completed verification
        rc, res = self.rfctl("config-set", "SETTLE_DELAY_SEC", "0")
        self.assertEqual(rc, 0, res)
        rc, res = self.rfctl("flash", "boot_a", "custom_boot.img", "stock_boot_a.img", "--force")
        self.assertEqual(rc, 0, res)
        self.set_props({"sys.boot_completed": "1", "ro.boot.bootreason": "reboot"})
        self.rfctl("hook-service", check_json=False)
        self.assertEqual((self.mod / "state" / "mode").read_text().strip(), "VERIFIED")

        # Now test live watchdog timeout rollback
        rc, res = self.rfctl("config-set", "WATCHDOG_TIMEOUT_SEC", "30")
        self.assertEqual(rc, 0, res)
        self.assertEqual(res["config"]["WATCHDOG_TIMEOUT_SEC"], 30)
        rc, res = self.rfctl("flash", "boot_a", "custom_boot.img", "stock_boot_a.img", "--force")
        self.assertEqual(rc, 0, res)
        fake_up = self.tmp / "uptime"
        fake_up.write_text("100.00 100.00\n")
        env = self.env.copy()
        env["RF_UPTIME_FILE"] = str(fake_up)
        self.set_props({"sys.boot_completed": "0", "init.svc.zygote": "running", "ro.boot.bootreason": "reboot"})
        proc = subprocess.Popen(["sh", str(self.mod / "bin" / "rfctl"), "hook-service"], env=env)
        try:
            subprocess.run(["sleep", "1.2"])
            fake_up.write_text("145.00 145.00\n")
            proc.wait(timeout=15)
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait()
        self.assertEqual((self.mod / "state" / "mode").read_text().strip(), "ROLLED_BACK")
        self.assertEqual((self.by_name / "boot_a").read_bytes()[:len(self.stock_boot)], self.stock_boot)

    def test_10_backup_import_selftest_and_history(self):
        rc, bk = self.rfctl("backup", "vendor_boot_a", "vb_backup.img")
        self.assertEqual(rc, 0)
        self.assertEqual(bk["image"]["format"], "vendor_boot_v4")

        # Duplicate blocked without --force
        rc, _ = self.rfctl("backup", "vendor_boot_a", "vb_backup.img")
        self.assertNotEqual(rc, 0)

        # Browse & import from mock /sdcard
        src_img = self.sdcard / "Download" / "picked.img"
        src_img.write_bytes(self.custom_recovery)
        rc, br = self.rfctl("browse-dir", str(self.sdcard / "Download"))
        self.assertTrue(any(e["name"] == "picked.img" for e in br["entries"]))
        rc, im = self.rfctl("import-file", "flash", str(src_img), "picked.img")
        self.assertEqual(rc, 0)
        self.assertEqual(im["image"]["format"], "boot_v2")

        rc, st = self.rfctl("selftest")
        self.assertEqual(rc, 0)
        self.assertTrue(st["tools"]["sha256sum"])

        rc, hist = self.rfctl("history")
        self.assertGreaterEqual(len(hist["events"]), 2)
        ev_types = {e["type"] for e in hist["events"]}
        self.assertTrue({"backup", "import"}.issubset(ev_types))


if __name__ == "__main__":
    unittest.main(verbosity=2)
