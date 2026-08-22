const { app, BrowserWindow, ipcMain, shell, clipboard } = require("electron");
const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");
const QRCode = require("qrcode");

const execFileAsync = promisify(execFile);

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildWifiProfileXml({ ssid, password, authentication, encryption }) {
  const escapedSsid = escapeXml(ssid);
  const escapedPassword = escapeXml(password || "");

  if (authentication === "open" && encryption === "none") {
    return `<?xml version="1.0"?>
<WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1">
  <name>${escapedSsid}</name>
  <SSIDConfig>
    <SSID>
      <name>${escapedSsid}</name>
    </SSID>
  </SSIDConfig>
  <connectionType>ESS</connectionType>
  <connectionMode>auto</connectionMode>
  <MSM>
    <security>
      <authEncryption>
        <authentication>open</authentication>
        <encryption>none</encryption>
        <useOneX>false</useOneX>
      </authEncryption>
    </security>
  </MSM>
</WLANProfile>`;
  }

  if (encryption === "WEP") {
    return `<?xml version="1.0"?>
<WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1">
  <name>${escapedSsid}</name>
  <SSIDConfig>
    <SSID>
      <name>${escapedSsid}</name>
    </SSID>
  </SSIDConfig>
  <connectionType>ESS</connectionType>
  <connectionMode>auto</connectionMode>
  <MSM>
    <security>
      <authEncryption>
        <authentication>${authentication}</authentication>
        <encryption>${encryption}</encryption>
        <useOneX>false</useOneX>
      </authEncryption>
      <sharedKey>
        <keyType>networkKey</keyType>
        <protected>false</protected>
        <keyMaterial>${escapedPassword}</keyMaterial>
      </sharedKey>
    </security>
  </MSM>
</WLANProfile>`;
  }

  return `<?xml version="1.0"?>
<WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1">
  <name>${escapedSsid}</name>
  <SSIDConfig>
    <SSID>
      <name>${escapedSsid}</name>
    </SSID>
  </SSIDConfig>
  <connectionType>ESS</connectionType>
  <connectionMode>auto</connectionMode>
  <MSM>
    <security>
      <authEncryption>
        <authentication>${authentication}</authentication>
        <encryption>AES</encryption>
        <useOneX>false</useOneX>
      </authEncryption>
      <sharedKey>
        <keyType>passPhrase</keyType>
        <protected>false</protected>
        <keyMaterial>${escapedPassword}</keyMaterial>
      </sharedKey>
    </security>
  </MSM>
</WLANProfile>`;
}

function getWifiProfileVariants(wifi) {
  const upperSecurity = String(wifi.security || "").toUpperCase();

  if (!upperSecurity || upperSecurity === "NOPASS") {
    return [
      { authentication: "open", encryption: "none", label: "Abierta" },
    ];
  }

  if (upperSecurity === "WEP") {
    return [
      { authentication: "open", encryption: "WEP", label: "WEP" },
    ];
  }

  if (upperSecurity.includes("WPA3")) {
    return [
      { authentication: "WPA3SAE", encryption: "AES", label: "WPA3" },
      { authentication: "WPA2PSK", encryption: "AES", label: "WPA2 compatible" },
    ];
  }

  if (upperSecurity.includes("WPA2")) {
    return [
      { authentication: "WPA2PSK", encryption: "AES", label: "WPA2 AES" },
      { authentication: "WPA2PSK", encryption: "TKIP", label: "WPA2 TKIP" },
      { authentication: "WPAPSK", encryption: "TKIP", label: "WPA legado" },
    ];
  }

  if (upperSecurity.includes("WPA")) {
    return [
      { authentication: "WPAPSK", encryption: "TKIP", label: "WPA TKIP" },
      { authentication: "WPAPSK", encryption: "AES", label: "WPA AES" },
      { authentication: "WPA2PSK", encryption: "AES", label: "WPA2 AES" },
    ];
  }

  return [
    { authentication: "WPA2PSK", encryption: "AES", label: "Automático WPA2" },
    { authentication: "WPAPSK", encryption: "TKIP", label: "Automático WPA" },
  ];
}

function formatCommandError(error) {
  return [
    error?.stdout?.trim(),
    error?.stderr?.trim(),
    error?.message?.trim(),
  ]
    .filter(Boolean)
    .join("\n");
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1120,
    height: 860,
    minWidth: 920,
    minHeight: 720,
    backgroundColor: "#f4f1ea",
    title: "QR Scanner",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  window.loadFile("index.html");
}

ipcMain.handle("open-external", async (_event, url) => {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) {
    return { ok: false, error: "URL no valida" };
  }

  await shell.openExternal(url);
  return { ok: true };
});

ipcMain.handle("copy-text", (_event, value) => {
  clipboard.writeText(typeof value === "string" ? value : "");
  return { ok: true };
});

ipcMain.handle("generate-qr", async (_event, value) => {
  if (typeof value !== "string" || !value.trim()) {
    return { ok: false, error: "Introduce un enlace o texto para generar el QR." };
  }

  try {
    const dataUrl = await QRCode.toDataURL(value.trim(), {
      errorCorrectionLevel: "H",
      margin: 1,
      width: 720,
      color: {
        dark: "#0b1320",
        light: "#ffffff",
      },
    });

    return { ok: true, dataUrl };
  } catch (error) {
    return {
      ok: false,
      error: error?.message || "No se pudo generar el código QR.",
    };
  }
});

ipcMain.handle("connect-wifi", async (_event, wifi) => {
  if (process.platform !== "win32") {
    return { ok: false, error: "La conexión automática solo está disponible en Windows." };
  }

  if (!wifi || typeof wifi.ssid !== "string" || !wifi.ssid.trim()) {
    return { ok: false, error: "Falta el nombre de la red Wi‑Fi." };
  }

  let tempFilePath = "";
  let lastError = "";
  const wifiName = wifi.ssid.trim();
  const variants = getWifiProfileVariants(wifi);

  try {
    await execFileAsync("netsh", ["wlan", "delete", "profile", `name=${wifiName}`]).catch(() => {});

    for (const variant of variants) {
      tempFilePath = path.join(os.tmpdir(), `qrscanner-${Date.now()}.xml`);
      const profileXml = buildWifiProfileXml({
        ...wifi,
        ssid: wifiName,
        authentication: variant.authentication,
        encryption: variant.encryption,
      });

      await fs.writeFile(tempFilePath, profileXml, "utf8");

      try {
        await execFileAsync("netsh", ["wlan", "add", "profile", `filename=${tempFilePath}`, "user=current"]);
        await execFileAsync("netsh", ["wlan", "connect", `name=${wifiName}`]);
        return { ok: true };
      } catch (error) {
        lastError = `${variant.label}: ${formatCommandError(error)}`;
      } finally {
        await fs.unlink(tempFilePath).catch(() => {});
        tempFilePath = "";
      }
    }

    return {
      ok: false,
      error: lastError || "Windows no aceptó el perfil Wi‑Fi generado.",
    };
  } catch (error) {
    return {
      ok: false,
      error: formatCommandError(error) || "No se pudo conectar a la red Wi‑Fi.",
    };
  } finally {
    if (tempFilePath) {
      await fs.unlink(tempFilePath).catch(() => {});
    }
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
