// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  deleteCloudReadingWordNote: vi.fn(),
  loadCloudReadingWordNotes: vi.fn(),
  saveCloudReadingWordNote: vi.fn(),
  useAuth: vi.fn(),
}))

vi.mock("@/components/auth-provider", () => ({
  useAuth: mocks.useAuth,
}))

vi.mock("@/lib/reading-client", () => ({
  deleteCloudReadingWordNote: mocks.deleteCloudReadingWordNote,
  loadCloudReadingWordNotes: mocks.loadCloudReadingWordNotes,
  saveCloudReadingWordNote: mocks.saveCloudReadingWordNote,
}))

import { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import { getReadingWordNotesStorageKey } from "@/lib/reading-word-notes"

beforeEach(() => {
  window.localStorage.clear()
  mocks.useAuth.mockReset().mockReturnValue({ user: null })
  mocks.loadCloudReadingWordNotes
    .mockReset()
    .mockResolvedValue({ cloudAvailable: true, notes: [] })
  mocks.saveCloudReadingWordNote.mockReset().mockResolvedValue(true)
  mocks.deleteCloudReadingWordNote.mockReset().mockResolvedValue(true)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("useReadingWordNotes", () => {
  it("writes locally for anonymous learners", async () => {
    const { result } = renderHook(() => useReadingWordNotes("article-1"))
    await waitFor(() => expect(result.current.hydrated).toBe(true))

    let noteId = ""
    act(() => {
      noteId = result.current.ensureNote("break the ice", {
        paragraphIndex: 0,
        sentenceIndex: 1,
      }).clientId
    })

    expect(noteId).not.toBe("")
    expect(result.current.notes).toHaveLength(1)
    expect(result.current.syncState).toBe("local")
    expect(window.localStorage.getItem(getReadingWordNotesStorageKey())).toContain(noteId)
    expect(mocks.saveCloudReadingWordNote).not.toHaveBeenCalled()
  })

  it("merges cloud notes after hydration", async () => {
    mocks.useAuth.mockReturnValue({ user: { id: "u-1" } })
    mocks.loadCloudReadingWordNotes.mockResolvedValue({
      cloudAvailable: true,
      notes: [
        {
          clientId: "remote-1",
          articleKey: "article-1",
          phrase: "on the same page",
          normalizedPhrase: "on the same page",
          relatedPhrases: [],
          sourceParagraphIndex: 0,
          sourceSentenceIndex: 0,
          createdAt: "2026-12-11T00:00:00.000Z",
          updatedAt: "2026-12-11T00:00:00.000Z",
        },
      ],
    })

    const { result } = renderHook(() => useReadingWordNotes("article-1"))
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    expect(result.current.notes.map((note) => note.clientId)).toEqual(["remote-1"])
    expect(result.current.syncState).toBe("synced")
  })

  it("keeps local data when cloud sync fails", async () => {
    mocks.useAuth.mockReturnValue({ user: { id: "u-1" } })
    mocks.saveCloudReadingWordNote.mockRejectedValue(new Error("offline"))

    const { result } = renderHook(() => useReadingWordNotes("article-1"))
    await waitFor(() => expect(result.current.hydrated).toBe(true))
    act(() => {
      result.current.ensureNote("small talk", { paragraphIndex: 0, sentenceIndex: 0 })
    })

    await waitFor(() => expect(result.current.syncState).toBe("degraded"), { timeout: 3000 })
    expect(result.current.notes).toHaveLength(1)
    expect(window.localStorage.getItem(getReadingWordNotesStorageKey("u-1"))).toContain(
      "small talk",
    )
  })
})
