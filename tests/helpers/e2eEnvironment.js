const fs = require("fs");
const path = require("path");

const repoRoot = path.join(__dirname, "..", "..");
const testsRoot = path.join(repoRoot, "tests");
const extensionPath = path.join(repoRoot, "extension");
const localLibraryCandidates = [
  path.join(testsRoot, ".local-libs", "usr", "lib", "x86_64-linux-gnu"),
  path.join(repoRoot, ".local-libs", "usr", "lib", "x86_64-linux-gnu")
];

function getLocalLibraryPath() {
  return localLibraryCandidates.find((candidate) => fs.existsSync(candidate)) || null;
}

function hasLocalLibraryPath() {
  return Boolean(getLocalLibraryPath());
}

function withLocalBrowserLibraries(baseEnv = process.env) {
  const localLibraryPath = getLocalLibraryPath();
  if (process.platform !== "linux" || !localLibraryPath) {
    return { ...baseEnv };
  }

  const current = baseEnv.LD_LIBRARY_PATH;
  return {
    ...baseEnv,
    LD_LIBRARY_PATH: current ? `${localLibraryPath}:${current}` : localLibraryPath
  };
}

function getPersistentContextOptions({ extensionPath: overrideExtensionPath, headless = true }) {
  const resolvedExtensionPath = overrideExtensionPath || extensionPath;
  return {
    channel: "chromium",
    headless,
    args: [
      `--disable-extensions-except=${resolvedExtensionPath}`,
      `--load-extension=${resolvedExtensionPath}`
    ]
  };
}

async function probeExtensionContext({ chromium, profileDir, extensionPath: overrideExtensionPath, headless = true }) {
  let context;
  try {
    context = await chromium.launchPersistentContext(
      profileDir,
      getPersistentContextOptions({
        extensionPath: overrideExtensionPath,
        headless
      })
    );
    return { ok: true, context };
  } catch (error) {
    if (context) {
      await context.close().catch(() => {});
    }
    return {
      ok: false,
      reason: `Extension persistent context is unavailable in this environment: ${error.message}`
    };
  }
}

module.exports = {
  extensionPath,
  getLocalLibraryPath,
  getPersistentContextOptions,
  hasLocalLibraryPath,
  localLibraryCandidates,
  probeExtensionContext,
  repoRoot,
  testsRoot,
  withLocalBrowserLibraries
};
