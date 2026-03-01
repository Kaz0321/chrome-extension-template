const { spawn } = require("child_process");
const { repoRoot, withLocalBrowserLibraries, hasLocalLibraryPath, getLocalLibraryPath } = require("../helpers/e2eEnvironment");

const cliPath = require.resolve("@playwright/test/cli");
const args = process.argv.slice(2);
const env = withLocalBrowserLibraries(process.env);

if (process.platform === "linux" && hasLocalLibraryPath()) {
  console.error(`Using local Playwright browser libraries from ${getLocalLibraryPath()}`);
}

const child = spawn(process.execPath, [cliPath, "test", ...args], {
  cwd: repoRoot,
  env,
  stdio: "inherit"
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code === null ? 1 : code);
});

child.on("error", (error) => {
  console.error(`Failed to start Playwright: ${error.message}`);
  process.exit(1);
});
