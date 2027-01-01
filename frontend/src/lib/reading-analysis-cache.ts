/**
 * 整段 AI 分析结果本地缓存（IndexedDB）。
 * 键：`${articleKey}:${paragraphIndex}`；重新分析时覆盖旧值。
 * 浏览器不可用时静默降级（读写均返回 undefined/null，不报错打扰阅读）。
 */
const DB_NAME = "moss-reading-analysis"
const STORE = "paragraph-analysis"
const DB_VERSION = 1

let dbPromise: Promise<IDBDatabase | null> | null = null

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null)
  }
  if (dbPromise) {
    return dbPromise
  }
  dbPromise = new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        // 按「语篇key:段落序号」组织，便于覆盖与删除整篇。
        db.createObjectStore(STORE, { keyPath: "key" })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
    request.onblocked = () => resolve(null)
  })
  return dbPromise
}

export async function getCachedAnalysis(
  articleKey: string,
  paragraphIndex: number,
): Promise<unknown | undefined> {
  const db = await openDb()
  if (!db) {
    return undefined
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, "readonly")
    const request = tx.objectStore(STORE).get(`${articleKey}:${paragraphIndex}`)
    request.onsuccess = () => resolve(request.result?.value ?? undefined)
    request.onerror = () => resolve(undefined)
  })
}

export async function putCachedAnalysis(
  articleKey: string,
  paragraphIndex: number,
  value: unknown,
): Promise<void> {
  const db = await openDb()
  if (!db) {
    return
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, "readwrite")
    tx.objectStore(STORE).put({ key: `${articleKey}:${paragraphIndex}`, value })
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
    tx.onabort = () => resolve()
  })
}
