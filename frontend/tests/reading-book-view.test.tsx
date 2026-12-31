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

  it("renders paired pages and opens the lookup card for any word without writing progress", () => {
    const onSelectWord = vi.fn()
    const wordCard = {
      onImport: vi.fn(),
      speak: vi.fn(),
      stopSpeaking: vi.fn(),
      onAnalyze: vi.fn(),
    }
    render(
      <ReadingBookView
        article={article}
        progress={progress("paired", 2)}
        onSelectWord={onSelectWord}
        selectedWord=""
        fontSize={19}
        wordCard={wordCard}
      />,
    )
    expect(screen.getByLabelText("左页：第 3 段")).toBeDefined()
    expect(screen.getByText("本页仅一段")).toBeDefined()

    fireEvent.click(screen.getAllByRole("button", { name: "Alpha" })[0])
    // 普通单词只弹浮窗查释义，不切右侧词表、不写阅读进度。
    expect(onSelectWord).not.toHaveBeenCalled()
    expect(document.querySelector("[data-reader-card]")?.textContent).toContain("Alpha")
    expect(wordCard.stopSpeaking).not.toHaveBeenCalled()
  })

  it("highlights only the clicked occurrence of a repeated word", () => {
    const wordCard = {
      onImport: vi.fn(),
      speak: vi.fn(),
      stopSpeaking: vi.fn(),
      onAnalyze: vi.fn(),
    }
    render(
      <ReadingBookView
        article={article}
        progress={progress("scroll")}
        onSelectWord={vi.fn()}
        selectedWord=""
        fontSize={19}
        wordCard={wordCard}
      />,
    )

    // 三个段落都含 "Alpha"，点其中一个只应高亮该处。
    const alphas = screen.getAllByRole("button", { name: "Alpha" })
    expect(alphas).toHaveLength(3)

    fireEvent.click(alphas[1])

    const selected = document.querySelectorAll('[data-reader-word][style*="--reader-red"]')
    expect(selected).toHaveLength(1)
    expect(selected[0]?.textContent).toBe("Alpha")
  })

  it("highlights only the first occurrence when the word is selected elsewhere", () => {
    const wordCard = {
      onImport: vi.fn(),
      speak: vi.fn(),
      stopSpeaking: vi.fn(),
      onAnalyze: vi.fn(),
    }
    const view = render(
      <ReadingBookView
        article={article}
        progress={progress("scroll")}
        onSelectWord={vi.fn()}
        selectedWord=""
        fontSize={19}
        wordCard={wordCard}
      />,
    )

    // 右侧词表按文本选中同一个词时，正文只高亮第一处出现。
    view.rerender(
      <ReadingBookView
        article={article}
        progress={progress("scroll")}
        onSelectWord={vi.fn()}
        selectedWord="Alpha"
        fontSize={19}
        wordCard={wordCard}
      />,
    )

    const selected = document.querySelectorAll('[data-reader-word][style*="--reader-red"]')
    expect(selected).toHaveLength(1)
    expect(selected[0]?.textContent).toBe("Alpha")
  })
})
