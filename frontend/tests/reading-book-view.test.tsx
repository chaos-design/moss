// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ReadingBookView } from "@/features/reading/reading-book-view"
import type { ReadingArticle, ReadingProgress, ReadingView } from "@/lib/reading-types"

const article: ReadingArticle = {
  articleKey: "a",
  title: "A",
  source: "builtin",
  cefrLevel: "B1",
  category: "测试",
  tags: [],
  estimatedMinutes: 1,
  paragraphs: [0, 1, 2].map((index) => ({
    index,
    english: `Alpha paragraph ${index}.`,
    chinese: `中文段落 ${index}。`,
    sentences: [
      {
        index: 0,
        english: `Alpha paragraph ${index}.`,
        chinese: `中文段落 ${index}。`,
        vocabulary: [],
      },
    ],
  })),
}

function progress(view: ReadingView, paragraphIndex = 0): ReadingProgress {
  return {
    articleKey: "a",
    mode: "bilingual",
    view,
    paragraphIndex,
    sentenceIndex: 0,
    readParagraphs: [],
    readSentences: [],
    bookmarks: [],
    markedExpressions: [],
    hideTranslation: false,
    readingSeconds: 0,
    updatedAt: "2026-12-11T00:00:00.000Z",
  }
}

afterEach(cleanup)

describe("ReadingBookView", () => {
  it("renders every paragraph in continuous scroll", () => {
    render(
      <ReadingBookView
        article={article}
        progress={progress("scroll")}
        onSelectWord={vi.fn()}
        selectedWord=""
        fontSize={19}
      />,
    )
    expect(screen.getByLabelText("第 1 段")).toBeDefined()
    expect(screen.getByLabelText("第 2 段")).toBeDefined()
    expect(screen.getByLabelText("第 3 段")).toBeDefined()
  })

  it("renders only the current paragraph in single-page view", () => {
    render(
      <ReadingBookView
        article={article}
        progress={progress("single", 2)}
        onSelectWord={vi.fn()}
        selectedWord=""
        fontSize={19}
      />,
    )
    expect(screen.queryByLabelText("第 1 段")).toBeNull()
    expect(screen.getByLabelText("第 3 段")).toBeDefined()
  })

  it("renders paired pages and reports the source paragraph on word click", () => {
    const onSelectWord = vi.fn()
    render(
      <ReadingBookView
        article={article}
        progress={progress("paired", 2)}
        onSelectWord={onSelectWord}
        selectedWord=""
        fontSize={19}
      />,
    )
    expect(screen.getByLabelText("左页：第 3 段")).toBeDefined()
    expect(screen.getByText("本页仅一段")).toBeDefined()

    fireEvent.click(screen.getAllByRole("button", { name: "Alpha" })[0])
    expect(onSelectWord).toHaveBeenCalledWith(
      "Alpha",
      expect.objectContaining({ english: "Alpha paragraph 2." }),
      2,
    )
  })
})
