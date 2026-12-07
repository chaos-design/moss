import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const getSupabaseServerClient = vi.hoisted(() => vi.fn())

vi.mock("@/lib/supabase/server", () => ({
  getSupabaseServerClient,
}))

import { POST } from "@/app/api/expressions/translate/route"
import { getModelConfigPublicKey } from "@/lib/model-config-crypto"
import {
  encryptModelConfigWithKey,
  type ModelConfigEnvelope,
} from "@/lib/model-config-envelope"
import { resetRateLimitStore } from "@/lib/server/rate-limit"

function createRequest(
  examples: unknown = ["Could you keep an eye on my bag?"],
  modelConfigEnvelope?: ModelConfigEnvelope,
) {
  return new Request("https://moss.local/api/expressions/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ examples, modelConfigEnvelope }),
  })
}

function createSupabase(userId: string | null) {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: userId ? { id: userId } : null },
        error: null,
      }),
    },
  }
}

function mockProvider(content: string) {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 }),
    )
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

beforeEach(() => {
  resetRateLimitStore()
  vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "")
  vi.stubEnv("AI_BASE_URL", "")
  vi.stubEnv("AI_API_KEY", "")
  vi.stubEnv("AI_MODEL_NAME", "")
  getSupabaseServerClient.mockReset()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("POST /api/expressions/translate", () => {
  it("rejects malformed, empty or oversized example input", async () => {
    const malformed = await POST(
      new Request("https://moss.local/api/expressions/translate", {
        method: "POST",
        body: "{broken",
      }),
    )
    const empty = await POST(createRequest([]))
    const nonString = await POST(createRequest([{ example: "no" }]))

    expect(malformed.status).toBe(400)
    expect(empty.status).toBe(400)
    expect(nonString.status).toBe(400)
  })

  it("returns demo translations without calling a provider", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO_MODE", "true")
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    const response = await POST(createRequest(["call it a day?", "hit the road?"]))
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.data.translations).toHaveLength(2)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("requires login when no browser model config is supplied", async () => {
    getSupabaseServerClient.mockResolvedValue(createSupabase(null))

    const response = await POST(createRequest())

    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ error: { code: "unauthorized" } })
  })

  it("translates examples with an encrypted browser model config", async () => {
    getSupabaseServerClient.mockResolvedValue(createSupabase(null))
    const envelope = await encryptModelConfigWithKey(
      {
        apiKey: "browser-secret",
        baseUrl: "https://api.example.com/v1",
        model: "example-model",
        apiType: "chat-completions",
      },
      getModelConfigPublicKey(),
    )
    const fetchMock = mockProvider(
      JSON.stringify([{ translation: "能帮我看一下包吗？" }]),
    )

    const response = await POST(createRequest(["Could you keep an eye on my bag?"], envelope))
    const payload = await response.json()

    expect(response.status).toBe(200)
    expect(payload.data.translations).toEqual(["能帮我看一下包吗？"])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("does not expose provider failure details", async () => {
    getSupabaseServerClient.mockResolvedValue(createSupabase(null))
    const envelope = await encryptModelConfigWithKey(
      {
        apiKey: "browser-secret",
        baseUrl: "https://api.example.com/v1",
        model: "example-model",
        apiType: "chat-completions",
      },
      getModelConfigPublicKey(),
    )
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 502 })))

    const response = await POST(createRequest(["Could you keep an eye on my bag?"], envelope))

    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({
      error: { code: "provider_unavailable" },
    })
  })
})
