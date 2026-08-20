(function exposeDirectoryStore(root) {
  const DATABASE_NAME = "tack-social-video-settings";
  const STORE_NAME = "handles";
  const DIRECTORY_KEY = "download-directory";

  function isSupported() {
    return typeof root.showDirectoryPicker === "function" && typeof indexedDB !== "undefined";
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function getStoredDirectory() {
    if (!isSupported()) return null;
    const database = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const request = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(DIRECTORY_KEY);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
    } finally {
      database.close();
    }
  }

  async function storeDirectory(handle) {
    const database = await openDatabase();
    try {
      await new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).put(handle, DIRECTORY_KEY);
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  }

  async function pickDirectory(previousHandle = null) {
    if (!isSupported()) throw new Error("目前的 Chrome 不支援資料夾選擇功能");
    const options = {
      id: "tack-social-video-downloads",
      mode: "readwrite",
      startIn: previousHandle || "downloads"
    };
    const handle = await root.showDirectoryPicker(options);
    await storeDirectory(handle);
    return handle;
  }

  async function permissionState(handle) {
    if (!handle) return "denied";
    return handle.queryPermission({ mode: "readwrite" });
  }

  async function ensureWritePermission(handle, requestPermission = false) {
    const current = await permissionState(handle);
    if (current === "granted") return true;
    if (!requestPermission) return false;
    return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
  }

  function splitFilename(filename) {
    const dot = filename.lastIndexOf(".");
    if (dot <= 0) return { base: filename, extension: "" };
    return { base: filename.slice(0, dot), extension: filename.slice(dot) };
  }

  function candidateFilename(filename, counter) {
    if (!counter) return filename;
    const { base, extension } = splitFilename(filename);
    return `${base} (${counter})${extension}`;
  }

  async function availableFilename(directoryHandle, filename) {
    for (let counter = 0; counter < 10000; counter += 1) {
      const candidate = candidateFilename(filename, counter);
      try {
        await directoryHandle.getFileHandle(candidate);
      } catch (error) {
        if (error?.name === "NotFoundError") return candidate;
        throw error;
      }
    }
    throw new Error("無法建立不重複的檔名");
  }

  async function saveUrl(directoryHandle, url, filename) {
    if (!(await ensureWritePermission(directoryHandle, true))) {
      throw new Error("未取得資料夾寫入權限");
    }

    const response = await fetch(url, { credentials: "include" });
    if (!response.ok) throw new Error(`影片下載失敗（HTTP ${response.status}）`);

    const targetName = await availableFilename(directoryHandle, filename);
    const fileHandle = await directoryHandle.getFileHandle(targetName, { create: true });
    const writable = await fileHandle.createWritable();
    try {
      if (response.body) {
        await response.body.pipeTo(writable);
      } else {
        await writable.write(await response.blob());
        await writable.close();
      }
    } catch (error) {
      try { await writable.abort(); } catch {}
      throw error;
    }

    return { filename: targetName, directoryName: directoryHandle.name };
  }

  const api = Object.freeze({
    isSupported,
    getStoredDirectory,
    storeDirectory,
    pickDirectory,
    permissionState,
    ensureWritePermission,
    candidateFilename,
    availableFilename,
    saveUrl
  });

  root.TackDirectoryStore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
