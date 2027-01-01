import {
  getModelInferenceConfig,
  modelConfigStorageKey,
  parseLocalModelConfig,
} from "@/lib/model-config"
import {
  createModelConfigEnvelope,
  resetModelConfigPublicKey,
} from "@/lib/model-config-envelope"
import type { DictionaryEntry } from "@/lib/reader-dictionary"
import type { ReadingArticle, ReadingProgress, ReadingWordNote } from "@/lib/reading-types"

/** 浏览器阅读 API 客户端。外部失败不改变本机真相，仅标记 cloudAvailable。 */

function readModelInferenceConfig() {
  if (typeof window === "undefined") {
    return null
  }
  return getModelInferenceConfig(
    parseLocalModelConfig(window.localStorage.getItem(modelConfigStorageKey)),
  )
}

async function readJson(response: Response) {
  return (await response.json()) as {
    data?: {
      cloudAvailable?: boolean
      articles?: ReadingArticle[]
      progress?: Record<string, ReadingProgress>
      notes?: ReadingWordNote[]
      stored?: boolean
      article?: ReadingArticle
      entry?: DictionaryEntry
    }
    error?: { code?: string; message?: string }
  }
}

export async function loadCloudReadingArticles(signal?: AbortSignal) {
  const response = await fetch("/api/reading/articles", { signal })
  const payload = await readJson(response)
  if (!response.ok) {
    throw new Error(payload.error?.message || "云端语篇加载失败。")
  }
  return {
    cloudAvailable: payload.data?.cloudAvailable === true,
    articles: payload.data?.articles ?? [],
  }
}

export async function saveCloudReadingArticles(articles: readonly ReadingArticle[]) {
  const response = await fetch("/api/reading/articles", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ articles }),
  })
  const payload = await readJson(response)
  if (response.status === 401 || response.status === 503) {
    return false
  }
  if (!response.ok) {
    throw new Error(payload.error?.message || "语篇未能同步到云端。")
  }
  return payload.data?.stored === true
}

export async function deleteCloudReadingArticle(articleKey: string) {
  const response = await fetch(
    `/api/reading/articles?articleKey=${encodeURIComponent(articleKey)}`,
    {
      method: "DELETE",
    },
  )
  if (response.status === 401 || response.status === 503) {
    return false
  }
  if (!response.ok) {
    throw new Error("删除云端语篇失败。")
  }
  return true
}

export async function loadCloudReadingProgress(signal?: AbortSignal) {
  const response = await fetch("/api/reading/progress", { signal })
  const payload = await readJson(response)
  if (!response.ok) {
    throw new Error(payload.error?.message || "云端阅读进度加载失败。")
  }
  return {
    cloudAvailable: payload.data?.cloudAvailable === true,
    progress: payload.data?.progress ?? {},
  }
}

export async function saveCloudReadingProgress(progress: ReadingProgress) {
  const response = await fetch("/api/reading/progress", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ progress }),
  })
  if (!response.ok) {
    // 云同步失败不回滚本地进度。
    return false
  }
  return true
}

export async function loadCloudReadingWordNotes(articleKey: string, signal?: AbortSignal) {
  const response = await fetch(
    `/api/reading/word-notes?articleKey=${encodeURIComponent(articleKey)}`,
    { signal },
  )
  const payload = await readJson(response)
  if (!response.ok) {
    throw new Error(payload.error?.message || "云端阅读词组加载失败。")
  }
  return {
    cloudAvailable: payload.data?.cloudAvailable === true,
    notes: payload.data?.notes ?? [],
  }
}

export async function saveCloudReadingWordNote(note: ReadingWordNote) {
  const response = await fetch("/api/reading/word-notes", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ note }),
  })
  if (response.status === 401 || response.status === 503) {
    return false
  }
  const payload = await readJson(response)
  if (!response.ok) {
    throw new Error(payload.error?.message || "阅读词组未能同步到云端。")
  }
  return payload.data?.stored === true
}

export async function deleteCloudReadingWordNote(clientId: string) {
  const response = await fetch(
    `/api/reading/word-notes?clientId=${encodeURIComponent(clientId)}`,
    { method: "DELETE" },
  )
  if (response.status === 401 || response.status === 503) {
    return false
  }
  if (!response.ok) {
    throw new Error("云端阅读词组删除失败。")
  }
  return true
}

export async function requestGeneratedReadingArticle(input: {
  topic: string
  cefrLevel: string
  category: string
}) {
  const modelConfig = readModelInferenceConfig()
  const makeBody = async () => ({
    ...input,
    ...(modelConfig
      ? { modelConfigEnvelope: await createModelConfigEnvelope(modelConfig) }
      : {}),
  })
  const send = async () =>
    fetch("/api/reading/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(await makeBody()),
    })
  let response = await send()
  let payload = await readJson(response)
  if (response.status === 409 && modelConfig) {
    resetModelConfigPublicKey()
    response = await send()
    payload = await readJson(response)
  }
  if (!response.ok || !payload.data?.article) {
    throw new Error(payload.error?.message || "语篇生成失败，请稍后重试。")
  }
  return payload.data.article
}

/**
 * 单词 AI 查询：静态词典未命中时调用，返回与词典同构的条目
 * （音标 / 英文缩写词性 / 释义 / 例句）。失败抛错，由调用方回退语篇注释。
 */
export async function requestWordLookup(input: {
  word: string
  context?: string
}): Promise<DictionaryEntry> {
  const modelConfig = readModelInferenceConfig()
  const makeBody = async () => ({
    ...input,
    ...(modelConfig
      ? { modelConfigEnvelope: await createModelConfigEnvelope(modelConfig) }
      : {}),
  })
  const send = async () =>
    fetch("/api/reading/lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(await makeBody()),
    })
  let response = await send()
  let payload = await readJson(response)
  if (response.status === 409 && modelConfig) {
    resetModelConfigPublicKey()
    response = await send()
    payload = await readJson(response)
  }
  if (!response.ok || !payload.data?.entry) {
    throw new Error(payload.error?.message || "单词查询失败，请稍后重试。")
  }
  return payload.data.entry
}
