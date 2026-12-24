import { describe, expect, it } from "vitest"
import { readingArticles } from "../src/lib/reading-articles"
import {
  createDemoGeneratedArticle,
  createReadingGenerationMessages,
  parseReadingGeneration,
} from "../src/lib/reading-generation"
import {
  parseReadingArticleInput,
  parseReadingImport,
  parseReadingProgressInput,
} from "../src/lib/reading-import"

const validArticle = {
  articleKey: "my-article",
  title: "My article",
  source: "imported",
  cefrLevel: "B1",
  category: "生活",
  tags: ["test"],
  summary: "summary",
  estimatedMinutes: 3,
  paragraphs: [
    {
      index: 0,
      english: "I woke up early.",
      chinese: "我很早醒来。",
      sentences: [
        {
          index: 0,
          english: "I woke up early.",
          chinese: "我很早醒来。",
          vocabulary: [{ text: "woke up", note: "醒来" }],
          grammarNote: "过去式",
        },
      ],
    },
  ],
}

describe("reading article validation", () => {
  it("accepts a complete article and defaults optional fields", () => {
    const article = parseReadingArticleInput({
      ...validArticle,
      source: undefined,
      summary: undefined,
    })
    expect(article).not.toBeNull()
    expect(article?.source).toBe("imported")
    expect(article?.estimatedMinutes).toBe(3)
    expect(article?.paragraphs[0].sentences[0].vocabulary).toEqual([
      { text: "woke up", note: "醒来" },
    ])
  })

  it("rejects invalid level, empty paragraphs and malformed sentences", () => {
    expect(parseReadingArticleInput({ ...validArticle, cefrLevel: "D1" })).toBeNull()
    expect(parseReadingArticleInput({ ...validArticle, paragraphs: [] })).toBeNull()
    expect(
      parseReadingArticleInput({
        ...validArticle,
        paragraphs: [{ index: 0, sentences: [{ index: 0 }] }],
      }),
    ).toBeNull()
  })

  it("validates progress input", () => {
    expect(parseReadingProgressInput(null)).toBeNull()
    const progress = parseReadingProgressInput({
      articleKey: "a",
      mode: "sentence",
      readSentences: [0, 1, "x"],
      bookmarks: [1],
    })
    expect(progress?.mode).toBe("sentence")
    expect(progress?.readSentences).toEqual([0, 1])
    expect(progress?.bookmarks).toEqual([1])
  })
})

describe("reading import preflight", () => {
  it("parses JSON array with duplicate detection", () => {
    const result = parseReadingImport(JSON.stringify([validArticle, validArticle]))
    expect(result.items).toHaveLength(1)
    expect(result.issues).toHaveLength(1)
    expect(result.issues[0].message).toContain("重复")
  })

  it("parses CSV with JSON paragraph column", () => {
    const csv = [
      "articleKey,title,cefrLevel,category,tags,summary,paragraphs,estimatedMinutes",
      `csv-article,CSV article,A2,职场,"work|daily",summary,"${JSON.stringify(
        validArticle.paragraphs,
      ).replace(/"/g, '""')}",2`,
    ].join("\n")
    const result = parseReadingImport(csv, "articles.csv")
    expect(result.items).toHaveLength(1)
    expect(result.items[0].tags).toEqual(["work", "daily"])
    expect(result.items[0].paragraphs).toHaveLength(1)
  })

  it("reports malformed JSON instead of throwing", () => {
    const result = parseReadingImport("{not json")
    expect(result.items).toEqual([])
    expect(result.issues[0].message).toContain("JSON")
  })
})

describe("reading generation", () => {
  it("builds prompts with normalized input", () => {
    const messages = createReadingGenerationMessages({
      topic: "  coffee   shop  ",
      cefrLevel: "B9",
      category: "",
    })
    expect(messages[1].content).toContain("coffee shop")
    expect(messages[1].content).toContain("B2")
    expect(messages[1].content).toContain("通用")
    expect(messages[0].content).toContain("450-700 English words")
  })

  it("keeps auto level selection at B2 or above", () => {
    const messages = createReadingGenerationMessages({
      topic: "remote work",
      cefrLevel: "auto",
      category: "auto",
    })
    expect(messages[1].content).toContain("never write below B2")
    expect(messages[1].content).toContain("Pick B2, C1 or C2")
  })

  it("parses fenced JSON generation output", () => {
    const article = parseReadingGeneration(
      `\`\`\`json\n${JSON.stringify(validArticle)}\n\`\`\``,
    )
    expect(article.articleKey).toBe("my-article")
  })

  it("creates a valid demo article", () => {
    const article = createDemoGeneratedArticle({
      topic: "rainy day",
      cefrLevel: "A2",
      category: "生活",
    })
    expect(article.paragraphs.length).toBeGreaterThan(0)
    expect(article.source).toBe("builtin")
    expect(readingArticles.some((entry) => entry.articleKey === article.articleKey)).toBe(true)
  })
})
