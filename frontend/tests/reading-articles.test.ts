import { describe, expect, it } from "vitest"
import {
  filterReadingArticles,
  flattenSentences,
  getReadingArticle,
  readingArticles,
} from "../src/lib/reading-articles"
import { splitIntoParagraphs } from "../src/lib/reading-import"

describe("reading article corpus", () => {
  it("exposes stable built-in slugs and bilingual paragraphs", () => {
    const ids = readingArticles.map((article) => article.articleKey)
    expect(new Set(ids).size).toBe(ids.length)
    for (const article of readingArticles) {
      expect(article.paragraphs.length).toBeGreaterThan(0)
      for (const paragraph of article.paragraphs) {
        expect(paragraph.english.trim()).not.toBe("")
        expect(paragraph.chinese.trim()).not.toBe("")
        expect(paragraph.sentences.length).toBeGreaterThan(0)
      }
    }
    expect(getReadingArticle("pride-and-prejudice")).toBeDefined()
    expect(getReadingArticle("nope")).toBeUndefined()
  })

  it("filters by level, query and category", () => {
    expect(filterReadingArticles({ level: "A2" }).every((a) => a.cefrLevel === "A2")).toBe(true)
    expect(
      filterReadingArticles({ category: "文学" }).every((a) => a.category === "文学"),
    ).toBe(true)
    expect(filterReadingArticles({ query: "盖茨比" }).map((a) => a.articleKey)).toContain(
      "great-gatsby",
    )
    expect(filterReadingArticles({ query: "zzzz-no-match" })).toEqual([])
  })

  it("flattens sentences with paragraph index", () => {
    const rows = flattenSentences(readingArticles[0])
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => typeof row.paragraphIndex === "number")).toBe(true)
    expect(rows.every((row) => row.english.trim().length > 0)).toBe(true)
  })
})

describe("splitIntoParagraphs", () => {
  it("splits pasted text into paragraphs and sentences locally", () => {
    const result = splitIntoParagraphs(
      "I woke up early. It was raining.\n\nThe market was busy. I bought some basil.",
    )
    expect(result.paragraphs).toHaveLength(2)
    expect(result.paragraphs[0].sentences).toHaveLength(2)
    expect(result.paragraphs[1].sentences).toHaveLength(2)
    expect(result.estimatedMinutes).toBeGreaterThanOrEqual(1)
  })

  it("pairs English and Chinese lines", () => {
    const result = splitIntoParagraphs("Would you like it hot?\n你想要热的吗？")
    expect(result.paragraphs[0].english).toContain("hot")
    expect(result.paragraphs[0].chinese).toContain("热")
  })

  it("returns empty preview for empty input", () => {
    expect(splitIntoParagraphs("").paragraphs).toEqual([])
  })
})
