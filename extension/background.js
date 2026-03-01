importScripts("lib/logger.js");

const logger = globalThis.CodexDebug.createLogger("background");

chrome.runtime.onInstalled.addListener(async (details) => {
  await logger.info("installed", { reason: details.reason });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  Promise.resolve()
    .then(async () => {
      await logger.info("message_received", {
        type: message && message.type ? message.type : "unknown",
        tabId: sender && sender.tab ? sender.tab.id : null
      });

      if (!message || !message.type) {
        sendResponse({ ok: false, error: "Missing message type" });
        return;
      }

      if (message.type === "PING") {
        sendResponse({
          ok: true,
          from: "background",
          now: new Date().toISOString()
        });
        return;
      }

      if (message.type === "GET_DEBUG_STATE") {
        const entries = await globalThis.CodexDebug.getEntries();
        sendResponse({
          ok: true,
          entryCount: entries.length,
          latestEntry: entries[entries.length - 1] || null
        });
        return;
      }

      sendResponse({ ok: false, error: `Unknown message type: ${message.type}` });
    })
    .catch(async (error) => {
      await logger.error("message_failed", error);
      sendResponse({
        ok: false,
        error: error && error.message ? error.message : String(error)
      });
    });

  return true;
});

