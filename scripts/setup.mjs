import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const frontendDir = path.join(rootDir, "frontend");
const backendDir = path.join(rootDir, "backend");

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

function run(command, args, cwd, label) {
  console.log(`\n[DC Bus setup] ${label}...`);
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: isWindows && command.endsWith(".cmd"),
  });
  if (result.error) {
    console.error(`[DC Bus setup] Failed to run "${command}": ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`[DC Bus setup] Step "${label}" failed with exit code ${result.status}`);
    process.exit(result.status ?? 1);
  }
}

function copyEnvIfMissing(dir, label) {
  const examplePath = path.join(dir, ".env.example");
  const envPath = path.join(dir, ".env");
  if (!fs.existsSync(examplePath)) return;
  if (!fs.existsSync(envPath)) {
    fs.copyFileSync(examplePath, envPath);
    console.log(`[DC Bus setup] Created ${label}/.env from .env.example`);
  } else {
    console.log(`[DC Bus setup] Keeping existing ${label}/.env`);
  }
}

run(npmCmd, ["install"], rootDir, "Installing root dependencies");
run(npmCmd, ["install"], backendDir, "Installing backend dependencies");
run(npmCmd, ["install"], frontendDir, "Installing frontend dependencies");

copyEnvIfMissing(backendDir, "backend");
copyEnvIfMissing(frontendDir, "frontend");

run(npmCmd, ["run", "seed"], backendDir, "Seeding sample Davao City bus data");

console.log("\n[DC Bus setup] Setup complete! Run `npm run dev` or `npm run dev:sim` to start.\n");
