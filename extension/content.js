const logger = globalThis.CodexDebug.createLogger("content");

function collectTargets() {
  return Array.from(document.querySelectorAll("[data-codex-target]")).map((node) => ({
    key: node.getAttribute("data-codex-target"),
    text: (node.textContent || "").trim()
  }));
}

async function scanPage(reason) {
  const targets = collectTargets();
  await logger.info("page_scanned", {
    reason,
    url: location.href,
    targetCount: targets.length,
    targets
  });
  return targets;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  Promise.resolve()
    .then(async () => {
      if (!message || !message.type) {
        sendResponse({ ok: false, error: "Missing message type" });
        return;
      }

      if (message.type === "SCAN_PAGE") {
        const targets = await scanPage("message");
        sendResponse({ ok: true, targetCount: targets.length, targets });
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

const observer = new MutationObserver(() => {
  void scanPage("mutation");
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true
});

void scanPage("initial");
