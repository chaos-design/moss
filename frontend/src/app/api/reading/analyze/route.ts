import { NextResponse } from "next/server"
import { AiProviderStatusError, requestAiText } from "@/lib/ai-provider"
import {
  decryptModelConfigEnvelope,
  ModelConfigKeyExpiredError,
} from "@/lib/model-config-crypto"
import type { ModelConfigEnvelope } from "@/lib/model-config-envelope"
import {
  createDemoReadingAnalysis,
  createReadingAnalysisMessages,
  normalizeReadingAnalysisRequest,
  parseReadingAnalysis,
  type ReadingAnalysisRequest,
} from "@/lib/reading-analysis"
import { isDemoMode } from "@/lib/runtime-mode"
import {
  type BrowserModelConfig,
  isValidBrowserModelConfig,
  isValidModelConfigEnvelope,
  resolveProviderConfig,
} from "@/lib/server/browser-model-config"
import { consumeSharedRateLimit } from "@/lib/server/rate-limit"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { resolveSessionUser } from "@/lib/supabase/session"

export const maxDuration = 120

type AnalyzeBody = ReadingAnalysisRequest & { modelConfigEnvelope?: ModelConfigEnvelope }

const providerTimeoutMs = 60_000

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status })
}

function isValidRequest(value: unknown): value is AnalyzeBody {
  if (!value || typeof value !== "object") {
    return false
  }
  const candidate = value as Partial<AnalyzeBody>
  return (
    typeof candidate.english === "string" &&
    candidate.english.trim().length > 0 &&
    candidate.english.length <= 3_000 &&
    Array.isArray(candidate.sentences) &&
    candidate.sentences.length > 0 &&
    candidate.sentences.every(
      (sentence) =>
        sentence &&
        typeof sentence === "object" &&
        typeof sentence.english === "string" &&
        sentence.english.trim().length > 0,
    ) &&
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
    return errorResponse("invalid_request", "待分析段落格式不正确。", 400)
  }
  const input = normalizeReadingAnalysisRequest(body)

  if (isDemoMode()) {
    return NextResponse.json({ data: { analysis: createDemoReadingAnalysis(input) } })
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
    return errorResponse("unauthorized", "请先登录后再分析段落。", 401)
  }

  const rateLimit = supabase
    ? await consumeSharedRateLimit({ client: supabase, bucket: "reading" })
    : null
  if (rateLimit?.limited) {
    return errorResponse("rate_limited", "分析请求过于频繁，请稍后再试。", 429)
  }
  if (!providerConfig) {
    return errorResponse("service_not_configured", "AI 服务尚未配置。", 503)
  }

  try {
    const content = await requestAiText({
      config: providerConfig,
      temperature: 0.2,
      maxTokens: 6_000,
      messages: createReadingAnalysisMessages(input),
      signal: AbortSignal.timeout(providerTimeoutMs),
    })
    return NextResponse.json({ data: { analysis: parseReadingAnalysis(content) } })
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
