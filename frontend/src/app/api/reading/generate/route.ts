import { NextResponse } from "next/server"
import { AiProviderStatusError, requestAiText } from "@/lib/ai-provider"
import {
  decryptModelConfigEnvelope,
  ModelConfigKeyExpiredError,
} from "@/lib/model-config-crypto"
import type { ModelConfigEnvelope } from "@/lib/model-config-envelope"
import {
  createDemoGeneratedArticle,
  createReadingGenerationMessages,
  normalizeReadingGenerationRequest,
  parseReadingGeneration,
  type ReadingGenerationRequest,
} from "@/lib/reading-generation"
import { isDemoMode } from "@/lib/runtime-mode"
import {
  type BrowserModelConfig,
  isValidBrowserModelConfig,
  isValidModelConfigEnvelope,
  resolveProviderConfig,
} from "@/lib/server/browser-model-config"
import { consumeSharedRateLimit } from "@/lib/server/rate-limit"
import { fetchReadingUrlContent } from "@/lib/server/reading-url-content"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { resolveSessionUser } from "@/lib/supabase/session"

export const maxDuration = 120

type GenerateBody = ReadingGenerationRequest & { modelConfigEnvelope?: ModelConfigEnvelope }

const providerTimeoutMs = 60_000

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status })
}

function isValidRequest(value: unknown): value is GenerateBody {
  if (!value || typeof value !== "object") {
    return false
  }
  const candidate = value as Partial<GenerateBody>
  // 链接导入时 topic 为完整 URL（最长 500）；纯主题仍按 120 字以内。
  const topicLength = typeof candidate.topic === "string" ? candidate.topic.length : 0
  const topicIsUrl =
    typeof candidate.topic === "string" && /^https?:\/\/\S+$/i.test(candidate.topic.trim())
  return (
    typeof candidate.topic === "string" &&
    candidate.topic.trim().length > 0 &&
    (topicIsUrl ? topicLength <= 500 : topicLength <= 120) &&
    typeof candidate.cefrLevel === "string" &&
    typeof candidate.category === "string" &&
    !("modelConfig" in candidate) &&
    isValidModelConfigEnvelope(candidate.modelConfigEnvelope)
  )
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse("invalid_json", "请求体必须是有效 JSON。", 400)
  }
  if (!isValidRequest(body)) {
    return errorResponse("invalid_request", "语篇生成参数格式不正确。", 400)
  }
  const input = normalizeReadingGenerationRequest(body)

  if (isDemoMode()) {
    return NextResponse.json({ data: { article: createDemoGeneratedArticle(input) } })
  }

  let clientModelConfig: BrowserModelConfig | undefined
  if (body.modelConfigEnvelope) {
    let decrypted: unknown
    try {
      decrypted = decryptModelConfigEnvelope(body.modelConfigEnvelope)
    } catch (error) {
      if (error instanceof ModelConfigKeyExpiredError) {
        return errorResponse("model_config_key_expired", "模型配置密钥已更新，请重试。", 409)
      }
      return errorResponse("invalid_model_config_envelope", "模型配置密文无效。", 400)
    }
    if (!isValidBrowserModelConfig(decrypted) || !decrypted) {
      return errorResponse("invalid_model_config", "模型配置格式无效。", 400)
    }
    clientModelConfig = decrypted
  }
  const { providerConfig, usingClientConfig } = resolveProviderConfig(clientModelConfig)

  const supabase = await getSupabaseServerClient()
  if (!supabase && !usingClientConfig) {
    return errorResponse("service_not_configured", "服务端认证尚未配置。", 503)
  }
  const sessionUser = supabase ? await resolveSessionUser(supabase) : null
  if (!sessionUser && !usingClientConfig) {
    return errorResponse("unauthorized", "请先登录后再生成语篇。", 401)
  }

  const rateLimit = supabase
    ? await consumeSharedRateLimit({ client: supabase, bucket: "reading" })
    : null
  if (rateLimit?.limited) {
    return errorResponse("rate_limited", "语篇生成过于频繁，请稍后再试。", 429)
  }
  if (!providerConfig) {
    return errorResponse("service_not_configured", "AI 服务尚未配置。", 503)
  }

  try {
    // 链接导入：用原始 topic（未截断）检测 URL 并抓取正文，让生成基于链接真实内容。
    let sourceContent: { title: string; body: string } | undefined
    const rawTopic = body.topic.trim()
    const urlMatch = rawTopic.match(/^https?:\/\/\S+$/i)
    if (urlMatch) {
      sourceContent = (await fetchReadingUrlContent(urlMatch[0])) ?? undefined
    }
    const content = await requestAiText({
      config: providerConfig,
      temperature: 0.4,
      maxTokens: 8_000,
      messages: createReadingGenerationMessages(input, sourceContent),
      signal: AbortSignal.timeout(providerTimeoutMs),
    })
    return NextResponse.json({ data: { article: parseReadingGeneration(content) } })
  } catch (error) {
    if (error instanceof AiProviderStatusError && error.status === 429) {
      return errorResponse("provider_rate_limited", "模型服务请求过于频繁，请稍后再试。", 429)
    }
    const message = error instanceof Error ? error.message : ""
    if (message.startsWith("生成结果")) {
      return errorResponse("invalid_generation", message, 502)
    }
    return errorResponse("provider_unavailable", "AI 服务暂时不可用，请稍后重试。", 502)
  }
}
