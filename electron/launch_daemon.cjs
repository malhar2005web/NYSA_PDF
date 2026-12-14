const { spawn } = require("child_process");
const path = require("path");

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
delete env.electron_run_as_node;

const electronBinary = path.join(__dirname, "..", "node_modules", "electron", "dist", "electron.exe");
const rootDir = path.join(__dirname, "..");

console.log("Launching Nysa Biomed Desktop Window...");

const child = spawn(electronBinary, [rootDir], {
  env,
  cwd: rootDir,
  stdio: "inherit",
  windowsHide: false,
});

child.on("close", (code) => {
  console.log("Desktop app window closed (code: " + code + ")");
  process.exit(code || 0);
});
