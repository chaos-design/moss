import { describe, expect, it } from "vitest"
import {
  getPageCount,
  getPageIndex,
  getPageParagraphIndexes,
  getParagraphIndexForPage,
  getReadingStats,
  isReadingView,
  normalizeReadingPhrase,
} from "../src/lib/reading-page"
import type { ReadingArticle, ReadingProgress } from "../src/lib/reading-types"

function paragraph(index: number, vocabulary: string[]) {
  return {
    index,
    english: `Paragraph ${index}`,
    chinese: `第 ${index} 段`,
    sentences: [
      {
        index: 0,
        english: `Sentence ${index}`,
        chinese: `句子 ${index}`,
        vocabulary: vocabulary.map((text) => ({ text, note: "注释" })),
      },
    ],
  }
}

function article(): ReadingArticle {
  return {
    articleKey: "a",
    title: "A",
    source: "builtin",
    cefrLevel: "B1",
    category: "测试",
    tags: [],
    paragraphs: [
      paragraph(0, ["break the ice"]),
      paragraph(1, ["on the same page"]),
      paragraph(2, ["Keep an eye on"]),
    ],
    estimatedMinutes: 1,
  }
}

function progress(view: ReadingProgress["view"], paragraphIndex = 0): ReadingProgress {
  return {
    articleKey: "a",
    mode: "bilingual",
    view,
    paragraphIndex,
    sentenceIndex: 0,
    readParagraphs: [0, 1],
    readSentences: [0],
    bookmarks: [],
    markedExpressions: ["social:keep an eye on"],
    hideTranslation: false,
    readingSeconds: 0,
    updatedAt: "2026-12-11T00:00:00.000Z",
  }
}

describe("reading page derivation", () => {
  it("accepts only the three reading views", () => {
    expect(isReadingView("scroll")).toBe(true)
    expect(isReadingView("single")).toBe(true)
    expect(isReadingView("paired")).toBe(true)
    expect(isReadingView("book")).toBe(false)
  })

  it("derives page count and page index from paragraph position", () => {
    expect(getPageCount("scroll", 3)).toBe(1)
    expect(getPageCount("single", 3)).toBe(3)
    expect(getPageCount("paired", 3)).toBe(2)
    expect(getPageIndex("paired", 2, 3)).toBe(1)
    expect(getParagraphIndexForPage("paired", 1, 3)).toBe(2)
  })

  it("handles empty and odd paragraph counts", () => {
    expect(getPageCount("paired", 0)).toBe(1)
    expect(getPageParagraphIndexes("paired", 0, 0)).toEqual([])
    expect(getPageParagraphIndexes("paired", 2, 3)).toEqual([2])
    expect(getPageIndex("paired", 99, 3)).toBe(1)
  })

  it("normalizes phrases without lemmatization", () => {
    expect(normalizeReadingPhrase("  It's   fine “today” ")).toBe('it\'s fine "today"')
    expect(normalizeReadingPhrase("running")).not.toBe(normalizeReadingPhrase("run"))
  })

  it("derives page and book stats", () => {
    const stats = getReadingStats(article(), progress("paired", 2))
    expect(stats.pageParagraphs).toBe(0)
    expect(stats.bookParagraphs).toBe(2)
    expect(stats.bookSentences).toBe(1)
    expect(stats.uniqueVocabulary).toBe(3)
    expect(stats.markedExpressions).toBe(1)
  })
})
