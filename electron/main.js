const fs = require("fs");
const path = require("path");
const os = require("os");

const logFile = path.join(os.tmpdir(), "nysa_desktop_debug.log");
function debugLog(msg) {
  try {
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${msg}\n`);
  } catch (e) {}
}

debugLog("==================================================");
debugLog("Process started - PID: " + process.pid + " argv: " + process.argv.join(" "));
debugLog("ELECTRON_RUN_AS_NODE: " + process.env.ELECTRON_RUN_AS_NODE);

process.on("uncaughtException", (err) => {
  debugLog("UNCAUGHT EXCEPTION: " + (err ? err.stack : "unknown error"));
});
process.on("unhandledRejection", (reason) => {
  debugLog("UNHANDLED REJECTION: " + reason);
});

const electron = require("electron");
debugLog("typeof require('electron'): " + typeof electron);

const http = require("http");
const { spawn, execSync } = require("child_process");

if (typeof electron === "string") {
  debugLog("Node mode detected. Re-launching via binary: " + electron);
  const cleanEnv = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (k.toUpperCase() !== "ELECTRON_RUN_AS_NODE") {
      cleanEnv[k] = v;
    }
  }
  const child = spawn(electron, [path.join(__dirname, "..")], {
    env: cleanEnv,
    stdio: "inherit",
    windowsHide: false,
  });
  child.on("exit", (code) => {
    debugLog("Re-spawned child exited with code: " + code);
    process.exit(code || 0);
  });
} else {
  debugLog("Native Electron runtime active. Initializing application window...");
  runElectronApp(electron);
}

function runElectronApp({ app, BrowserWindow, shell, session }) {
  let mainWindow = null;
  let backendProcess = null;

  const BACKEND_PORT = 5000;
  const DEV_FRONTEND_URL = "http://localhost:5173";
  const BACKEND_URL = `http://localhost:${BACKEND_PORT}`;

  function getBackendDir() {
    if (app.isPackaged) {
      return path.join(process.resourcesPath, "backend");
    }
    return path.join(__dirname, "..", "backend");
  }

  function getFrontendDist() {
    if (app.isPackaged) {
      return path.join(process.resourcesPath, "frontend", "dist");
    }
    return path.join(__dirname, "..", "frontend", "dist");
  }

  function checkServerReady(url, pathUrl = "/api/health", timeoutMs = 20000) {
    const startTime = Date.now();
    return new Promise((resolve) => {
      function tryPing() {
        http
          .get(`${url}${pathUrl}`, (res) => {
            if (res.statusCode >= 200 && res.statusCode < 400) {
              resolve(true);
            } else {
              retry();
            }
          })
          .on("error", () => {
            retry();
          });
      }

      function retry() {
        if (Date.now() - startTime > timeoutMs) {
          resolve(false);
        } else {
          setTimeout(tryPing, 350);
        }
      }

      tryPing();
    });
  }

  function startBackend() {
    const backendDir = getBackendDir();
    const serverScript = path.join(backendDir, "server.js");
    const frontendDist = getFrontendDist();

    debugLog("Starting embedded backend: " + serverScript);
    debugLog("Using backend cwd: " + backendDir);
    debugLog("Using frontendDist: " + frontendDist);

    const env = {
      ...process.env,
      PORT: BACKEND_PORT.toString(),
      FRONTEND_DIST: frontendDist,
      ELECTRON_RUN_AS_NODE: "1",
    };

    backendProcess = spawn(process.execPath, [serverScript], {
      cwd: backendDir,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    if (backendProcess.stdout) {
      backendProcess.stdout.on("data", (data) => {
        debugLog("[Backend stdout]: " + data.toString().trim());
      });
    }

    if (backendProcess.stderr) {
      backendProcess.stderr.on("data", (data) => {
        debugLog("[Backend stderr]: " + data.toString().trim());
      });
    }

    backendProcess.on("error", (err) => {
      debugLog("Backend process spawn error: " + err);
    });

    backendProcess.on("exit", (code, signal) => {
      debugLog(`Backend process exited with code=${code}, signal=${signal}`);
    });
  }

  async function createWindow() {
    debugLog("Creating main application window...");
    let iconPath;
    if (app.isPackaged) {
      iconPath = path.join(process.resourcesPath, "frontend", "public", "favicon.ico");
    } else {
      iconPath = path.join(__dirname, "..", "frontend", "public", "favicon.ico");
    }

    mainWindow = new BrowserWindow({
      width: 1280,
      height: 760,
      minWidth: 960,
      minHeight: 650,
      title: "Nysa Biomed Pvt. Ltd. — Controlled BMR/BPR Document System",
      backgroundColor: "#F8FAFC",
      autoHideMenuBar: true,
      icon: fs.existsSync(iconPath) ? iconPath : undefined,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    });

    mainWindow.removeMenu();
    mainWindow.maximize();

    // Auto-retry if initial localhost connection takes a second to accept connections
    mainWindow.webContents.on("did-fail-load", (event, errorCode, errorDescription, validatedURL) => {
      debugLog(`[WebView] did-fail-load: code=${errorCode}, desc=${errorDescription}, url=${validatedURL}`);
      if (errorCode === -102 || errorCode === -105 || errorCode === -106 || errorCode === -300) {
        debugLog("[WebView] Connection not ready yet, retrying in 1s...");
        setTimeout(() => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.loadURL(validatedURL);
          }
        }, 1000);
      }
    });

    mainWindow.webContents.on("did-finish-load", () => {
      debugLog("[WebView] Page loaded successfully!");
      try {
        mainWindow.webContents.setZoomFactor(0.9);
      } catch (e) {}
    });

    // Intercept external links: Gmail web compose, Outlook web compose, mailto, etc.
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      debugLog("Window open requested: " + url);
      if (
        url.startsWith("mailto:") ||
        url.includes("mail.google.com") ||
        url.includes("outlook.office.com") ||
        url.includes("outlook.live.com") ||
        !url.startsWith("http://localhost")
      ) {
        shell.openExternal(url);
        return { action: "deny" };
      }
      return { action: "allow" };
    });

    mainWindow.webContents.on("will-navigate", (event, url) => {
      debugLog("Navigation requested: " + url);
      if (
        url.startsWith("mailto:") ||
        url.includes("mail.google.com") ||
        url.includes("outlook.office.com") ||
        url.includes("outlook.live.com") ||
        !url.startsWith("http://localhost")
      ) {
        event.preventDefault();
        shell.openExternal(url);
      }
    });

    // Dual-mode detection: If Vite dev server is running on 5173, use it (instant HMR).
    // In production or when Vite is not running, use backend on 5000 (serves frontend/dist).
    let targetUrl = BACKEND_URL;
    if (!app.isPackaged) {
      const isDevFrontendRunning = await checkServerReady(DEV_FRONTEND_URL, "/", 800);
      if (isDevFrontendRunning) {
        targetUrl = DEV_FRONTEND_URL;
      }
    }

    debugLog("Loading URL into mainWindow: " + targetUrl);
    mainWindow.loadURL(targetUrl);

    mainWindow.on("closed", () => {
      debugLog("MainWindow closed");
      mainWindow = null;
    });
  }

  app.whenReady().then(async () => {
    debugLog("app.whenReady() fired");

    // Auto-save downloaded PDFs directly into Windows Downloads folder and reveal for easy Gmail drag-and-drop
    session.defaultSession.on("will-download", (event, item) => {
      try {
        const downloadsDir = app.getPath("downloads");
        const savePath = path.join(downloadsDir, item.getFilename());
        item.setSavePath(savePath);
        item.once("done", (e, state) => {
          if (state === "completed") {
            debugLog("Downloaded edited PDF to: " + savePath);
            shell.showItemInFolder(savePath);
          }
        });
      } catch (err) {
        debugLog("Download handler warning: " + err.message);
      }
    });
    const isBackendRunning = await checkServerReady(BACKEND_URL, "/api/health", 1500);
    if (!isBackendRunning) {
      debugLog("Backend is not running. Launching embedded backend via Electron...");
      startBackend();
      const ready = await checkServerReady(BACKEND_URL, "/api/health", 20000);
      debugLog("Backend readiness check result: " + ready);
    } else {
      debugLog("Backend is already running on port " + BACKEND_PORT);
    }

    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    debugLog("window-all-closed fired");
    if (backendProcess && backendProcess.pid) {
      try {
        if (process.platform === "win32") {
          execSync(`taskkill /pid ${backendProcess.pid} /T /F`, { stdio: "ignore" });
        } else {
          backendProcess.kill();
        }
      } catch (e) {}
    }
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
