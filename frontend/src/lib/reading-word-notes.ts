import { normalizeReadingPhrase } from "@/lib/reading-page"
import type { ReadingRelatedPhrase, ReadingWordNote } from "@/lib/reading-types"

/**
 * 阅读词组笔记领域逻辑（R1/R3/R4/R6）。
 * 规则：按语篇 + 规范化短语记账；本机先写，云端后同步；删除写墓碑。
 * 这里不依赖 React，也不访问网络。
 */

export const MAX_RELATED_PHRASES = 20
export const MAX_NOTE_TEXT_LENGTH = 300

const baseKey = "moss:reading-word-notes:v1"

export function getReadingWordNotesStorageKey(userId?: string) {
  return userId ? `${baseKey}:${userId}` : baseKey
}

export function getReadingWordNoteIdentity(
  note: Pick<ReadingWordNote, "articleKey" | "normalizedPhrase">,
) {
  return `${note.articleKey}\u0000${note.normalizedPhrase}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function toIso(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !value.trim()) {
    return fallback
  }
  const time = Date.parse(value)
  return Number.isNaN(time) ? fallback : new Date(time).toISOString()
}

function optionalText(value: unknown, max: number): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined
  }
  if (typeof value !== "string") {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : undefined
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
}

export function createReadingWordNoteId(): string {
  const random = globalThis.crypto?.randomUUID?.()
  if (random) {
    return random
  }
  return `rn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function parseReadingRelatedPhraseInput(
  value: unknown,
  now: string = new Date().toISOString(),
) {
  if (!isRecord(value)) {
    return null
  }
  const phrase = optionalText(value.phrase, 120)
  if (!phrase) {
    return null
  }
  return {
    phrase,
    ...(optionalText(value.translation, MAX_NOTE_TEXT_LENGTH)
      ? { translation: optionalText(value.translation, MAX_NOTE_TEXT_LENGTH) }
      : {}),
    ...(optionalText(value.note, MAX_NOTE_TEXT_LENGTH)
      ? { note: optionalText(value.note, MAX_NOTE_TEXT_LENGTH) }
      : {}),
    createdAt: toIso(value.createdAt, now),
  } satisfies ReadingRelatedPhrase
}

/** 服务端与前端共用的传输校验；过长、重复或身份不一致都拒绝。 */
export function parseReadingWordNoteInput(value: unknown): ReadingWordNote | null {
  if (!isRecord(value)) {
    return null
  }
  const now = new Date().toISOString()
  const { clientId, articleKey, phrase, normalizedPhrase, translation, note, relatedPhrases } =
    value
  if (
    typeof clientId !== "string" ||
    clientId.trim().length < 1 ||
    clientId.length > 160 ||
    typeof articleKey !== "string" ||
    articleKey.trim().length < 1 ||
    articleKey.length > 160 ||
    typeof phrase !== "string" ||
    phrase.trim().length < 1 ||
    phrase.length > 120
  ) {
    return null
  }
  const normalized = normalizeReadingPhrase(phrase)
  if (
    !normalized ||
    (typeof normalizedPhrase === "string" && normalizedPhrase !== normalized)
  ) {
    return null
  }
  if (!Array.isArray(relatedPhrases) || relatedPhrases.length > MAX_RELATED_PHRASES) {
    return null
  }
  const seen = new Set<string>()
  const parsedRelated: ReadingRelatedPhrase[] = []
  for (const row of relatedPhrases) {
    const parsed = parseReadingRelatedPhraseInput(row, now)
    if (!parsed) {
      return null
    }
    const key = normalizeReadingPhrase(parsed.phrase)
    if (seen.has(key)) {
      return null
    }
    seen.add(key)
    parsedRelated.push(parsed)
  }
  const createdAt = toIso(value.createdAt, now)
  const updatedAt = toIso(value.updatedAt, createdAt)
  const deletedAt =
    value.deletedAt === undefined || value.deletedAt === null
      ? undefined
      : toIso(value.deletedAt, "")

  return {
    clientId,
    articleKey,
    phrase: phrase.trim(),
    normalizedPhrase: normalized,
    ...(optionalText(translation, MAX_NOTE_TEXT_LENGTH)
      ? { translation: optionalText(translation, MAX_NOTE_TEXT_LENGTH) }
      : {}),
    ...(optionalText(note, MAX_NOTE_TEXT_LENGTH)
      ? { note: optionalText(note, MAX_NOTE_TEXT_LENGTH) }
      : {}),
    ...(value.starred === true ? { starred: true } : {}),
    relatedPhrases: parsedRelated,
    sourceParagraphIndex: isNonNegativeInteger(value.sourceParagraphIndex)
      ? value.sourceParagraphIndex
      : 0,
    sourceSentenceIndex: isNonNegativeInteger(value.sourceSentenceIndex)
      ? value.sourceSentenceIndex
      : 0,
    createdAt,
    updatedAt,
    ...(deletedAt ? { deletedAt } : {}),
  }
}

export function isReadingWordNoteVisible(note: ReadingWordNote): boolean {
  return !note.deletedAt
}

export function upsertReadingWordNote(
  notes: readonly ReadingWordNote[],
  note: ReadingWordNote,
): ReadingWordNote[] {
  const key = getReadingWordNoteIdentity(note)
  const next = new Map(notes.map((item) => [getReadingWordNoteIdentity(item), item]))
  next.set(key, note)
  return [...next.values()]
}

export function markReadingWordNoteDeleted(
  notes: readonly ReadingWordNote[],
  key: string,
  deletedAt: string = new Date().toISOString(),
): ReadingWordNote[] {
  return notes.map((note) =>
    getReadingWordNoteIdentity(note) === key
      ? { ...note, deletedAt, updatedAt: deletedAt }
      : note,
  )
}

/** 云端与本机冲突：按身份 LWW；同时间墓碑优先。 */
export function mergeReadingWordNotes(
  local: readonly ReadingWordNote[],
  remote: readonly ReadingWordNote[],
): ReadingWordNote[] {
  const merged = new Map<string, ReadingWordNote>()
  for (const note of [...local, ...remote]) {
    const key = getReadingWordNoteIdentity(note)
    const current = merged.get(key)
    if (!current) {
      merged.set(key, note)
      continue
    }
    const incomingTime = Date.parse(note.updatedAt)
    const currentTime = Date.parse(current.updatedAt)
    if (incomingTime > currentTime) {
      merged.set(key, note)
    } else if (incomingTime === currentTime && note.deletedAt && !current.deletedAt) {
      merged.set(key, note)
    }
  }
  return [...merged.values()]
}

export type RelatedPhraseResult =
  | { ok: true; note: ReadingWordNote }
  | { ok: false; reason: "empty" | "invalid" | "duplicate" | "limit" }

export function addRelatedPhrase(
  note: ReadingWordNote,
  input: { phrase: string; translation?: string; note?: string },
  now: string = new Date().toISOString(),
): RelatedPhraseResult {
  const phrase = input.phrase.trim()
  if (!phrase) {
    return { ok: false, reason: "empty" }
  }
  if (phrase.length > 120) {
    return { ok: false, reason: "invalid" }
  }
  const key = normalizeReadingPhrase(phrase)
  if (note.relatedPhrases.some((item) => normalizeReadingPhrase(item.phrase) === key)) {
    return { ok: false, reason: "duplicate" }
  }
  if (note.relatedPhrases.length >= MAX_RELATED_PHRASES) {
    return { ok: false, reason: "limit" }
  }
  const parsed = parseReadingRelatedPhraseInput({ ...input, phrase, createdAt: now }, now)
  if (!parsed) {
    return { ok: false, reason: "invalid" }
  }
  return {
    ok: true,
    note: { ...note, relatedPhrases: [...note.relatedPhrases, parsed], updatedAt: now },
  }
}

export function removeRelatedPhrase(
  note: ReadingWordNote,
  phrase: string,
  now: string = new Date().toISOString(),
): ReadingWordNote {
  const key = normalizeReadingPhrase(phrase)
  return {
    ...note,
    relatedPhrases: note.relatedPhrases.filter(
      (item) => normalizeReadingPhrase(item.phrase) !== key,
    ),
    updatedAt: now,
  }
}

export function loadLocalReadingWordNotes(
  storage: Storage,
  userId?: string,
): ReadingWordNote[] {
  try {
    const raw = storage.getItem(getReadingWordNotesStorageKey(userId))
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed
      .map((row) => parseReadingWordNoteInput(row))
      .filter((note): note is ReadingWordNote => note !== null)
  } catch {
    return []
  }
}

export function saveLocalReadingWordNotes(
  storage: Storage,
  notes: readonly ReadingWordNote[],
  userId?: string,
): boolean {
  storage.setItem(getReadingWordNotesStorageKey(userId), JSON.stringify(notes))
  return true
}
