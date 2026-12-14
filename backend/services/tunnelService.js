import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let tunnelProcess = null;
let publicTunnelUrl = null;
let tunnelStatus = "idle"; // idle | starting | ready | error
let lastError = null;

function getCloudflaredBinary() {
  const localBin = path.join(__dirname, "../bin/cloudflared.exe");
  if (fs.existsSync(localBin)) {
    return localBin;
  }
  return "cloudflared";
}

export function startCloudflareTunnel(port = 5000) {
  if (tunnelProcess && (tunnelStatus === "starting" || tunnelStatus === "ready")) {
    return;
  }

  const binary = getCloudflaredBinary();
  tunnelStatus = "starting";
  publicTunnelUrl = null;
  lastError = null;

  try {
    tunnelProcess = spawn(
      binary,
      ["tunnel", "--url", `http://localhost:${port}`, "--no-autoupdate"],
      {
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      }
    );

    const handleOutput = (chunk) => {
      const text = chunk.toString("utf8");
      const match = text.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/i);
      if (match && match[0]) {
        publicTunnelUrl = match[0];
        tunnelStatus = "ready";
        console.log(`🌐 Cloudflare Public Tunnel Active: ${publicTunnelUrl}`);
      }
    };

    if (tunnelProcess.stdout) tunnelProcess.stdout.on("data", handleOutput);
    if (tunnelProcess.stderr) tunnelProcess.stderr.on("data", handleOutput);

    tunnelProcess.on("error", (err) => {
      console.error("Cloudflare Tunnel failed to start:", err.message);
      tunnelStatus = "error";
      lastError = err.message;
      tunnelProcess = null;
    });

    tunnelProcess.on("exit", (code) => {
      if (tunnelStatus !== "ready") {
        tunnelStatus = "error";
        lastError = `cloudflared exited with code ${code}`;
      } else {
        tunnelStatus = "idle";
      }
      tunnelProcess = null;
    });
  } catch (err) {
    tunnelStatus = "error";
    lastError = err.message;
  }
}

export function stopCloudflareTunnel() {
  if (tunnelProcess) {
    try {
      tunnelProcess.kill();
    } catch (e) {}
    tunnelProcess = null;
  }
  tunnelStatus = "idle";
}

export function getTunnelInfo() {
  return {
    publicUrl: publicTunnelUrl,
    status: tunnelStatus,
    error: lastError,
  };
}

process.on("exit", stopCloudflareTunnel);
process.on("SIGINT", () => {
  stopCloudflareTunnel();
  process.exit(0);
});
process.on("SIGTERM", () => {
  stopCloudflareTunnel();
  process.exit(0);
});
