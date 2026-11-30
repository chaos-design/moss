import { afterEach, describe, expect, it, vi } from "vitest"
import {
  type BrowserModelConfig,
  resolveProviderConfig,
} from "@/lib/server/browser-model-config"

const browserConfig: BrowserModelConfig = {
  apiKey: "browser-secret",
  baseUrl: "https://byo.example.com/v1",
  model: "byo-model",
  apiType: "chat-completions",
}

function clearServerConfig() {
  vi.stubEnv("AI_MODEL_SERVICES", "")
  vi.stubEnv("AI_API_KEY", "")
  vi.stubEnv("AI_BASE_URL", "")
  vi.stubEnv("AI_MODEL_NAME", "")
  vi.stubEnv("AI_MODEL", "")
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("resolveProviderConfig", () => {
  it("uses the learner's BYOK even when server keys are configured", () => {
    vi.stubEnv("AI_API_KEY", "server-secret")
    vi.stubEnv("AI_BASE_URL", "https://server.example.com/v1")
    vi.stubEnv("AI_MODEL_NAME", "server-model")

    const result = resolveProviderConfig(browserConfig)

    // 显式 BYOK 用的是学习者自己的密钥，不应被静默替换成服务端密钥并强制登录。
    expect(result.providerConfig).toMatchObject({
      apiKey: "browser-secret",
      baseUrl: "https://byo.example.com/v1",
      model: "byo-model",
    })
    expect(result.usingClientConfig).toBe(true)
  })

  it("falls back to the browser config when no server config is present", () => {
    clearServerConfig()

    const result = resolveProviderConfig(browserConfig)

    expect(result.providerConfig).toMatchObject({
      apiKey: "browser-secret",
      baseUrl: "https://byo.example.com/v1",
      model: "byo-model",
    })
    expect(result.usingClientConfig).toBe(true)
  })

  it("uses server config when the learner did not provide BYOK", () => {
    vi.stubEnv("AI_API_KEY", "server-secret")
    vi.stubEnv("AI_BASE_URL", "https://server.example.com/v1")
    vi.stubEnv("AI_MODEL_NAME", "server-model")

    const result = resolveProviderConfig()

    expect(result.providerConfig).toMatchObject({
      apiKey: "server-secret",
      baseUrl: "https://server.example.com/v1",
      model: "server-model",
    })
    expect(result.usingClientConfig).toBe(false)
  })

  it("returns null with no config from either source", () => {
    clearServerConfig()

    const result = resolveProviderConfig()

    expect(result.providerConfig).toBeNull()
    expect(result.usingClientConfig).toBe(false)
  })
})
