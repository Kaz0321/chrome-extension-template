const fs = require("fs/promises");
const path = require("path");
const { test, expect, chromium } = require("@playwright/test");
const { extensionPath, testsRoot, probeExtensionContext } = require("../helpers/e2eEnvironment");

const artifactsRoot = path.join(testsRoot, "artifacts", "extension-smoke");

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function writeJson(filePath, value) {
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

test("loads extension, scans fixture page, and saves debug artifacts", async () => {
  const consoleDir = path.join(artifactsRoot, "console");
  const stateDir = path.join(artifactsRoot, "state");
  const domDir = path.join(artifactsRoot, "dom");
  const screenshotDir = path.join(artifactsRoot, "screenshots");
  const traceDir = path.join(artifactsRoot, "traces");
  const profileBaseDir = path.join(artifactsRoot, "profiles");

  await Promise.all([
    ensureDir(consoleDir),
    ensureDir(stateDir),
    ensureDir(domDir),
    ensureDir(screenshotDir),
    ensureDir(traceDir),
    ensureDir(profileBaseDir)
  ]);

  const profileDir = await fs.mkdtemp(path.join(profileBaseDir, "run-"));
  const launchProbe = await probeExtensionContext({ chromium, profileDir, extensionPath });
  test.skip(!launchProbe.ok, launchProbe.reason);
  const context = launchProbe.context;

  const consoleLines = [];

  try {
    await context.tracing.start({ screenshots: true, snapshots: true, sources: true });

    const serviceWorker =
      context.serviceWorkers()[0] ||
      (await context.waitForEvent("serviceworker", { timeout: 20_000 }));

    const extensionId = new URL(serviceWorker.url()).host;
    const page = await context.newPage();

    page.on("console", (message) => {
      consoleLines.push(`[page:${message.type()}] ${message.text()}`);
    });

    await page.goto("http://127.0.0.1:3100/page.html", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Add Dynamic Target" }).click();
    await expect(page.locator("[data-codex-target]")).toHaveCount(4);

    const popup = await context.newPage();
    popup.on("console", (message) => {
      consoleLines.push(`[popup:${message.type()}] ${message.text()}`);
    });

    await popup.goto(
      `chrome-extension://${extensionId}/popup.html?targetUrl=${encodeURIComponent(page.url())}`,
      {
        waitUntil: "domcontentloaded"
      }
    );
    await popup.getByRole("button", { name: "Ping Content Script" }).click();
    await expect(popup.locator("#status")).toContainText('"ok": true');
    await expect(popup.locator("#status")).toContainText('"targetCount": 4');

    const storageState = await popup.evaluate(async () => {
      const items = await chrome.storage.local.get(["codexDebugLog", "codexDebugEnabled"]);
      return items;
    });

    await Promise.all([
      page.screenshot({ path: path.join(screenshotDir, "fixture-page.png"), fullPage: true }),
      popup.screenshot({ path: path.join(screenshotDir, "popup.png"), fullPage: true }),
      fs.writeFile(path.join(domDir, "fixture-page.html"), await page.content(), "utf8"),
      fs.writeFile(path.join(domDir, "popup.html"), await popup.content(), "utf8"),
      fs.writeFile(path.join(consoleDir, "playwright.log"), `${consoleLines.join("\n")}\n`, "utf8"),
      writeJson(path.join(stateDir, "storage.json"), storageState),
      writeJson(path.join(stateDir, "popup-status.json"), JSON.parse(await popup.locator("#status").innerText())),
      writeJson(path.join(stateDir, "extension.json"), {
        extensionId,
        serviceWorkerUrl: serviceWorker.url()
      })
    ]);

    expect(Array.isArray(storageState.codexDebugLog)).toBeTruthy();
    expect(storageState.codexDebugLog.length).toBeGreaterThan(0);
  } finally {
    await context.tracing.stop({ path: path.join(traceDir, "trace.zip") });
    await context.close();
  }
});
