import {
  getModelInferenceConfig,
  modelConfigStorageKey,
  parseLocalModelConfig,
} from "@/lib/model-config"
import {
  createModelConfigEnvelope,
  resetModelConfigPublicKey,
} from "@/lib/model-config-envelope"
import type { ReadingAnalysisRequest, ReadingAnalysisResult } from "@/lib/reading-analysis"

/** 浏览器整段 AI 分析客户端；失败不改变本机阅读状态。 */

function readModelInferenceConfig() {
  if (typeof window === "undefined") {
    return null
  }
  return getModelInferenceConfig(
    parseLocalModelConfig(window.localStorage.getItem(modelConfigStorageKey)),
  )
}

export async function requestReadingAnalysis(
  input: ReadingAnalysisRequest,
): Promise<ReadingAnalysisResult> {
  const modelConfig = readModelInferenceConfig()
  const makeBody = async () => ({
    ...input,
    ...(modelConfig
      ? { modelConfigEnvelope: await createModelConfigEnvelope(modelConfig) }
      : {}),
  })
  const send = async () => {
    const response = await fetch("/api/reading/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(await makeBody()),
    })
    const payload = (await response.json()) as {
      data?: { analysis?: ReadingAnalysisResult }
      error?: { message?: string }
    }
    return { response, payload }
  }
  let { response, payload } = await send()
  if (response.status === 409 && modelConfig) {
    resetModelConfigPublicKey()
    ;({ response, payload } = await send())
  }
  if (!response.ok || !payload.data?.analysis) {
    throw new Error(payload.error?.message || "段落分析失败，请稍后重试。")
  }
  return payload.data.analysis
}
