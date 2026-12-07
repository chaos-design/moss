import {
  getModelInferenceConfig,
  modelConfigStorageKey,
  parseLocalModelConfig,
} from "@/lib/model-config"
import {
  createModelConfigEnvelope,
  resetModelConfigPublicKey,
} from "@/lib/model-config-envelope"
import { describeHttpStatus, isUserFacingCopy, UserFacingError } from "@/lib/user-error"

type TranslationResponse = {
  data?: { translations?: string[] }
  error?: { code?: string; message?: string }
}

function readModelInferenceConfig() {
  if (typeof window === "undefined") {
    return null
  }
  const stored = window.localStorage.getItem(modelConfigStorageKey)
  return getModelInferenceConfig(parseLocalModelConfig(stored))
}

function envelopeError(result: TranslationResponse, fallback: string, status: number) {
  const message = result.error?.message
  if (isUserFacingCopy(message)) {
    return new UserFacingError(message, { status, code: result.error?.code ?? null })
  }
  return new UserFacingError(describeHttpStatus(status, fallback), { status })
}

/**
 * 为缺失译文的例句补译文。只回传译文数组，按传入例句顺序一一对应；
 * 调用方负责把译文回填到原条目（保留其余字段不动）。
 */
export async function requestExampleTranslations(examples: readonly string[]) {
  const modelConfig = readModelInferenceConfig()
  const fallback = "例句补译文暂时不可用，请稍后重试。"
  const createRequestBody = async () => ({
    examples: [...examples],
    ...(modelConfig
      ? { modelConfigEnvelope: await createModelConfigEnvelope(modelConfig) }
      : {}),
  })
  const sendRequest = async () => {
    const response = await fetch("/api/expressions/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(await createRequestBody()),
    })
    const result = (await response.json()) as TranslationResponse
    return { response, result }
  }

  let { response, result } = await sendRequest()
  if (
    response.status === 409 &&
    result.error?.code === "model_config_key_expired" &&
    modelConfig
  ) {
    resetModelConfigPublicKey()
    ;({ response, result } = await sendRequest())
  }

  if (!Array.isArray(result.data?.translations)) {
    throw envelopeError(result, fallback, response.status)
  }
  return result.data.translations
}
