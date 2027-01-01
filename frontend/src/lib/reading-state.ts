import type { ReadingProgress } from "@/lib/reading-types"

/**
 * 在线阅读的本地进度存储。遵循 AGENTS.md 的「本地优先、版本化 key」约定：
 * key 形如 `moss:reading-state:v1:<userId>`，userId 为空时是匿名用户。
 *
 * 进度只在阅读动作（切换段/句、完成判读、打书签）时写本地；云同步失败不回滚。
 * 导航与被动阅读本身不产生任何学习事件——事件只在「标记表达 / 加入复习」时，
 * 经 `recordExpressionStudy` 写入学习记忆，阅读状态与学习记忆是两条独立链路。
 */

const baseKey = "moss:reading-state:v1"

export function getReadingStorageKey(userId?: string) {
  return userId ? `${baseKey}:${userId}` : baseKey
}

function emptyProgress(articleKey: string): ReadingProgress {
  return {
    articleKey,
    mode: "bilingual",
    view: "scroll",
    paragraphIndex: 0,
    sentenceIndex: 0,
    readParagraphs: [],
    readSentences: [],
    bookmarks: [],
    markedExpressions: [],
    hideTranslation: false,
    readingSeconds: 0,
    updatedAt: new Date().toISOString(),
  }
}

function normalizeProgress(raw: unknown, articleKey: string): ReadingProgress {
  const base = emptyProgress(articleKey)
  if (!raw || typeof raw !== "object") {
    return base
  }
  const value = raw as Partial<ReadingProgress>
  const toList = (input: unknown, fallback: readonly number[]) =>
    Array.isArray(input)
      ? input.filter((n): n is number => typeof n === "number")
      : [...fallback]
  return {
    ...base,
    mode: value.mode === "sentence" ? "sentence" : "bilingual",
    view: value.view === "single" || value.view === "paired" ? value.view : "scroll",
    paragraphIndex: typeof value.paragraphIndex === "number" ? value.paragraphIndex : 0,
    sentenceIndex: typeof value.sentenceIndex === "number" ? value.sentenceIndex : 0,
    readParagraphs: toList(value.readParagraphs, base.readParagraphs),
    readSentences: toList(value.readSentences, base.readSentences),
    bookmarks: toList(value.bookmarks, base.bookmarks),
    markedExpressions: Array.isArray(value.markedExpressions)
      ? value.markedExpressions.filter((v): v is string => typeof v === "string")
      : [...base.markedExpressions],
    hideTranslation: value.hideTranslation === true,
    readingSeconds: typeof value.readingSeconds === "number" ? value.readingSeconds : 0,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : base.updatedAt,
  }
}

export function loadReadingProgress(
  storage: Storage,
  articleKey: string,
  userId?: string,
): ReadingProgress {
  const raw = storage.getItem(getReadingStorageKey(userId))
  if (!raw) {
    return emptyProgress(articleKey)
  }
  try {
    return normalizeProgress(JSON.parse(raw) as unknown, articleKey)
  } catch {
    return emptyProgress(articleKey)
  }
}

export function saveReadingProgress(
  storage: Storage,
  progress: ReadingProgress,
  userId?: string,
): boolean {
  storage.setItem(
    getReadingStorageKey(userId),
    JSON.stringify({ ...progress, updatedAt: new Date().toISOString() }),
  )
  return true
}

/** 切换模式时保留位置：只改 mode，段落/句子索引不动。 */
export function switchMode(
  progress: ReadingProgress,
  mode: ReadingProgress["mode"],
): ReadingProgress {
  return { ...progress, mode, updatedAt: new Date().toISOString() }
}

export function switchView(
  progress: ReadingProgress,
  view: ReadingProgress["view"],
): ReadingProgress {
  return { ...progress, view, updatedAt: new Date().toISOString() }
}

export function setPosition(
  progress: ReadingProgress,
  paragraphIndex: number,
  sentenceIndex: number,
): ReadingProgress {
  return {
    ...progress,
    paragraphIndex,
    sentenceIndex,
    readParagraphs: progress.readParagraphs.includes(paragraphIndex)
      ? progress.readParagraphs
      : [...progress.readParagraphs, paragraphIndex],
    readSentences: progress.readSentences.includes(sentenceIndex)
      ? progress.readSentences
      : [...progress.readSentences, sentenceIndex],
    updatedAt: new Date().toISOString(),
  }
}

export function toggleBookmark(
  progress: ReadingProgress,
  paragraphIndex: number,
): ReadingProgress {
  const has = progress.bookmarks.includes(paragraphIndex)
  return {
    ...progress,
    bookmarks: has
      ? progress.bookmarks.filter((b) => b !== paragraphIndex)
      : [...progress.bookmarks, paragraphIndex],
    updatedAt: new Date().toISOString(),
  }
}

export function markExpression(progress: ReadingProgress, identity: string): ReadingProgress {
  if (progress.markedExpressions.includes(identity)) {
    return progress
  }
  return {
    ...progress,
    markedExpressions: [...progress.markedExpressions, identity],
    updatedAt: new Date().toISOString(),
  }
}

export function toggleHideTranslation(
  progress: ReadingProgress,
  hide: boolean,
): ReadingProgress {
  return { ...progress, hideTranslation: hide, updatedAt: new Date().toISOString() }
}

/** 完成判读：所有句子都已读 → 已完成。 */
export function isReadingComplete(progress: ReadingProgress, totalSentences: number): boolean {
  return totalSentences > 0 && progress.readSentences.length >= totalSentences
}
