/* Recovery Flasher — KernelSU / APatch / MMRL WebUI Bridge */
(function () {
  "use strict";

  const RFCTL_PATH = "/data/adb/modules/recovery_flasher/bin/rfctl";
  const hasKsu = typeof window.ksu !== "undefined" && typeof window.ksu.exec === "function";

  let cbCounter = 0;

  function shellQuote(arg) {
    return "'" + String(arg == null ? "" : arg).replace(/'/g, "'\\''") + "'";
  }

  function rawExec(command, timeoutMs) {
    return new Promise((resolve, reject) => {
      const cbName = "__rf_cb_" + Date.now() + "_" + (++cbCounter);
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        delete window[cbName];
        reject(new Error("Command timed out after " + Math.round(timeoutMs / 1000) + "s"));
      }, timeoutMs || 45000);

      window[cbName] = function (errno, stdout, stderr) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        delete window[cbName];
        resolve({ errno: Number(errno), stdout: stdout || "", stderr: stderr || "" });
      };

      try {
        window.ksu.exec(command, JSON.stringify({ cwd: "/data/adb/modules/recovery_flasher" }), cbName);
      } catch (err) {
        done = true;
        clearTimeout(timer);
        delete window[cbName];
        reject(err);
      }
    });
  }

  window.RFBridge = {
    isPreview: !hasKsu,
    rfctlPath: RFCTL_PATH,

    toast(msg) {
      if (hasKsu && typeof window.ksu.toast === "function") {
        try { window.ksu.toast(String(msg)); } catch (_) {}
      }
    },

    async call(cmd, args, timeoutMs) {
      const safeArgs = Array.isArray(args) ? args : [];
      if (!hasKsu) {
        return window.RFMock.exec(cmd, safeArgs);
      }
      const fullCmd = ["/system/bin/sh", shellQuote(RFCTL_PATH), shellQuote(cmd)]
        .concat(safeArgs.map(shellQuote))
        .join(" ");

      const res = await rawExec(fullCmd, timeoutMs || 60000);
      const rawOut = (res.stdout || "").trim();
      let parsed = null;
      if (rawOut) {
        try {
          parsed = JSON.parse(rawOut);
        } catch (parseErr) {
          // Try extracting last JSON line if any tool leaked chatter to stdout
          const lines = rawOut.split(/\r?\n/).reverse();
          for (const line of lines) {
            if (line.trim().startsWith("{")) {
              try { parsed = JSON.parse(line.trim()); break; } catch (_) {}
            }
          }
        }
      }
      if (!parsed) {
        throw new Error(res.stderr || rawOut || ("rfctl exited with code " + res.errno));
      }
      return parsed;
    }
  };
})();
