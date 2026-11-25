// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SpeechServiceCard } from "@/features/settings/speech-service-card"
import { setAsrConfig } from "@/features/speech/use-asr-config"
import { setLocalServiceConfig } from "@/features/speech/use-local-service-config"
import { setSpeechConfig } from "@/features/speech/use-speech-config"
import { setTtsConfig } from "@/features/speech/use-tts-config"
import { defaultAsrEngine } from "@/lib/asr-config"
import {
  defaultLocalServiceConfig,
  localServiceConfigStorageKey,
} from "@/lib/local-service-config"
import {
  defaultSpeechConfig,
  getDefaultFishAudioEndpoint,
  getDefaultFishAudioModel,
  getDefaultLocalApiModel,
  isLoopbackSpeechEndpoint,
  speechConfigStorageKey,
} from "@/lib/speech-config"
import { defaultTtsConfig } from "@/lib/tts-config"

function storedConfig() {
  return JSON.parse(window.localStorage.getItem(speechConfigStorageKey) ?? "{}")
}

function selectOption(label: string, optionName: string) {
  fireEvent.click(screen.getByRole("combobox", { name: label }))
  // 本机服务选项同时展示地址，按标签前缀匹配，避免把地址写进每个调用点。
  const name = new RegExp(`^${optionName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`)
  const option = screen.getByRole("option", { name })
  fireEvent.pointerDown(option, { pointerType: "mouse" })
  fireEvent.click(option)
}

function selectTransport(label: string, optionName: string) {
  selectOption(label, optionName)
}

function selectApiTransportForBothServices() {
  selectTransport("语音识别接入方式", "HTTP API")
  selectTransport("语音合成接入方式", "HTTP API")
}

function localServiceConfig() {
  return JSON.parse(
    window.localStorage.getItem(localServiceConfigStorageKey) ?? "{}",
  ) as Record<string, Record<string, string>>
}

beforeEach(() => {
  window.localStorage.clear()
  setSpeechConfig(() => defaultSpeechConfig)
  setAsrConfig(() => defaultAsrEngine)
  setTtsConfig(() => defaultTtsConfig)
  setLocalServiceConfig(() => defaultLocalServiceConfig)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("SpeechServiceCard", () => {
  it("starts on the local transports and names the address in use", () => {
    render(<SpeechServiceCard />)

    // 本机接入会把当前引擎/音色附在生效配置后，与对话页共享同一份配置。
    expect(
      screen.getByText("本机 ASR 服务 · ws://127.0.0.1:5580/v1/asr/stream · 引擎 SenseVoice"),
    ).toBeTruthy()
    expect(screen.getByText("本机 TTS 服务 · http://127.0.0.1:5578 · 音色 Heart")).toBeTruthy()
    // 本机服务地址是下拉选择，默认值来自 MOSS 本机服务可用项，不再接受手填地址。
    expect(
      screen.getByRole("combobox", { name: "语音识别本机服务地址" }).textContent,
    ).toContain("本机 ASR 服务")
    expect(
      screen.getByRole("combobox", { name: "语音合成本机服务地址" }).textContent,
    ).toContain("本机 TTS 网关")
    expect(screen.queryByLabelText("语音识别API 密钥")).toBeNull()
  })

  it("stores an HTTP API configuration per service in the browser only", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.change(screen.getByLabelText("语音识别接口地址"), {
      target: { value: "https://speech.example.com/v1" },
    })
    fireEvent.change(screen.getByLabelText("语音识别模型"), {
      target: { value: "whisper-large-v3" },
    })
    fireEvent.change(screen.getByLabelText("语音识别API 密钥"), {
      target: { value: "sk-test" },
    })

    const stored = storedConfig()
    expect(stored.asr.transport).toBe("api")
    expect(stored.asr.endpoint).toBe("https://speech.example.com/v1")
    expect(stored.asr.model).toBe("whisper-large-v3")
    expect(stored.asr.apiKey).toBe("sk-test")
    expect(stored.tts.transport).toBe("api")
    // The credential lives in the speech config only, never in learning memory.
    expect(window.localStorage.getItem("moss:learning-memory:v1")).toBeNull()
  })

  it("applies the loopback interface preset to ASR and TTS without dropping the API key", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.change(screen.getByLabelText("语音识别API 密钥"), {
      target: { value: "local-token" },
    })
    fireEvent.click(screen.getByRole("button", { name: "使用语音识别ElevenLabs 适配器" }))
    fireEvent.click(screen.getByRole("button", { name: "使用语音合成ElevenLabs 适配器" }))

    const stored = storedConfig()
    expect(stored.asr.transport).toBe("api")
    expect(stored.tts.transport).toBe("api")
    expect(isLoopbackSpeechEndpoint(stored.asr.endpoint)).toBe(true)
    expect(isLoopbackSpeechEndpoint(stored.tts.endpoint)).toBe(true)
    expect(stored.asr.model).toBe(getDefaultLocalApiModel("asr"))
    expect(stored.tts.model).toBe(getDefaultLocalApiModel("tts"))
    expect(stored.asr.apiKey).toBe("local-token")
    expect(screen.getAllByText(/（本机接口）/)).toHaveLength(2)
  })

  it("clears the adapter access token when a preset switches to a third-party endpoint", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.change(screen.getByLabelText("语音识别API 密钥"), {
      target: { value: "adapter-access-token" },
    })
    fireEvent.click(screen.getByRole("button", { name: "使用语音识别OpenAI 官方" }))

    const stored = storedConfig()
    expect(stored.asr.endpoint).toBe("https://api.openai.com/v1")
    expect(stored.asr.apiKey).toBe("")
  })

  it("keeps the API key field available on a loopback preset so an adapter access token can be filled in", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    // 先应用本机适配器预设（此路径下访问令牌字段此前被隐藏，导致无法补填）。
    fireEvent.click(screen.getByRole("button", { name: "使用语音识别ElevenLabs 适配器" }))
    fireEvent.click(screen.getByRole("button", { name: "使用语音合成ElevenLabs 适配器" }))

    // 回环端点仍保留可选密钥字段：直接补填适配器的访问令牌。
    fireEvent.change(screen.getByLabelText("语音识别API 密钥"), {
      target: { value: "adapter-access-token" },
    })

    const stored = storedConfig()
    expect(isLoopbackSpeechEndpoint(stored.asr.endpoint)).toBe(true)
    expect(stored.asr.apiKey).toBe("adapter-access-token")
    // 字段说明点明令牌来源，而不是笼统的「无需填写」；两个服务均为回环，说明各出现一次。
    expect(screen.getAllByText(/访问令牌/)).toHaveLength(2)
  })

  it("applies the Fish Audio preset with its own loopback address and models", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.click(screen.getByRole("button", { name: "使用语音识别Fish Audio 适配器" }))
    fireEvent.click(screen.getByRole("button", { name: "使用语音合成Fish Audio 适配器" }))

    const stored = storedConfig()
    expect(stored.asr.endpoint).toBe(getDefaultFishAudioEndpoint("asr"))
    expect(stored.tts.endpoint).toBe(getDefaultFishAudioEndpoint("tts"))
    expect(stored.asr.endpoint).toBe("http://127.0.0.1:5584/v1")
    expect(stored.asr.model).toBe(getDefaultFishAudioModel("asr"))
    expect(stored.tts.model).toBe(getDefaultFishAudioModel("tts"))
    expect(stored.asr.model).toBe("transcribe-1-pro")
    expect(stored.tts.model).toBe("s2.1-pro-free")
    expect(screen.getAllByText(/（本机接口）/)).toHaveLength(2)
  })

  it("persists the API synthesis voice declared by the unified field policy", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.change(screen.getByLabelText("语音合成音色"), {
      target: { value: " 9a9cf47702da476aa4629e2506d4a857 " },
    })

    expect(storedConfig().tts.voice).toBe("9a9cf47702da476aa4629e2506d4a857")
    expect(screen.getByText(/音色 9a9cf47702da476aa4629e2506d4a857/)).toBeTruthy()
  })

  it("describes an empty API voice truthfully instead of claiming an alloy default", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    // 回环适配器留空 = 适配器服务端默认音色接管，不是 alloy。
    fireEvent.click(screen.getByRole("button", { name: "使用语音合成ElevenLabs 适配器" }))
    expect(screen.getByText(/音色留空，由服务端默认音色接管/)).toBeTruthy()

    // 公网接口留空没有服务端默认可依赖：如实提示云端服务通常必填。
    fireEvent.change(screen.getByLabelText("语音合成接口地址"), {
      target: { value: "https://api.openai.com/v1" },
    })
    expect(screen.getByText(/音色留空（云端服务通常必填）/)).toBeTruthy()
  })

  it("configures the local ASR engine from the same field policy as the conversation page", () => {
    render(<SpeechServiceCard />)

    const combo = screen.getByRole("combobox", { name: "选择语音识别引擎" })
    fireEvent.click(combo)
    const option = screen.getByRole("option", { name: "Qwen3-ASR" })
    fireEvent.pointerDown(option, { pointerType: "mouse" })
    fireEvent.click(option)

    const stored = JSON.parse(window.localStorage.getItem("moss:asr-config:v1") ?? "{}") as {
      engine?: string
    }
    expect(stored.engine).toBe("qwen3-asr")
    expect(screen.getByText(/引擎 Qwen3-ASR/)).toBeTruthy()
  })

  it("tests the recognition endpoint with the built-in tone before the learner speaks", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { text: "Could I get a latte?" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    vi.stubGlobal("fetch", fetchMock)
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.click(screen.getByRole("button", { name: "测试识别接口" }))

    await waitFor(() =>
      expect(
        screen.getByText(/语音识别接口可用，返回文本：「Could I get a latte\?」。/),
      ).toBeTruthy(),
    )
    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe("/api/speech/asr")
    const body = JSON.parse(String(init.body)) as { audioBase64: string; mimeType: string }
    expect(body.mimeType).toBe("audio/wav")
    // 内置测试音频必须是合法 WAV 容器（RIFF 魔数），避免把坏请求当成服务故障。
    expect(atob(body.audioBase64).slice(0, 4)).toBe("RIFF")
  })

  it("reports an unreachable recognition endpoint without breaking the form", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 502 })))
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.click(screen.getByRole("button", { name: "测试识别接口" }))

    await waitFor(() =>
      expect(screen.getByText("语音识别接口不可用：接口返回 502")).toBeTruthy(),
    )
    expect(screen.getByLabelText("语音识别接入方式")).toBeTruthy()
  })

  it("warns when an API endpoint is not reachable over a public HTTPS address", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.change(screen.getByLabelText("语音识别接口地址"), {
      target: { value: "http://speech.example.com/v1" },
    })

    expect(screen.getAllByText("接口地址需要是 HTTPS 公网地址，或本机回环地址。")).toHaveLength(
      1,
    )
  })

  it("switches a service to the browser engine without asking for credentials", () => {
    render(<SpeechServiceCard />)

    selectTransport("语音识别接入方式", "浏览器引擎")
    selectTransport("语音合成接入方式", "浏览器引擎")

    expect(screen.queryByLabelText("语音识别API 密钥")).toBeNull()
    expect(storedConfig().asr.transport).toBe("browser")
    expect(storedConfig().tts.transport).toBe("browser")
    expect(
      screen
        .getAllByRole("button", { name: "无需测试" })
        .every((button) => button.hasAttribute("disabled")),
    ).toBe(true)
  })

  it("checks the local services instead of sending a request through the API route", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            services: [
              { id: "moss-asr", label: "本机 ASR 服务", kinds: ["asr"], ready: true },
              { id: "moss-tts", label: "本机 TTS 网关", kinds: ["tts"], ready: false },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    vi.stubGlobal("fetch", fetchMock)
    render(<SpeechServiceCard />)

    fireEvent.click(screen.getByRole("button", { name: "检测本机识别服务" }))

    await waitFor(() =>
      expect(screen.getByText("本机识别服务端口在线：本机 ASR 服务。")).toBeTruthy(),
    )
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/speech/services")
  })

  it("explains which local service is missing when nothing is running", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            data: {
              services: [
                { id: "moss-tts", label: "本机 TTS 网关", kinds: ["tts"], ready: false },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    )
    render(<SpeechServiceCard />)

    fireEvent.click(screen.getByRole("button", { name: "检测本机合成服务" }))

    await waitFor(() =>
      expect(
        screen.getByText("本机合成服务均未启动：先运行 pnpm tts:start，再点「重新检测」。"),
      ).toBeTruthy(),
    )
  })

  it("tells a running adapter missing its API key apart from a stopped one", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            data: {
              services: [
                {
                  id: "moss-tts",
                  label: "本机 TTS 网关",
                  kinds: ["tts"],
                  ready: false,
                  state: "down",
                },
                {
                  id: "local-api",
                  label: "ElevenLabs 适配器",
                  kinds: ["asr", "tts"],
                  ready: false,
                  state: "unconfigured",
                },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    )
    render(<SpeechServiceCard />)

    fireEvent.click(screen.getByRole("button", { name: "检测本机合成服务" }))

    // 徽章区分「已启动·缺密钥」与「未启动」，并指出密钥该写到哪个文件。
    await waitFor(() => expect(screen.getByText(/已启动·缺密钥/)).toBeTruthy())
    expect(screen.getByText(/ELEVENLABS_API_KEY/).textContent).toContain(
      "backend/services/elevenlabs/.env.local",
    )
    expect(screen.getByText(/本机 TTS 网关未启动/)).toBeTruthy()
    expect(
      screen.getByText(
        "本机合成适配器已启动但缺密钥：按上方「本机服务」提示补齐密钥并重启适配器，再点「重新检测」。",
      ),
    ).toBeTruthy()
  })

  it("verifies the synthesis endpoint through the diagnostic route", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          contentType: "audio/mpeg",
          bytes: 2048,
          durationMs: 321,
          model: "tts-1",
          voice: "alloy",
          format: "mp3",
          checks: { audioContentType: true, plausiblePayload: true },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    vi.stubGlobal("fetch", fetchMock)
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()
    fireEvent.change(screen.getByLabelText("语音合成接口地址"), {
      target: { value: "https://speech.example.com/v1" },
    })

    fireEvent.click(screen.getByRole("button", { name: "测试合成接口" }))

    await waitFor(() =>
      expect(
        screen.getByText(/语音合成接口可用，音频已正常返回。audio\/mpeg · 2.0 KB · 321 ms/),
      ).toBeTruthy(),
    )
    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe("/api/speech/tts/test")
    expect(JSON.parse(String(init.body)).text).toContain("Moss")
  })

  it("sends the configured synthesis voice to the diagnostic route, not a forced default", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          contentType: "audio/mpeg",
          bytes: 100,
          durationMs: 10,
          checks: { audioContentType: true, plausiblePayload: true },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    )
    vi.stubGlobal("fetch", fetchMock)
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()
    fireEvent.change(screen.getByLabelText("语音合成音色"), {
      target: { value: "9a9cf47702da" },
    })

    fireEvent.click(screen.getByRole("button", { name: "测试合成接口" }))

    await waitFor(() => {
      expect(screen.getByText(/语音合成接口可用/)).toBeTruthy()
    })
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body)).voice).toBe("9a9cf47702da")
  })

  it("reports an unreachable synthesis endpoint without breaking the form", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 502 })))
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.click(screen.getByRole("button", { name: "测试合成接口" }))

    await waitFor(() =>
      expect(screen.getByText("语音合成接口不可用：接口返回 502")).toBeTruthy(),
    )
    expect(screen.getByLabelText("语音合成接入方式")).toBeTruthy()
  })

  it("surfaces the diagnostic error code when the synthesis fails upstream", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: false,
            error: { code: "speech_upstream_error", message: "合成接口返回 401" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    )
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.click(screen.getByRole("button", { name: "测试合成接口" }))

    await waitFor(() =>
      expect(
        screen.getByText("语音合成接口不可用：合成接口返回 401（speech_upstream_error）"),
      ).toBeTruthy(),
    )
  })

  it("turns a 502 with an auth failure into an actionable hint", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: false,
            error: {
              code: "speech_upstream_error",
              message:
                "语音合成接口返回 502，请检查接口地址与密钥。（elevenlabs_unauthorized，ElevenLabs 凭据无效）",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    )
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.click(screen.getByRole("button", { name: "测试合成接口" }))

    // 识别出本机适配器后，提示要精确到密钥所在文件，而不是泛泛地说「检查 API Key」。
    await waitFor(() =>
      expect(
        screen.getByText(/本机适配器密钥保存在 backend\/services\/elevenlabs\/.env.local/),
      ).toBeTruthy(),
    )
  })

  it("offers only the MOSS local services and shows each address", () => {
    render(<SpeechServiceCard />)

    fireEvent.click(screen.getByRole("combobox", { name: "语音识别本机服务地址" }))
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "本机 ASR 服务ws://127.0.0.1:5580/v1/asr/stream",
      "FunASR（外部）ws://127.0.0.1:10095",
      "本机 local 接口（ElevenLabs 适配器）http://127.0.0.1:5583/v1",
      "Fish Audio 适配器http://127.0.0.1:5584/v1",
    ])
    fireEvent.keyDown(screen.getByRole("combobox", { name: "语音识别本机服务地址" }), {
      key: "Escape",
    })

    fireEvent.click(screen.getByRole("combobox", { name: "语音合成本机服务地址" }))
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "本机 TTS 网关http://127.0.0.1:5578",
      "本机 local 接口（ElevenLabs 适配器）http://127.0.0.1:5583/v1",
      "Fish Audio 适配器http://127.0.0.1:5584/v1",
    ])
  })

  it("shows the selected service address in the dropdown trigger", () => {
    render(<SpeechServiceCard />)

    const asrTrigger = screen.getByRole("combobox", { name: "语音识别本机服务地址" })
    expect(asrTrigger.textContent).toContain("本机 ASR 服务")
    expect(asrTrigger.textContent).toContain("ws://127.0.0.1:5580/v1/asr/stream")
    const ttsTrigger = screen.getByRole("combobox", { name: "语音合成本机服务地址" })
    expect(ttsTrigger.textContent).toContain("本机 TTS 网关")
    expect(ttsTrigger.textContent).toContain("http://127.0.0.1:5578")
  })

  it("keeps each test button in the pinned footer of its own service", () => {
    render(<SpeechServiceCard />)

    const footer = document.querySelector('[data-slot="card-footer"]')
    expect(footer).toBeTruthy()
    expect(footer?.contains(screen.getByRole("button", { name: "检测本机识别服务" }))).toBe(
      true,
    )
    expect(footer?.contains(screen.getByRole("button", { name: "检测本机合成服务" }))).toBe(
      true,
    )
    expect(
      screen.getAllByText("直接检测本机端口是否在线，不发送合成或识别请求。"),
    ).toHaveLength(2)
  })

  it("aligns transport, address and model when a loopback adapter is selected", () => {
    render(<SpeechServiceCard />)

    selectOption("语音识别本机服务地址", "本机 local 接口（ElevenLabs 适配器）")

    const stored = storedConfig()
    expect(stored.asr.transport).toBe("api")
    expect(stored.asr.endpoint).toBe("http://127.0.0.1:5583/v1")
    expect(stored.asr.model).toBe("scribe_v2")
    expect(screen.queryByRole("combobox", { name: "选择语音识别引擎" })).toBeNull()
  })

  it("keeps the recognition engine independent for each local service", () => {
    render(<SpeechServiceCard />)

    selectOption("选择语音识别引擎", "Qwen3-ASR")
    expect(JSON.parse(window.localStorage.getItem("moss:asr-config:v1") ?? "{}").engine).toBe(
      "qwen3-asr",
    )

    selectOption("语音识别本机服务地址", "FunASR（外部）")
    expect(JSON.parse(window.localStorage.getItem("moss:asr-config:v1") ?? "{}").engine).toBe(
      "funasr",
    )
    fireEvent.click(screen.getByRole("combobox", { name: "选择语音识别引擎" }))
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "FunASR（外部）",
    ])
    fireEvent.keyDown(screen.getByRole("combobox", { name: "选择语音识别引擎" }), {
      key: "Escape",
    })

    selectOption("语音识别本机服务地址", "本机 ASR 服务")
    // 切回本机 ASR 服务时恢复它自己的保存值，不沿用 FunASR 的引擎。
    expect(JSON.parse(window.localStorage.getItem("moss:asr-config:v1") ?? "{}").engine).toBe(
      "qwen3-asr",
    )
    expect(localServiceConfig().asrEngines).toEqual({
      "moss-asr": "qwen3-asr",
      funasr: "funasr",
    })
  })

  it("does not carry an adapter voice from one loopback adapter to the other", () => {
    render(<SpeechServiceCard />)

    selectOption("语音合成本机服务地址", "Fish Audio 适配器")
    fireEvent.change(screen.getByLabelText("语音合成音色"), {
      target: { value: "9a9cf47702da" },
    })
    expect(storedConfig().tts.voice).toBe("9a9cf47702da")

    selectTransport("语音合成接入方式", "本机服务")
    selectOption("语音合成本机服务地址", "本机 local 接口（ElevenLabs 适配器）")
    expect(storedConfig().tts.voice).toBe("")
    fireEvent.change(screen.getByLabelText("语音合成音色"), {
      target: { value: "JBFqnCBsd6RMkjVDRZzb" },
    })

    selectTransport("语音合成接入方式", "本机服务")
    selectOption("语音合成本机服务地址", "Fish Audio 适配器")
    expect(storedConfig().tts.voice).toBe("9a9cf47702da")
  })

  it("clears a stale adapter address when switching back to the local transport", () => {
    render(<SpeechServiceCard />)

    selectOption("语音识别本机服务地址", "Fish Audio 适配器")
    expect(storedConfig().asr.endpoint).toBe("http://127.0.0.1:5584/v1")

    selectTransport("语音识别接入方式", "本机服务")
    expect(storedConfig().asr.transport).toBe("local")
    expect(storedConfig().asr.endpoint).toBe("")
    expect(
      screen.getByRole("combobox", { name: "语音识别本机服务地址" }).textContent,
    ).toContain("本机 ASR 服务")
  })

  it("keeps both test buttons resident and their results independent", async () => {
    const fetchMock = vi.fn((path: string) => {
      if (path === "/api/speech/asr") {
        return Promise.resolve(
          new Response(JSON.stringify({ data: { text: "Could I get a latte?" } }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        )
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            ok: true,
            contentType: "audio/mpeg",
            bytes: 2048,
            durationMs: 321,
            checks: { audioContentType: true, plausiblePayload: true },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
    })
    vi.stubGlobal("fetch", fetchMock)
    render(<SpeechServiceCard />)

    // 常驻按钮：本机接入显示「检测本机服务」，切到 HTTP API 后变为接口测试。
    expect(screen.getByRole("button", { name: "检测本机识别服务" })).toBeTruthy()
    selectApiTransportForBothServices()

    fireEvent.click(screen.getByRole("button", { name: "测试识别接口" }))
    await waitFor(() => expect(screen.getByText(/语音识别接口可用/)).toBeTruthy())
    fireEvent.click(screen.getByRole("button", { name: "测试合成接口" }))
    await waitFor(() => expect(screen.getByText(/语音合成接口可用/)).toBeTruthy())

    // 两个结果同时存在，互不覆盖。
    expect(screen.getByText(/语音识别接口可用/)).toBeTruthy()
    expect(screen.getByText(/语音合成接口可用/)).toBeTruthy()

    // 只改 TTS 配置时只失效 TTS 的结果。
    fireEvent.change(screen.getByLabelText("语音合成音色"), { target: { value: "nova" } })
    expect(screen.getByText(/语音识别接口可用/)).toBeTruthy()
    expect(screen.queryByText(/语音合成接口可用/)).toBeNull()
  })

  it("shows verified ElevenLabs presets per provider, keeping model as a free-text input", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.click(screen.getByRole("button", { name: "使用语音合成ElevenLabs 适配器" }))

    // ElevenLabs 显示官方预置音色（免费层逐一验证）；旧 nova/shimmer 映射指向的
    // 付费专属音色不再出现在适配器的快捷按钮里。
    expect(screen.getByRole("button", { name: "bill" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "emma" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "shimmer" })).toBeNull()
    // 合成模型字段只保留输入框：模型快捷按钮不再渲染，模型值仍由一键接入预设对齐。
    expect(screen.queryByRole("button", { name: "eleven_flash_v2_5" })).toBeNull()
    expect((screen.getByLabelText("语音合成模型") as HTMLInputElement).value).toBe(
      "eleven_flash_v2_5",
    )

    fireEvent.click(screen.getByRole("button", { name: "使用语音合成Fish Audio 适配器" }))

    // Fish Audio 没有公开预置音色（reference_id 是账户私有的），音色与模型都只保留输入框。
    expect(screen.queryByRole("button", { name: "bill" })).toBeNull()
    expect(screen.queryByRole("button", { name: "s2.1-pro-free" })).toBeNull()
  })

  it("keeps the model fields free of quick buttons so their inputs stay aligned", () => {
    render(<SpeechServiceCard />)
    selectApiTransportForBothServices()

    fireEvent.click(screen.getByRole("button", { name: "使用语音识别ElevenLabs 适配器" }))

    // 识别模型字段只保留输入框：快捷按钮不再渲染，模型输入框与同行密钥输入框保持对齐。
    expect(screen.queryByRole("button", { name: "scribe_v2" })).toBeNull()
    expect(screen.getByLabelText("语音识别模型")).toBeTruthy()

    // 合成模型字段同样只保留输入框。
    fireEvent.click(screen.getByRole("button", { name: "使用语音合成ElevenLabs 适配器" }))
    expect(screen.queryByRole("button", { name: "eleven_flash_v2_5" })).toBeNull()
    expect(screen.getByLabelText("语音合成模型")).toBeTruthy()
  })
})
