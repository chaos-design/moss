import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  getAiProviderConfig,
  getDefaultAiModelService,
  getLocalModelServicesPath,
  parseAiModelServices,
  readLocalModelServices,
} from "@/lib/ai-provider"

const environmentKeys = [
  "AI_MODEL_SERVICES",
  "AI_DEFAULT_MODEL_SERVICE",
  "AI_API_KEY",
  "AI_API_TYPE",
  "AI_BASE_URL",
  "AI_EMBEDDING_MODEL",
  "AI_MODEL",
  "AI_MODEL_NAME",
  "LOCAL_MODEL_SERVICES_FILE",
] as const

const localDir = join(tmpdir(), `moss-model-services-${process.pid}`)
let localFile = ""

function writeLocalFile(content: string) {
  mkdirSync(localDir, { recursive: true })
  localFile = join(localDir, "model-services.json")
  writeFileSync(localFile, content, "utf8")
  vi.stubEnv("LOCAL_MODEL_SERVICES_FILE", localFile)
}

afterEach(() => {
  vi.unstubAllEnvs()
  if (localFile && existsSync(localFile)) {
    rmSync(localDir, { recursive: true, force: true })
  }
  localFile = ""
})

describe("parseAiModelServices", () => {
  it("parses the JSON array of model services", () => {
    vi.stubEnv(
      "AI_MODEL_SERVICES",
      JSON.stringify([
        {
          name: "primary",
          baseUrl: "https://api.deepseek.com/v1",
          apiKey: "sk-1",
          model: "deepseek-chat",
          apiType: "chat-completions",
        },
        {
          name: "backup",
          baseUrl: "https://open.bigmodel.cn/api/paas/v4",
          apiKey: "sk-2",
          model: "glm-4.5",
        },
      ]),
    )

    expect(parseAiModelServices()).toEqual([
      {
        name: "primary",
        baseUrl: "https://api.deepseek.com/v1",
        apiKey: "sk-1",
        model: "deepseek-chat",
        apiType: "chat-completions",
      },
      {
        name: "backup",
        baseUrl: "https://open.bigmodel.cn/api/paas/v4",
        apiKey: "sk-2",
        model: "glm-4.5",
      },
    ])
  })

  it("drops malformed entries and tolerates bad JSON", () => {
    vi.stubEnv(
      "AI_MODEL_SERVICES",
      JSON.stringify([
        { name: "ok", baseUrl: "https://api.deepseek.com/v1", apiKey: "k", model: "m" },
        { name: "", baseUrl: "https://api.openai.com/v1", apiKey: "k", model: "m" },
        { name: "bad-url", baseUrl: "not a url", apiKey: "k", model: "m" },
        "garbage",
      ]),
    )

    expect(parseAiModelServices().map((service) => service.name)).toEqual(["ok"])

    vi.stubEnv("AI_MODEL_SERVICES", "not-json")
    expect(parseAiModelServices()).toEqual([])

    vi.stubEnv("AI_MODEL_SERVICES", JSON.stringify({ name: "x" }))
    expect(parseAiModelServices()).toEqual([])
  })
})

describe("getDefaultAiModelService", () => {
  it("selects the default by name and falls back to the first service", () => {
    vi.stubEnv(
      "AI_MODEL_SERVICES",
      JSON.stringify([
        { name: "a", baseUrl: "https://api.deepseek.com/v1", apiKey: "k1", model: "m1" },
        { name: "b", baseUrl: "https://api.openai.com/v1", apiKey: "k2", model: "m2" },
      ]),
    )
    expect(getDefaultAiModelService()?.name).toBe("a")

    vi.stubEnv("AI_DEFAULT_MODEL_SERVICE", "b")
    expect(getDefaultAiModelService()?.name).toBe("b")

    vi.stubEnv("AI_DEFAULT_MODEL_SERVICE", "missing")
    expect(getDefaultAiModelService()?.name).toBe("a")
  })

  it("returns null when no services are configured", () => {
    for (const key of environmentKeys) {
      vi.stubEnv(key, "")
    }
    expect(getDefaultAiModelService()).toBeNull()
  })
})

describe("getAiProviderConfig with AI_MODEL_SERVICES", () => {
  it("prefers the default service over the legacy env vars", () => {
    vi.stubEnv(
      "AI_MODEL_SERVICES",
      JSON.stringify([
        {
          name: "svc",
          baseUrl: "https://api.deepseek.com/v1",
          apiKey: "sk-service",
          model: "deepseek-chat",
          apiType: "chat-completions",
        },
      ]),
    )
    vi.stubEnv("AI_DEFAULT_MODEL_SERVICE", "svc")
    vi.stubEnv("AI_BASE_URL", "https://api.example.com/v1")
    vi.stubEnv("AI_API_KEY", "legacy-key")
    vi.stubEnv("AI_MODEL_NAME", "legacy-model")

    expect(getAiProviderConfig()).toEqual({
      baseUrl: "https://api.deepseek.com/v1",
      apiKey: "sk-service",
      model: "deepseek-chat",
      apiType: "chat-completions",
    })
  })

  it("keeps the embedding model when using AI_MODEL_SERVICES", () => {
    vi.stubEnv(
      "AI_MODEL_SERVICES",
      JSON.stringify([
        {
          name: "svc",
          baseUrl: "https://api.deepseek.com/v1",
          apiKey: "sk-service",
          model: "deepseek-chat",
          apiType: "chat-completions",
        },
      ]),
    )
    vi.stubEnv("AI_DEFAULT_MODEL_SERVICE", "svc")
    vi.stubEnv("AI_EMBEDDING_MODEL", "text-embedding-3-small")

    expect(getAiProviderConfig()).toEqual({
      baseUrl: "https://api.deepseek.com/v1",
      apiKey: "sk-service",
      model: "deepseek-chat",
      apiType: "chat-completions",
      embeddingModel: "text-embedding-3-small",
    })
  })

  it("keeps the legacy path when AI_MODEL_SERVICES is empty or invalid", () => {
    vi.stubEnv("AI_MODEL_SERVICES", "")
    vi.stubEnv("AI_BASE_URL", "https://api.example.com/v1")
    vi.stubEnv("AI_API_KEY", "legacy-key")
    vi.stubEnv("AI_MODEL_NAME", "legacy-model")

    expect(getAiProviderConfig()).toEqual({
      baseUrl: "https://api.example.com/v1",
      apiKey: "legacy-key",
      model: "legacy-model",
      apiType: "chat-completions",
    })
  })
})

describe("readLocalModelServices", () => {
  it("reads services from the local file when env is unset", () => {
    writeLocalFile(
      JSON.stringify([
        { name: "local", baseUrl: "https://api.deepseek.com/v1", apiKey: "k", model: "m" },
      ]),
    )
    vi.stubEnv("AI_MODEL_SERVICES", "")
    expect(readLocalModelServices()).toEqual([
      { name: "local", baseUrl: "https://api.deepseek.com/v1", apiKey: "k", model: "m" },
    ])
  })

  it("returns empty when the file is missing", () => {
    vi.stubEnv("LOCAL_MODEL_SERVICES_FILE", join(localDir, "missing.json"))
    expect(readLocalModelServices()).toEqual([])
  })

  it("drops malformed entries and tolerates bad JSON", () => {
    writeLocalFile(
      JSON.stringify([
        { name: "ok", baseUrl: "https://api.openai.com/v1", apiKey: "k", model: "m" },
        { name: "", baseUrl: "https://api.openai.com/v1", apiKey: "k", model: "m" },
        "garbage",
      ]),
    )
    expect(readLocalModelServices().map((service) => service.name)).toEqual(["ok"])

    writeLocalFile("not-json")
    expect(readLocalModelServices()).toEqual([])
  })

  it("resolves the default path under the current working directory", () => {
    vi.stubEnv("LOCAL_MODEL_SERVICES_FILE", "")
    expect(getLocalModelServicesPath()).toBe(
      join(process.cwd(), ".local", "model-services.json"),
    )
  })
})

describe("getDefaultAiModelService with local file", () => {
  it("falls back to the local file when AI_MODEL_SERVICES is empty", () => {
    writeLocalFile(
      JSON.stringify([
        {
          name: "file-default",
          baseUrl: "https://api.deepseek.com/v1",
          apiKey: "k1",
          model: "m1",
        },
        { name: "file-alt", baseUrl: "https://api.openai.com/v1", apiKey: "k2", model: "m2" },
      ]),
    )
    vi.stubEnv("AI_MODEL_SERVICES", "")
    expect(getDefaultAiModelService()?.name).toBe("file-default")

    vi.stubEnv("AI_DEFAULT_MODEL_SERVICE", "file-alt")
    expect(getDefaultAiModelService()?.name).toBe("file-alt")
  })

  it("prefers the env service list over the local file", () => {
    writeLocalFile(
      JSON.stringify([
        { name: "from-file", baseUrl: "https://api.deepseek.com/v1", apiKey: "k", model: "m" },
      ]),
    )
    vi.stubEnv(
      "AI_MODEL_SERVICES",
      JSON.stringify([
        { name: "from-env", baseUrl: "https://api.openai.com/v1", apiKey: "k", model: "m" },
      ]),
    )
    expect(getDefaultAiModelService()?.name).toBe("from-env")
  })

  it("prefers the local file over legacy env vars when both env service list and legacy are unset", () => {
    writeLocalFile(
      JSON.stringify([
        {
          name: "svc",
          baseUrl: "https://api.deepseek.com/v1",
          apiKey: "sk-file",
          model: "deepseek-chat",
          apiType: "chat-completions",
        },
      ]),
    )
    vi.stubEnv("AI_MODEL_SERVICES", "")
    vi.stubEnv("AI_BASE_URL", "https://api.example.com/v1")
    vi.stubEnv("AI_API_KEY", "legacy-key")
    vi.stubEnv("AI_MODEL_NAME", "legacy-model")

    expect(getAiProviderConfig()).toEqual({
      baseUrl: "https://api.deepseek.com/v1",
      apiKey: "sk-file",
      model: "deepseek-chat",
      apiType: "chat-completions",
    })
  })
})
