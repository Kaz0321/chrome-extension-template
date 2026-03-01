(function initCodexLogger(global) {
  const STORAGE_KEY = "codexDebugLog";
  const DEBUG_KEY = "codexDebugEnabled";
  const MAX_ENTRIES = 200;

  function getChrome() {
    return global.chrome;
  }

  function getLastError() {
    const api = getChrome();
    return api && api.runtime ? api.runtime.lastError : null;
  }

  function storageGet(keys) {
    const api = getChrome();
    return new Promise((resolve, reject) => {
      if (!api || !api.storage || !api.storage.local) {
        resolve({});
        return;
      }

      api.storage.local.get(keys, (items) => {
        const error = getLastError();
        if (error) {
          reject(new Error(error.message));
          return;
        }

        resolve(items || {});
      });
    });
  }

  function storageSet(items) {
    const api = getChrome();
    return new Promise((resolve, reject) => {
      if (!api || !api.storage || !api.storage.local) {
        resolve();
        return;
      }

      api.storage.local.set(items, () => {
        const error = getLastError();
        if (error) {
          reject(new Error(error.message));
          return;
        }

        resolve();
      });
    });
  }

  async function appendEntry(entry) {
    const record = {
      ts: new Date().toISOString(),
      ...entry
    };

    try {
      const items = await storageGet([STORAGE_KEY, DEBUG_KEY]);
      const debugEnabled = items[DEBUG_KEY] !== false;
      if (!debugEnabled && record.level !== "error") {
        return record;
      }

      const entries = Array.isArray(items[STORAGE_KEY]) ? items[STORAGE_KEY] : [];
      entries.push(record);
      await storageSet({
        [STORAGE_KEY]: entries.slice(-MAX_ENTRIES)
      });
    } catch (error) {
      console.warn("[codex-debug] failed to persist log", error);
    }

    console.log("[codex-debug]", JSON.stringify(record));
    return record;
  }

  async function clearEntries() {
    await storageSet({ [STORAGE_KEY]: [] });
  }

  async function getEntries() {
    const items = await storageGet([STORAGE_KEY]);
    return Array.isArray(items[STORAGE_KEY]) ? items[STORAGE_KEY] : [];
  }

  async function setDebugEnabled(enabled) {
    await storageSet({ [DEBUG_KEY]: Boolean(enabled) });
  }

  async function isDebugEnabled() {
    const items = await storageGet([DEBUG_KEY]);
    return items[DEBUG_KEY] !== false;
  }

  function createLogger(scope) {
    return {
      async info(type, detail) {
        return appendEntry({ level: "info", scope, type, detail: detail || {} });
      },
      async error(type, error) {
        return appendEntry({
          level: "error",
          scope,
          type,
          detail: {
            message: error && error.message ? error.message : String(error)
          }
        });
      }
    };
  }

  global.CodexDebug = {
    STORAGE_KEY,
    DEBUG_KEY,
    appendEntry,
    clearEntries,
    createLogger,
    getEntries,
    isDebugEnabled,
    setDebugEnabled
  };
})(globalThis);
