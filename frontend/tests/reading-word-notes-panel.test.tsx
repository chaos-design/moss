// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  addPhrase: vi.fn(),
  ensureNote: vi.fn(),
  markDeleted: vi.fn(),
  removePhrase: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  updateNote: vi.fn(),
}))

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    info: vi.fn(),
    success: mocks.toastSuccess,
  },
}))

vi.mock("@/features/expressions/expression-generation-client", () => ({
  requestGeneratedExpressions: vi.fn(),
}))

import { ReadingWordNotesPanel } from "@/features/reading/reading-word-notes-panel"
import type { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import type { ReadingProgress } from "@/lib/reading-types"

const progress: ReadingProgress = {
  articleKey: "a",
  mode: "bilingual",
  view: "scroll",
  paragraphIndex: 0,
  sentenceIndex: 0,
  readParagraphs: [0],
  readSentences: [0],
  bookmarks: [],
  markedExpressions: [],
  hideTranslation: false,
  readingSeconds: 0,
  updatedAt: "2026-12-11T00:00:00.000Z",
}

const note = {
  clientId: "note-1",
  articleKey: "a",
  phrase: "break the ice",
  normalizedPhrase: "break the ice",
  relatedPhrases: [],
  sourceParagraphIndex: 0,
  sourceSentenceIndex: 0,
  createdAt: "2026-12-11T00:00:00.000Z",
  updatedAt: "2026-12-11T00:00:00.000Z",
}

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

function Harness() {
  return (
    <ReadingWordNotesPanel
      progress={progress}
      selectedWord="break the ice"
      selectedParagraphIndex={0}
      wordNotes={wordNotes()}
    />
  )
}

beforeEach(() => {
  mocks.ensureNote.mockReset().mockReturnValue(note)
  mocks.addPhrase.mockReset().mockReturnValue({ ok: true })
  mocks.updateNote.mockReset()
  mocks.markDeleted.mockReset()
  mocks.removePhrase.mockReset()
  mocks.toastSuccess.mockReset()
  mocks.toastError.mockReset()
})

afterEach(cleanup)

describe("ReadingWordNotesPanel", () => {
  it("opens an anchored floating panel instead of a modal dialog", () => {
    render(<Harness />)

    // 未展开时表单不在 DOM 中。
    expect(screen.queryByLabelText("词组")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "相关词组" }))

    expect(screen.getByLabelText("词组")).toBeTruthy()
    expect(screen.getByText(/补充可迁移的表达/)).toBeTruthy()
    // 浮窗不是模态弹窗：不出现 aria-modal 遮罩层，页面其余部分不被接管。
    expect(document.querySelector("[aria-modal='true']")).toBeNull()
    expect(document.querySelector("[data-slot='popover-content']")).toBeTruthy()
  })

  it("adds a related phrase from the floating panel", () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole("button", { name: "相关词组" }))

    fireEvent.change(screen.getByLabelText("词组"), {
      target: { value: "small talk" },
    })
    fireEvent.click(screen.getByRole("button", { name: /补充词组/ }))

    expect(mocks.ensureNote).toHaveBeenCalledWith(
      "break the ice",
      expect.objectContaining({ paragraphIndex: 0 }),
    )
    expect(mocks.addPhrase).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: "note-1" }),
      expect.objectContaining({ phrase: "small talk" }),
    )
    expect(mocks.toastSuccess).toHaveBeenCalled()
  })

  it("closes the floating panel from the top-right close button", () => {
    render(<Harness />)
    const trigger = screen.getByRole("button", { name: "相关词组" })

    fireEvent.click(trigger)
    expect(screen.getByText(/补充可迁移的表达/)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "关闭相关词组浮窗" }))

    expect(screen.queryByText(/补充可迁移的表达/)).toBeNull()
    expect(trigger.getAttribute("aria-expanded")).toBe("false")
  })
})
