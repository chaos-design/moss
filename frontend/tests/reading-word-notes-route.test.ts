import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  deleteReadingWordNoteInCloud: vi.fn(),
  getSupabaseServerClient: vi.fn(),
  listReadingWordNotesFromCloud: vi.fn(),
  upsertReadingWordNoteInCloud: vi.fn(),
}))

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServerClient: mocks.getSupabaseServerClient,
}))

vi.mock("@/lib/server/reading-word-notes-repository", () => ({
  deleteReadingWordNoteInCloud: mocks.deleteReadingWordNoteInCloud,
  listReadingWordNotesFromCloud: mocks.listReadingWordNotesFromCloud,
  upsertReadingWordNoteInCloud: mocks.upsertReadingWordNoteInCloud,
}))

import { DELETE, GET, PUT } from "@/app/api/reading/word-notes/route"
import type { ReadingWordNote } from "@/lib/reading-types"
import { resetRateLimitStore } from "@/lib/server/rate-limit"

const note: ReadingWordNote = {
  clientId: "note-1",
  articleKey: "article-1",
  phrase: "break the ice",
  normalizedPhrase: "break the ice",
  relatedPhrases: [],
  sourceParagraphIndex: 0,
  sourceSentenceIndex: 0,
  createdAt: "2026-12-11T00:00:00.000Z",
  updatedAt: "2026-12-11T00:00:00.000Z",
}

function createSupabase(userId: string | null = "user-1", limited = false) {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: userId ? { id: userId } : null },
        error: null,
      }),
    },
    rpc: vi.fn().mockResolvedValue({
      data: [{ limited, remaining: limited ? 0 : 119, reset_at: "2026-12-11T12:00:00.000Z" }],
      error: null,
    }),
  }
}

function putRequest(value: unknown) {
  return new Request("https://moss.local/api/reading/word-notes", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ note: value }),
  })
}

beforeEach(() => {
  resetRateLimitStore()
  vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "")
  mocks.getSupabaseServerClient.mockReset().mockResolvedValue(createSupabase())
  mocks.listReadingWordNotesFromCloud.mockReset().mockResolvedValue([note])
  mocks.upsertReadingWordNoteInCloud.mockReset().mockResolvedValue(undefined)
  mocks.deleteReadingWordNoteInCloud.mockReset().mockResolvedValue(undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("/api/reading/word-notes", () => {
  it("returns user-scoped notes for an article", async () => {
    const response = await GET(
      new Request("https://moss.local/api/reading/word-notes?articleKey=article-1"),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      data: { cloudAvailable: true, notes: [note] },
    })
    expect(mocks.listReadingWordNotesFromCloud).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1", articleKey: "article-1" }),
    )
  })

  it("rejects invalid transport input before authentication", async () => {
    expect((await GET(new Request("https://moss.local/api/reading/word-notes"))).status).toBe(
      400,
    )
    expect((await PUT(putRequest({ ...note, normalizedPhrase: "wrong" }))).status).toBe(400)
    expect(
      (await DELETE(new Request("https://moss.local/api/reading/word-notes"))).status,
    ).toBe(400)
    expect(mocks.getSupabaseServerClient).not.toHaveBeenCalled()
  })

  it("upserts and tombstones notes", async () => {
    const put = await PUT(putRequest(note))
    expect(put.status).toBe(200)
    expect(mocks.upsertReadingWordNoteInCloud).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        note: expect.objectContaining({ clientId: "note-1" }),
      }),
    )

    const del = await DELETE(
      new Request("https://moss.local/api/reading/word-notes?clientId=note-1"),
    )
    expect(del.status).toBe(200)
    expect(mocks.deleteReadingWordNoteInCloud).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1", clientId: "note-1" }),
    )
  })

  it("returns 401 for anonymous users and 429 when rate limited", async () => {
    mocks.getSupabaseServerClient.mockResolvedValueOnce(createSupabase(null))
    expect(
      (await GET(new Request("https://moss.local/api/reading/word-notes?articleKey=article-1")))
        .status,
    ).toBe(401)

    resetRateLimitStore()
    mocks.getSupabaseServerClient.mockResolvedValueOnce(createSupabase("user-1", true))
    const limited = await PUT(putRequest(note))
    expect(limited.status).toBe(429)
  })

  it("returns demo responses without touching the database", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "true")
    const response = await GET(
      new Request("https://moss.local/api/reading/word-notes?articleKey=article-1"),
    )
    expect(response.status).toBe(200)
    expect((await response.json()).data.cloudAvailable).toBe(false)
    expect(mocks.getSupabaseServerClient).not.toHaveBeenCalled()
  })
})
