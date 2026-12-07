import { NextResponse } from "next/server"
import { AiProviderStatusError, requestAiText } from "@/lib/ai-provider"
import {
  createExpressionTranslationMessages,
  expressionTranslationBatchLimit,
  parseExpressionTranslation,
} from "@/lib/expression-translation"
import {
  decryptModelConfigEnvelope,
  ModelConfigKeyExpiredError,
} from "@/lib/model-config-crypto"
import type { ModelConfigEnvelope } from "@/lib/model-config-envelope"
import { isDemoMode } from "@/lib/runtime-mode"
import {
  type BrowserModelConfig,
  isValidBrowserModelConfig,
  isValidModelConfigEnvelope,
  resolveProviderConfig,
} from "@/lib/server/browser-model-config"
import { isRateLimited } from "@/lib/server/rate-limit"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { resolveSessionUser } from "@/lib/supabase/session"

export const maxDuration = 120

type TranslationRequest = {
  examples: string[]
  modelConfigEnvelope?: ModelConfigEnvelope
}

const rateLimitWindowMs = 60_000
const rateLimit = 6
const providerTimeoutMs = 60_000
const exampleMaxLength = 500

function isValidRequest(value: unknown): value is TranslationRequest {
  if (!value || typeof value !== "object") {
    return false
  }
  const candidate = value as Partial<TranslationRequest>
  return (
    !("modelConfig" in candidate) &&
    Array.isArray(candidate.examples) &&
    candidate.examples.length > 0 &&
    candidate.examples.length <= expressionTranslationBatchLimit &&
    candidate.examples.every(
      (example) =>
        typeof example === "string" &&
        example.trim().length > 0 &&
        example.length <= exampleMaxLength,
    ) &&
    isValidModelConfigEnvelope(candidate.modelConfigEnvelope)
  )
}

/** 演示模式不连模型：返回带占位说明的译文，方便前端验证补译文回写链路。 */
function createDemoTranslations(examples: readonly string[]) {
  return examples.map((example) => `（演示译文）${example}`)
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_json", message: "请求体必须是有效 JSON。" } },
      { status: 400 },
    )
  }

  if (!isValidRequest(body)) {
    return NextResponse.json(
      { error: { code: "invalid_request", message: "待翻译例句格式不正确。" } },
      { status: 400 },
    )
  }
  const examples = body.examples.map((example) => example.trim())

  if (isDemoMode()) {
    return NextResponse.json({ data: { translations: createDemoTranslations(examples) } })
  }

  let clientModelConfig: BrowserModelConfig | undefined
  if (body.modelConfigEnvelope) {
    let decrypted: unknown
    try {
      decrypted = decryptModelConfigEnvelope(body.modelConfigEnvelope)
    } catch (error) {
      if (error instanceof ModelConfigKeyExpiredError) {
        return NextResponse.json(
          {
            error: {
              code: "model_config_key_expired",
              message: "模型配置加密密钥已更新，请重试。",
            },
          },
          { status: 409 },
        )
      }
      return NextResponse.json(
        { error: { code: "invalid_model_config_envelope", message: "模型配置密文无效。" } },
        { status: 400 },
      )
    }
    if (!isValidBrowserModelConfig(decrypted) || !decrypted) {
      return NextResponse.json(
        { error: { code: "invalid_model_config", message: "模型配置格式无效。" } },
        { status: 400 },
      )
    }
    clientModelConfig = decrypted
  }
  const { providerConfig, usingClientConfig } = resolveProviderConfig(clientModelConfig)

  const supabase = await getSupabaseServerClient()
  if (!supabase && !usingClientConfig) {
    return NextResponse.json(
      { error: { code: "service_not_configured", message: "服务端认证尚未配置。" } },
      { status: 503 },
    )
  }
  const sessionUser = supabase ? await resolveSessionUser(supabase) : null
  if (!sessionUser && !usingClientConfig) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "请先登录后再补全例句译文。" } },
      { status: 401 },
    )
  }

  const clientKey =
    sessionUser?.id ??
    (usingClientConfig ? clientModelConfig?.baseUrl : undefined) ??
    "anonymous"
  if (
    isRateLimited({
      key: `expression-translate:${clientKey}`,
      limit: rateLimit,
      windowMs: rateLimitWindowMs,
    })
  ) {
    return NextResponse.json(
      { error: { code: "rate_limited", message: "补译文请求过于频繁，请稍后再试。" } },
      { status: 429 },
    )
  }

  if (!providerConfig) {
    return NextResponse.json(
      { error: { code: "service_not_configured", message: "AI 服务尚未配置。" } },
      { status: 503 },
    )
  }

  try {
    const content = await requestAiText({
      config: providerConfig,
      temperature: 0.2,
      maxTokens: 4_000,
      messages: createExpressionTranslationMessages(examples.map((example) => ({ example }))),
      signal: AbortSignal.timeout(providerTimeoutMs),
    })
    const translations = parseExpressionTranslation(content, examples.length)
    return NextResponse.json({ data: { translations } })
  } catch (error) {
    if (error instanceof AiProviderStatusError && error.status === 429) {
      return NextResponse.json(
        {
          error: {
            code: "provider_rate_limited",
            message: "模型服务请求过于频繁，请稍后再试。",
          },
        },
        { status: 429 },
      )
    }
    if (error instanceof Error && /补译文/.test(error.message)) {
      return NextResponse.json(
        { error: { code: "invalid_translation", message: "翻译结果不完整，请重试。" } },
        { status: 502 },
      )
    }
    return NextResponse.json(
      { error: { code: "provider_unavailable", message: "AI 服务暂时不可用，请稍后重试。" } },
      { status: 502 },
    )
  }
}
