const logger = globalThis.CodexDebug.createLogger("options");

async function render() {
  const output = document.getElementById("output");
  const enabled = await globalThis.CodexDebug.isDebugEnabled();
  const entries = await globalThis.CodexDebug.getEntries();
  document.getElementById("debug-enabled").checked = enabled;
  output.textContent = JSON.stringify(
    {
      debugEnabled: enabled,
      entryCount: entries.length,
      latestEntry: entries[entries.length - 1] || null
    },
    null,
    2
  );
}

document.getElementById("debug-enabled").addEventListener("change", async (event) => {
  await globalThis.CodexDebug.setDebugEnabled(event.target.checked);
  await logger.info("debug_toggle_changed", { enabled: event.target.checked });
  await render();
});

document.getElementById("clear").addEventListener("click", async () => {
  await logger.info("logs_cleared", {});
  await globalThis.CodexDebug.clearEntries();
  await render();
});

document.getElementById("export").addEventListener("click", async () => {
  const output = document.getElementById("output");
  const entries = await globalThis.CodexDebug.getEntries();
  output.textContent = JSON.stringify(entries, null, 2);
});

void render();
