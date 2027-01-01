import { describe, expect, it } from "vitest"
import type { ReadingWordNote } from "../src/lib/reading-types"
import {
  addRelatedPhrase,
  getReadingWordNoteIdentity,
  getReadingWordNotesStorageKey,
  loadLocalReadingWordNotes,
  MAX_RELATED_PHRASES,
  markReadingWordNoteDeleted,
  mergeReadingWordNotes,
  parseReadingWordNoteInput,
  removeRelatedPhrase,
  saveLocalReadingWordNotes,
} from "../src/lib/reading-word-notes"

function note(overrides: Partial<ReadingWordNote> = {}): ReadingWordNote {
  return {
    clientId: "client-1",
    articleKey: "article-1",
    phrase: "break the ice",
    normalizedPhrase: "break the ice",
    relatedPhrases: [],
    sourceParagraphIndex: 0,
    sourceSentenceIndex: 0,
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "2026-12-11T00:00:00.000Z",
    ...overrides,
  }
}

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, value),
  }
}

describe("reading word notes", () => {
  it("uses a versioned per-user storage key", () => {
    expect(getReadingWordNotesStorageKey()).toBe("moss:reading-word-notes:v1")
    expect(getReadingWordNotesStorageKey("u-1")).toBe("moss:reading-word-notes:v1:u-1")
  })

  it("parses valid notes and rejects invalid identity", () => {
    const parsed = parseReadingWordNoteInput(note({ phrase: "  Break the ICE  " }))
    expect(parsed?.normalizedPhrase).toBe("break the ice")
    expect(parseReadingWordNoteInput(note({ normalizedPhrase: "other" }))).toBeNull()
    expect(parseReadingWordNoteInput(note({ clientId: "" }))).toBeNull()
  })

  it("adds, rejects duplicates, and enforces the related phrase limit", () => {
    const first = addRelatedPhrase(note(), {
      phrase: "start a conversation",
      translation: "开启对话",
    })
    expect(first.ok).toBe(true)
    if (!first.ok) {
      return
    }
    expect(addRelatedPhrase(first.note, { phrase: "Start   a conversation" }).ok).toBe(false)

    let filled = note()
    for (let i = 0; i < MAX_RELATED_PHRASES; i += 1) {
      const result = addRelatedPhrase(filled, { phrase: `phrase ${i}` })
      if (result.ok) {
        filled = result.note
      }
    }
    expect(addRelatedPhrase(filled, { phrase: "one more" })).toEqual({
      ok: false,
      reason: "limit",
    })
  })

  it("removes a related phrase by normalized identity", () => {
    const added = addRelatedPhrase(note(), { phrase: "small talk" })
    expect(added.ok).toBe(true)
    if (!added.ok) {
      return
    }
    const removed = removeRelatedPhrase(added.note, "SMALL   TALK")
    expect(removed.relatedPhrases).toEqual([])
  })

  it("merges by identity with LWW and tombstone priority", () => {
    const older = note({ updatedAt: "2026-12-11T00:00:00.000Z" })
    const newer = note({ translation: "打破僵局", updatedAt: "2026-12-11T01:00:00.000Z" })
    const merged = mergeReadingWordNotes([older], [newer])
    expect(merged).toHaveLength(1)
    expect(merged[0].translation).toBe("打破僵局")

    const deleted = markReadingWordNoteDeleted([newer], getReadingWordNoteIdentity(newer))
    const withTombstone = mergeReadingWordNotes([older], deleted)
    expect(withTombstone[0].deletedAt).toBeDefined()
  })

  it("round-trips notes through local storage", () => {
    const storage = memoryStorage()
    const notes = [note()]
    saveLocalReadingWordNotes(storage, notes, "u-1")
    expect(loadLocalReadingWordNotes(storage, "u-1")).toEqual(notes)
  })
})
