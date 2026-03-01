const logger = globalThis.CodexDebug.createLogger("popup");

async function getActiveTab() {
  const targetUrl = new URLSearchParams(window.location.search).get("targetUrl");
  if (targetUrl) {
    const tabs = await chrome.tabs.query({});
    const matchedTab = tabs.find((tab) => tab.url === targetUrl);
    if (matchedTab) {
      return matchedTab;
    }
  }

  const tabIdFromQuery = new URLSearchParams(window.location.search).get("tabId");
  if (tabIdFromQuery) {
    const tabId = Number(tabIdFromQuery);
    if (!Number.isNaN(tabId)) {
      const tab = await chrome.tabs.get(tabId);
      return tab || null;
    }
  }

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

async function pingContentScript() {
  const activeTab = await getActiveTab();
  if (!activeTab || typeof activeTab.id !== "number") {
    throw new Error("No active tab");
  }

  const response = await chrome.tabs.sendMessage(activeTab.id, { type: "SCAN_PAGE" });
  await logger.info("content_pinged", {
    tabId: activeTab.id,
    targetCount: response && response.targets ? response.targets.length : 0
  });
  return { activeTab, response };
}

async function refreshState() {
  const status = document.getElementById("status");

  try {
    const activeTab = await getActiveTab();
    const backgroundState = await chrome.runtime.sendMessage({ type: "GET_DEBUG_STATE" });
    const latestLogs = await globalThis.CodexDebug.getEntries();
    const summary = {
      activeTab: activeTab
        ? {
            id: activeTab.id,
            title: activeTab.title,
            url: activeTab.url
          }
        : null,
      entryCount: latestLogs.length,
      latestEntry: backgroundState.latestEntry
    };

    status.textContent = JSON.stringify(summary, null, 2);
  } catch (error) {
    await logger.error("refresh_failed", error);
    status.textContent = JSON.stringify(
      { error: error && error.message ? error.message : String(error) },
      null,
      2
    );
  }
}

document.getElementById("ping").addEventListener("click", async () => {
  const status = document.getElementById("status");

  try {
    const result = await pingContentScript();
    status.textContent = JSON.stringify(result.response, null, 2);
  } catch (error) {
    await logger.error("ping_failed", error);
    status.textContent = JSON.stringify(
      { error: error && error.message ? error.message : String(error) },
      null,
      2
    );
  }
});

document.getElementById("refresh").addEventListener("click", () => {
  void refreshState();
});

void refreshState();
