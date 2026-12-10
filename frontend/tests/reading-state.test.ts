import { describe, expect, it } from "vitest"
import {
  getReadingStorageKey,
  isReadingComplete,
  loadReadingProgress,
  markExpression,
  setPosition,
  switchMode,
  switchView,
  toggleBookmark,
  toggleHideTranslation,
} from "../src/lib/reading-state"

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

describe("reading storage key", () => {
  it("uses a versioned, per-user key", () => {
    expect(getReadingStorageKey()).toBe("moss:reading-state:v1")
    expect(getReadingStorageKey("u-1")).toBe("moss:reading-state:v1:u-1")
  })
})

describe("loadReadingProgress", () => {
  it("returns defaults for missing or malformed data", () => {
    const storage = memoryStorage()
    const progress = loadReadingProgress(storage, "pride-and-prejudice")
    expect(progress.articleKey).toBe("pride-and-prejudice")
    expect(progress.mode).toBe("bilingual")
    expect(progress.view).toBe("scroll")
    expect(progress.paragraphIndex).toBe(0)
    expect(progress.readSentences).toEqual([])
    expect(progress.hideTranslation).toBe(false)

    storage.setItem("moss:reading-state:v1", "{broken")
    expect(loadReadingProgress(storage, "pride-and-prejudice").paragraphIndex).toBe(0)
  })

  it("normalizes persisted values", () => {
    const storage = memoryStorage()
    storage.setItem(
      getReadingStorageKey("u-1"),
      JSON.stringify({
        mode: "sentence",
        view: "paired",
        paragraphIndex: 2,
        sentenceIndex: 3,
        readParagraphs: [0, 1],
        readSentences: [0, 1, 2],
        bookmarks: [1],
        markedExpressions: ["social:keep tabs on"],
        hideTranslation: true,
        readingSeconds: 42,
      }),
    )
    const progress = loadReadingProgress(storage, "great-gatsby", "u-1")
    expect(progress.mode).toBe("sentence")
    expect(progress.view).toBe("paired")
    expect(progress.paragraphIndex).toBe(2)
    expect(progress.bookmarks).toEqual([1])
    expect(progress.hideTranslation).toBe(true)
    expect(progress.readingSeconds).toBe(42)
  })
})

describe("reading transitions", () => {
  const base = loadReadingProgress(memoryStorage(), "a")

  it("switchMode and switchView preserve position", () => {
    const positioned = setPosition(base, 2, 3)
    const sentence = switchMode(positioned, "sentence")
    expect(sentence.paragraphIndex).toBe(2)
    expect(sentence.sentenceIndex).toBe(3)
    const paired = switchView(sentence, "paired")
    expect(paired.paragraphIndex).toBe(2)
    expect(paired.sentenceIndex).toBe(3)
    expect(paired.view).toBe("paired")
  })

  it("setPosition marks paragraph and sentence read without duplicates", () => {
    const once = setPosition(base, 0, 0)
    const twice = setPosition(once, 0, 0)
    expect(twice.readParagraphs).toEqual([0])
    expect(twice.readSentences).toEqual([0])
  })

  it("toggleBookmark adds then removes", () => {
    const added = toggleBookmark(base, 1)
    expect(added.bookmarks).toEqual([1])
    expect(toggleBookmark(added, 1).bookmarks).toEqual([])
  })

  it("markExpression is identity-idempotent", () => {
    const added = markExpression(base, "social:break the ice")
    expect(markExpression(added, "social:break the ice")).toBe(added)
    expect(added.markedExpressions).toEqual(["social:break the ice"])
  })

  it("toggleHideTranslation is explicit", () => {
    expect(toggleHideTranslation(base, true).hideTranslation).toBe(true)
    expect(toggleHideTranslation(base, false).hideTranslation).toBe(false)
  })

  it("isReadingComplete requires all sentences read", () => {
    expect(isReadingComplete(base, 3)).toBe(false)
    const readAll = {
      ...base,
      readSentences: [0, 1, 2],
    }
    expect(isReadingComplete(readAll, 3)).toBe(true)
    expect(isReadingComplete(readAll, 4)).toBe(false)
  })
})
