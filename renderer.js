import QrScanner from "./node_modules/qr-scanner/qr-scanner.min.js";

const body = document.body;
const video = document.querySelector("#qrVideo");
const overlay = document.querySelector("#overlay");
const viewerFrame = document.querySelector(".viewer-frame");
const cameraSelect = document.querySelector("#cameraSelect");
const startButton = document.querySelector("#startButton");
const stopButton = document.querySelector("#stopButton");
const themeToggle = document.querySelector("#themeToggle");
const scanTabButton = document.querySelector("#scanTabButton");
const imageTabButton = document.querySelector("#imageTabButton");
const generateTabButton = document.querySelector("#generateTabButton");
const scanView = document.querySelector("#scanView");
const imageView = document.querySelector("#imageView");
const generateView = document.querySelector("#generateView");
const quickImageButton = document.querySelector("#quickImageButton");
const imageInput = document.querySelector("#imageInput");
const pickImageButton = document.querySelector("#pickImageButton");
const imageDropzone = document.querySelector("#imageDropzone");
const imagePreview = document.querySelector("#imagePreview");
const imagePreviewPlaceholder = document.querySelector("#imagePreviewPlaceholder");
const permissionStatus = document.querySelector("#permissionStatus");
const resultType = document.querySelector("#resultType");
const resultText = document.querySelector("#resultText");
const scanHint = document.querySelector("#scanHint");
const openButton = document.querySelector("#openButton");
const copyButton = document.querySelector("#copyButton");
const connectWifiButton = document.querySelector("#connectWifiButton");
const copyPasswordButton = document.querySelector("#copyPasswordButton");
const wifiCard = document.querySelector("#wifiCard");
const wifiSsid = document.querySelector("#wifiSsid");
const wifiSecurity = document.querySelector("#wifiSecurity");
const wifiPassword = document.querySelector("#wifiPassword");
const imageResultType = document.querySelector("#imageResultType");
const imageResultText = document.querySelector("#imageResultText");
const imageOpenButton = document.querySelector("#imageOpenButton");
const imageCopyButton = document.querySelector("#imageCopyButton");
const imageConnectWifiButton = document.querySelector("#imageConnectWifiButton");
const imageCopyPasswordButton = document.querySelector("#imageCopyPasswordButton");
const imageWifiCard = document.querySelector("#imageWifiCard");
const imageWifiSsid = document.querySelector("#imageWifiSsid");
const imageWifiSecurity = document.querySelector("#imageWifiSecurity");
const imageWifiPassword = document.querySelector("#imageWifiPassword");
const qrTextInput = document.querySelector("#qrTextInput");
const generateQrButton = document.querySelector("#generateQrButton");
const downloadQrButton = document.querySelector("#downloadQrButton");
const generatedQrImage = document.querySelector("#generatedQrImage");
const generatedQrPlaceholder = document.querySelector("#generatedQrPlaceholder");

let qrScanner;
let currentResult = "";
let currentUrl = "";
let currentWifi = null;
let isScanning = false;
let lastAutoOpenedUrl = "";
let lastAutoOpenedAt = 0;
let detectionFxTimeout;
let generatedQrDataUrl = "";
let imagePreviewUrl = "";
let activeView = "scan";
let viewAnimationToken = 0;

const resultPanels = [
  {
    type: resultType,
    text: resultText,
    open: openButton,
    copy: copyButton,
    connectWifi: connectWifiButton,
    copyPassword: copyPasswordButton,
    wifiCard,
    wifiSsid,
    wifiSecurity,
    wifiPassword,
  },
  {
    type: imageResultType,
    text: imageResultText,
    open: imageOpenButton,
    copy: imageCopyButton,
    connectWifi: imageConnectWifiButton,
    copyPassword: imageCopyPasswordButton,
    wifiCard: imageWifiCard,
    wifiSsid: imageWifiSsid,
    wifiSecurity: imageWifiSecurity,
    wifiPassword: imageWifiPassword,
  },
];

const AUTO_OPEN_COOLDOWN_MS = 4000;
const THEME_STORAGE_KEY = "qrscanner-theme";
const VIEW_STORAGE_KEY = "qrscanner-view";

QrScanner.WORKER_PATH = "./node_modules/qr-scanner/qr-scanner-worker.min.js";

function updateStatus(message) {
  permissionStatus.textContent = message;
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isLikelyUrl(value) {
  return /^https?:\/\/\S+$/i.test(value);
}

function setTheme(theme) {
  const nextTheme = theme === "dark" ? "dark" : "light";
  body.dataset.theme = nextTheme;
  themeToggle.textContent = nextTheme === "dark" ? "Modo claro" : "Modo oscuro";
  localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
}

function loadTheme() {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  setTheme(savedTheme || "light");
}

async function setActiveView(view, { immediate = false } = {}) {
  const nextView = ["scan", "image", "generate"].includes(view) ? view : "scan";

  if (nextView === activeView && !immediate) {
    return;
  }

  const currentPanel = activeView === "generate" ? generateView : activeView === "image" ? imageView : scanView;
  const nextPanel = nextView === "generate" ? generateView : nextView === "image" ? imageView : scanView;
  const isGenerateView = nextView === "generate";
  const isImageView = nextView === "image";
  const token = ++viewAnimationToken;

  localStorage.setItem(VIEW_STORAGE_KEY, nextView);
  scanTabButton.classList.toggle("is-active", nextView === "scan");
  imageTabButton.classList.toggle("is-active", isImageView);
  generateTabButton.classList.toggle("is-active", isGenerateView);

  if (immediate || currentPanel === nextPanel) {
    scanView.classList.toggle("hidden", nextView !== "scan");
    imageView.classList.toggle("hidden", !isImageView);
    generateView.classList.toggle("hidden", !isGenerateView);
    activeView = nextView;
    return;
  }

  currentPanel.classList.remove("is-entering");
  currentPanel.classList.add("is-leaving");

  await new Promise((resolve) => window.setTimeout(resolve, 180));
  if (token !== viewAnimationToken) {
    return;
  }

  currentPanel.classList.add("hidden");
  currentPanel.classList.remove("is-leaving");
  nextPanel.classList.remove("hidden", "is-leaving");
  nextPanel.classList.add("is-entering");

  requestAnimationFrame(() => {
    window.setTimeout(() => {
      nextPanel.classList.remove("is-entering");
    }, 320);
  });

  activeView = nextView;
}

function triggerDetectionFx() {
  window.clearTimeout(detectionFxTimeout);
  viewerFrame.classList.add("is-detected");
  detectionFxTimeout = window.setTimeout(() => {
    viewerFrame.classList.remove("is-detected");
  }, 1400);
}

function updateGeneratedQrPreview(dataUrl = "") {
  generatedQrDataUrl = dataUrl;
  generatedQrImage.src = dataUrl;
  generatedQrImage.classList.toggle("hidden", !dataUrl);
  generatedQrPlaceholder.classList.toggle("hidden", Boolean(dataUrl));
}

function updateImagePreview(file) {
  if (imagePreviewUrl) {
    URL.revokeObjectURL(imagePreviewUrl);
    imagePreviewUrl = "";
  }

  if (!file) {
    imagePreview.removeAttribute("src");
    imagePreview.classList.add("hidden");
    imagePreviewPlaceholder.classList.remove("hidden");
    return;
  }

  imagePreviewUrl = URL.createObjectURL(file);
  imagePreview.src = imagePreviewUrl;
  imagePreview.classList.remove("hidden");
  imagePreviewPlaceholder.classList.add("hidden");
}

function parseWifiPayload(payload) {
  if (!payload.startsWith("WIFI:")) {
    return null;
  }

  const body = payload.slice(5);
  const fields = body.split(/(?<!\\);/g);
  const wifi = {
    ssid: "",
    password: "",
    security: "",
  };

  for (const field of fields) {
    if (!field) {
      continue;
    }

    const separatorIndex = field.indexOf(":");
    if (separatorIndex === -1) {
      continue;
    }

    const key = field.slice(0, separatorIndex);
    const value = field.slice(separatorIndex + 1).replace(/\\([;,:\\])/g, "$1");

    if (key === "S") {
      wifi.ssid = value;
    }

    if (key === "P") {
      wifi.password = value;
    }

    if (key === "T") {
      wifi.security = value;
    }
  }

  return wifi;
}

async function autoOpenUrlIfNeeded(url) {
  const now = Date.now();
  const isSameRecentUrl = url === lastAutoOpenedUrl && now - lastAutoOpenedAt < AUTO_OPEN_COOLDOWN_MS;

  if (!url || isSameRecentUrl) {
    return;
  }

  lastAutoOpenedUrl = url;
  lastAutoOpenedAt = now;
  await window.desktopAPI.openExternal(url);
}

async function renderResult(rawValue, sourceLabel = "QR detectado") {
  const value = normalizeText(rawValue);

  currentResult = value;
  currentUrl = isLikelyUrl(value) ? value : "";
  currentWifi = parseWifiPayload(value);

  for (const panel of resultPanels) {
    panel.text.textContent = value || "No se ha podido leer contenido útil.";
    panel.type.textContent = sourceLabel;
    panel.open.classList.toggle("hidden", !currentUrl);
    panel.connectWifi.classList.toggle("hidden", !currentWifi?.ssid);
    panel.copyPassword.classList.toggle("hidden", !currentWifi?.password);

    if (currentWifi) {
      panel.wifiCard.classList.remove("hidden");
      panel.wifiSsid.textContent = currentWifi.ssid || "-";
      panel.wifiSecurity.textContent = currentWifi.security || "Sin definir";
      panel.wifiPassword.textContent = currentWifi.password || "-";
      panel.type.textContent = "Wi-Fi";
    } else if (currentUrl) {
      panel.wifiCard.classList.add("hidden");
      panel.type.textContent = "Enlace web";
    } else {
      panel.wifiCard.classList.add("hidden");
    }
  }

  if (currentUrl) {
    await autoOpenUrlIfNeeded(currentUrl);
  }
}

async function populateCameras(requestLabels = false) {
  const cameras = await QrScanner.listCameras(requestLabels);
  const previousValue = cameraSelect.value;
  cameraSelect.innerHTML = "";

  if (cameras.length === 0) {
    const option = document.createElement("option");
    option.textContent = "No se detectaron cámaras";
    cameraSelect.append(option);
    cameraSelect.disabled = true;
    startButton.disabled = true;
    return;
  }

  cameraSelect.disabled = false;
  startButton.disabled = false;

  cameras.forEach((camera, index) => {
    const option = document.createElement("option");
    option.value = camera.id;
    option.textContent = camera.label || `Cámara ${index + 1}`;
    option.selected = camera.id === previousValue || (!previousValue && index === 0);
    cameraSelect.append(option);
  });
}

async function ensureScanner() {
  if (qrScanner) {
    return qrScanner;
  }

  qrScanner = new QrScanner(
    video,
    async (result) => {
      triggerDetectionFx();
      await renderResult(result.data, "Cámara");
      if (isLikelyUrl(result.data)) {
        updateStatus("Enlace detectado y abierto automáticamente.");
        scanHint.textContent = "La web se abrió en tu navegador predeterminado.";
      } else {
        updateStatus("Código QR detectado correctamente.");
        scanHint.textContent = "Puedes seguir escaneando o detener la cámara.";
      }
    },
    {
      preferredCamera: "environment",
      highlightScanRegion: false,
      highlightCodeOutline: true,
      overlay,
      returnDetailedScanResult: true,
      maxScansPerSecond: 12,
      onDecodeError: () => {},
    },
  );

  return qrScanner;
}

async function startScanning() {
  try {
    const scanner = await ensureScanner();
    const selectedCamera = cameraSelect.value;

    if (selectedCamera) {
      await scanner.setCamera(selectedCamera);
    }

    await scanner.start();
    isScanning = true;
    await populateCameras(true);
    updateStatus("Escaneando con la cámara activa.");
    scanHint.textContent = "Apunta el QR dentro del recuadro para leerlo.";
  } catch (error) {
    isScanning = false;
    updateStatus("No se pudo iniciar la cámara.");
    scanHint.textContent = error?.message || "Revisa permisos o si otra app está usando la webcam.";
  }
}

function stopScanning() {
  if (!qrScanner) {
    return;
  }

  qrScanner.stop();
  isScanning = false;
  updateStatus("Cámara detenida.");
  scanHint.textContent = "Puedes volver a iniciarla cuando quieras.";
}

async function scanImageFile(file) {
  if (!file) {
    return;
  }

  updateImagePreview(file);

  try {
    const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
    triggerDetectionFx();
    await renderResult(result.data, "Imagen");
    if (isLikelyUrl(result.data)) {
      updateStatus("Enlace detectado y abierto automáticamente.");
      scanHint.textContent = "La web se abrió en tu navegador predeterminado.";
    } else {
      updateStatus("QR leído desde imagen.");
      scanHint.textContent = "La lectura desde archivo se ha completado.";
    }
  } catch (_error) {
    renderResult("", "Sin lectura");
    updateStatus("No se encontró ningún QR en la imagen.");
    scanHint.textContent = "Prueba con una imagen más nítida o mejor iluminada.";
  } finally {
    imageInput.value = "";
  }
}

async function generateQrFromInput() {
  const value = normalizeText(qrTextInput.value);

  if (!value) {
    updateStatus("Escribe algo para generar el código QR.");
    return;
  }

  const response = await window.desktopAPI.generateQr(value);
  if (!response?.ok || !response.dataUrl) {
    updateStatus("No se pudo generar el código QR.");
    scanHint.textContent = response?.error || "Prueba con otro texto o enlace.";
    return;
  }

  updateGeneratedQrPreview(response.dataUrl);
  updateStatus("Código QR generado correctamente.");
  scanHint.textContent = "Ya puedes descargarlo como imagen PNG.";
}

function downloadGeneratedQr() {
  if (!generatedQrDataUrl) {
    updateStatus("Primero genera un código QR.");
    return;
  }

  const link = document.createElement("a");
  link.href = generatedQrDataUrl;
  link.download = "qr-generado.png";
  link.click();
}

function requestImagePick() {
  imageInput.click();
}

async function copyValue(value, successMessage) {
  if (!value) {
    return;
  }

  await window.desktopAPI.copyText(value);
  updateStatus(successMessage);
}

cameraSelect.addEventListener("change", async () => {
  if (!qrScanner || !isScanning || !cameraSelect.value) {
    return;
  }

  await qrScanner.setCamera(cameraSelect.value);
  updateStatus("Cámara cambiada.");
});

startButton.addEventListener("click", startScanning);
stopButton.addEventListener("click", stopScanning);
themeToggle.addEventListener("click", () => {
  setTheme(body.dataset.theme === "dark" ? "light" : "dark");
});
scanTabButton.addEventListener("click", () => {
  setActiveView("scan");
});
generateTabButton.addEventListener("click", () => {
  setActiveView("generate");
});
quickImageButton.addEventListener("click", () => {
  setActiveView("image");
});
imageTabButton.addEventListener("click", () => {
  setActiveView("image");
});
pickImageButton.addEventListener("click", requestImagePick);
generateQrButton.addEventListener("click", generateQrFromInput);
downloadQrButton.addEventListener("click", downloadGeneratedQr);

imageInput.addEventListener("change", async (event) => {
  const [file] = event.target.files || [];
  await scanImageFile(file);
});

imageDropzone.addEventListener("click", (event) => {
  if (event.target === imageInput) {
    return;
  }

  requestImagePick();
});

imageDropzone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    requestImagePick();
  }
});

imageDropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  imageDropzone.classList.add("is-dragging");
});

imageDropzone.addEventListener("dragleave", () => {
  imageDropzone.classList.remove("is-dragging");
});

imageDropzone.addEventListener("drop", async (event) => {
  event.preventDefault();
  imageDropzone.classList.remove("is-dragging");
  const [file] = event.dataTransfer?.files || [];
  await scanImageFile(file);
});

openButton.addEventListener("click", async () => {
  if (!currentUrl) {
    return;
  }

  await window.desktopAPI.openExternal(currentUrl);
  updateStatus("Enlace abierto en tu navegador.");
});

connectWifiButton.addEventListener("click", async () => {
  if (!currentWifi?.ssid) {
    return;
  }

  const response = await window.desktopAPI.connectWifi(currentWifi);

  if (response?.ok) {
    updateStatus(`Conectando a la red ${currentWifi.ssid}...`);
    scanHint.textContent = "Windows está intentando enlazarse a la red Wi‑Fi.";
    return;
  }

  updateStatus("No se pudo conectar al Wi‑Fi.");
  scanHint.textContent = response?.error || "Revisa la contraseña o la compatibilidad de seguridad.";
});

copyButton.addEventListener("click", async () => {
  await copyValue(currentResult, "Contenido copiado al portapapeles.");
});

imageCopyButton.addEventListener("click", async () => {
  await copyValue(currentResult, "Contenido copiado al portapapeles.");
});

copyPasswordButton.addEventListener("click", async () => {
  await copyValue(currentWifi?.password || "", "Contraseña copiada al portapapeles.");
});

imageCopyPasswordButton.addEventListener("click", async () => {
  await copyValue(currentWifi?.password || "", "Contraseña copiada al portapapeles.");
});

imageOpenButton.addEventListener("click", async () => {
  if (!currentUrl) {
    return;
  }

  await window.desktopAPI.openExternal(currentUrl);
  updateStatus("Enlace abierto en tu navegador.");
});

imageConnectWifiButton.addEventListener("click", async () => {
  if (!currentWifi?.ssid) {
    return;
  }

  const response = await window.desktopAPI.connectWifi(currentWifi);

  if (response?.ok) {
    updateStatus(`Conectando a la red ${currentWifi.ssid}...`);
    return;
  }

  updateStatus("No se pudo conectar al Wi‑Fi.");
});

window.addEventListener("beforeunload", () => {
  if (qrScanner) {
    qrScanner.destroy();
  }

  if (imagePreviewUrl) {
    URL.revokeObjectURL(imagePreviewUrl);
  }
});

async function init() {
  loadTheme();
  await setActiveView(localStorage.getItem(VIEW_STORAGE_KEY) || "scan", { immediate: true });
  renderResult("", "Sin lectura");
  updateGeneratedQrPreview("");
  updateImagePreview(null);

  const hasCamera = await QrScanner.hasCamera();
  if (!hasCamera) {
    updateStatus("No hay cámara disponible en este equipo.");
    startButton.disabled = true;
    cameraSelect.disabled = true;
    scanHint.textContent = "Aun así puedes escanear desde una imagen local.";
    return;
  }

  await populateCameras(false);
  updateStatus("Equipo listo para escanear.");
}

init().catch((error) => {
  updateStatus("Hubo un problema al cargar la aplicación.");
  scanHint.textContent = error?.message || "Reinicia la app e inténtalo de nuevo.";
});
