// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  addPhrase: vi.fn(),
  ensureNote: vi.fn(),
  markDeleted: vi.fn(),
  matchPhraseToLibrary: vi.fn(),
  push: vi.fn(),
  recordExpressionStudy: vi.fn(),
  removePhrase: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
  toastSuccess: vi.fn(),
  updateNote: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    info: mocks.toastInfo,
    success: mocks.toastSuccess,
  },
}))

vi.mock("@/components/learning-memory-provider", () => ({
  useLearningMemory: () => ({ recordExpressionStudy: mocks.recordExpressionStudy }),
}))

vi.mock("@/lib/reading-selection", () => ({
  buildReadingSelection: (input: Record<string, unknown>) => ({
    phrase: String(input.phrase ?? ""),
    normalizedPhrase: "break the ice",
    articleKey: String(input.articleKey ?? ""),
    paragraphIndex: Number(input.paragraphIndex ?? 0),
    sentenceIndex: Number(input.sentenceIndex ?? 0),
    sourceSentence: "source",
    sourceTranslation: "译文",
  }),
  matchPhraseToLibrary: mocks.matchPhraseToLibrary,
}))

vi.mock("@/features/reading/reading-quick-import", () => ({
  ReadingQuickImportDialog: () => null,
}))

import { ReadingAnalysisPanel } from "@/features/reading/reading-analysis-panel"
import type { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import type {
  ReadingArticle,
  ReadingPanelTab,
  ReadingProgress,
  ReadingSentence,
} from "@/lib/reading-types"

const panelTabs = [
  { value: "words" as const, label: "单词" },
  { value: "sentences" as const, label: "句子" },
  { value: "stats" as const, label: "统计" },
]

const article: ReadingArticle = {
  articleKey: "a",
  title: "A",
  source: "builtin",
  cefrLevel: "B1",
  category: "测试",
  tags: [],
  estimatedMinutes: 1,
  paragraphs: [
    {
      index: 0,
      english: "Break the ice.",
      chinese: "打破僵局。",
      sentences: [
        {
          index: 0,
          english: "Break the ice.",
          chinese: "打破僵局。",
          vocabulary: [{ text: "break the ice", note: "打破僵局" }],
          grammarNote: "祈使句",
          usageNote: "社交开场",
        },
      ],
    },
  ],
}

const progress: ReadingProgress = {
  articleKey: "a",
  mode: "bilingual",
  view: "scroll",
  paragraphIndex: 0,
  sentenceIndex: 0,
  readParagraphs: [0],
  readSentences: [0],
  bookmarks: [],
  markedExpressions: ["social:break the ice"],
  hideTranslation: false,
  readingSeconds: 0,
  updatedAt: "2026-12-11T00:00:00.000Z",
}

const sentence: ReadingSentence = article.paragraphs[0].sentences[0]

function wordNotes(): ReturnType<typeof useReadingWordNotes> {
  return {
    notes: [],
    hydrated: true,
    syncState: "synced",
    storageKey: "moss:reading-word-notes:v1",
    ensureNote: mocks.ensureNote,
    updateNote: mocks.updateNote,
    markDeleted: mocks.markDeleted,
    addPhrase: mocks.addPhrase,
    removePhrase: mocks.removePhrase,
  } as unknown as ReturnType<typeof useReadingWordNotes>
}

function Harness({ initialTab = "words" }: { initialTab?: ReadingPanelTab }) {
  const [tab, setTab] = useState<ReadingPanelTab>(initialTab)
  return (
    <ReadingAnalysisPanel
      article={article}
      progress={progress}
      selectedWord="break the ice"
      sentence={sentence}
      selectedParagraphIndex={0}
      activeTab={tab}
      onTabChange={setTab}
      wordNotes={wordNotes()}
      panelTabs={panelTabs}
    />
  )
}

beforeEach(() => {
  mocks.matchPhraseToLibrary
    .mockReset()
    .mockReturnValue({ matched: false, phrase: "break the ice" })
  mocks.ensureNote.mockReset().mockReturnValue({
    clientId: "note-1",
    articleKey: "a",
    phrase: "break the ice",
    normalizedPhrase: "break the ice",
    relatedPhrases: [],
    sourceParagraphIndex: 0,
    sourceSentenceIndex: 0,
    createdAt: "2026-12-11T00:00:00.000Z",
    updatedAt: "2026-12-11T00:00:00.000Z",
  })
  mocks.addPhrase.mockReset().mockReturnValue({ ok: true })
  mocks.updateNote.mockReset()
  mocks.markDeleted.mockReset()
  mocks.removePhrase.mockReset()
  mocks.toastSuccess.mockReset()
  mocks.toastError.mockReset()
})

afterEach(cleanup)

describe("ReadingAnalysisPanel", () => {
  it("switches between word, sentence and stats tabs", () => {
    render(<Harness />)
    // 相关词组入口已移到正文区中央（由 workspace 挂载），面板内不再渲染。
    expect(screen.queryByText("相关词组")).toBeNull()

    fireEvent.click(screen.getByRole("tab", { name: "句子" }))
    expect(screen.getByText("社交开场")).toBeDefined()

    fireEvent.click(screen.getByRole("tab", { name: "统计" }))
    expect(screen.getByText("本页已读段落")).toBeDefined()
    expect(screen.getByText("不重复词汇")).toBeDefined()
  })

  it("toggles a page word row in the word tab", () => {
    render(<Harness />)
    // 相关词组表单已迁到正文区的浮窗组件；此处验证面板词表行仍可展开/收起。
    // 正文选中词会自动展开对应行。
    const phraseRow = screen.getByRole("button", { name: /break the ice/ })
    expect(phraseRow.getAttribute("aria-expanded")).toBe("true")

    fireEvent.click(phraseRow)

    expect(phraseRow.getAttribute("aria-expanded")).toBe("false")
  })
})
