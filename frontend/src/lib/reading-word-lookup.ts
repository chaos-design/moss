/**
 * 单词 AI 查询释义：提示词构造与结果解析，不依赖 React 或网络。
 * 静态词典未命中时由词卡调用，返回与 DictionaryEntry 同构的词条
 * （音标 / 英文缩写词性 / 释义 / 例句），失败由调用方回退语篇注释。
 */

import type { DictionaryEntry } from "@/lib/reader-dictionary"

export type WordLookupRequest = {
  word: string
  /** 来源句，供模型结合语境判断词义。 */
  context?: string
}

export const wordLookupWordLimit = 60
export const wordLookupContextLimit = 400

export function normalizeWordLookupRequest(input: WordLookupRequest): WordLookupRequest {
  const word = input.word.normalize("NFKC").replace(/\s+/g, " ").trim()
  const context = input.context?.normalize("NFKC").replace(/\s+/g, " ").trim()
  return {
    word: word.slice(0, wordLookupWordLimit),
    ...(context ? { context: context.slice(0, wordLookupContextLimit) } : {}),
  }
}

const systemPrompt = `You are a bilingual dictionary for a Chinese learner of English. Return ONLY one JSON object, no prose and no code fences, with exactly these fields:
phrase, phoneticUs, phoneticUk, phonetic, senses, example, exampleTranslation, level, tags.
Rules:
- phrase: the queried word or phrase.
- phoneticUs / phoneticUk: IPA in slashes, e.g. /ˈtɜːrmənl/; phonetic defaults to the US form.
- senses: array of 1-4 objects {pos, meaning}; pos MUST be a short English abbreviation with a dot: n., v., adj., adv., prep., conj., pron., num., int., phr. (use phr. for word phrases/collocations); meaning is a concise Simplified Chinese gloss.
- example: one complete, natural English sentence using the word; exampleTranslation is its Simplified Chinese translation.
- level: one of A2, B1, B2, C1, C2; tags: empty array.
- Do not add any other fields.`

export function createWordLookupMessages(input: WordLookupRequest) {
  const normalized = normalizeWordLookupRequest(input)
  const contextDirective = normalized.context
    ? `\nIt appears in this sentence: "${normalized.context}". Choose the sense that fits this context first.`
    : ""
  return [
    { role: "system" as const, content: systemPrompt },
    {
      role: "user" as const,
      content: `Look up: ${normalized.word}${contextDirective}`,
    },
  ]
}

/** 解析模型输出为词典条目；校验不通过抛错，由调用方回退语篇注释。 */
export function parseWordLookup(content: string, fallbackPhrase: string): DictionaryEntry {
  const candidate = content.trim()
  const fenced = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced?.[1] ?? candidate
  const start = body.indexOf("{")
  const end = body.lastIndexOf("}")
  if (start < 0 || end <= start) {
    throw new Error("查询结果不是 JSON 对象")
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(body.slice(start, end + 1)) as unknown
  } catch {
    throw new Error("查询结果不是有效 JSON")
  }
  const record = (parsed && typeof parsed === "object" ? parsed : {}) as Record<
    string,
    unknown
  >
  const pickString = (value: unknown): string | undefined =>
    typeof value === "string" && value.trim() ? value.trim() : undefined

  const rawSenses = Array.isArray(record.senses) ? record.senses : []
  const senses = rawSenses
    .filter(
      (sense): sense is { pos: string; meaning: string } =>
        Boolean(sense) &&
        typeof sense === "object" &&
        typeof (sense as { pos?: unknown }).pos === "string" &&
        typeof (sense as { meaning?: unknown }).meaning === "string" &&
        (sense as { pos: string }).pos.trim().length > 0 &&
        (sense as { meaning: string }).meaning.trim().length > 0,
    )
    .slice(0, 4)
    .map((sense) => ({ pos: sense.pos.trim(), meaning: sense.meaning.trim() }))
  if (senses.length === 0) {
    throw new Error("查询结果缺少词性与释义")
  }
  const phoneticUs = pickString(record.phoneticUs)
  const phoneticUk = pickString(record.phoneticUk)
  return {
    phrase: pickString(record.phrase) || fallbackPhrase,
    phonetic: pickString(record.phonetic) || phoneticUs || phoneticUk || "",
    ...(phoneticUs ? { phoneticUs } : {}),
    ...(phoneticUk ? { phoneticUk } : {}),
    senses,
    ...(pickString(record.example) ? { example: pickString(record.example) } : {}),
    ...(pickString(record.exampleTranslation)
      ? { exampleTranslation: pickString(record.exampleTranslation) }
      : {}),
    level: pickString(record.level) ?? "B2",
    tags: [],
  }
}

/** 演示模式：返回本地占位词条，避免依赖 AI 服务。 */
export function createDemoWordLookup(input: WordLookupRequest): DictionaryEntry {
  const normalized = normalizeWordLookupRequest(input)
  return {
    phrase: normalized.word,
    phonetic: "",
    senses: [
      {
        pos: "释义",
        meaning: "演示模式未连接 AI 服务，此为占位释义。连接后自动返回音标、词性与例句。",
      },
    ],
    level: "B2",
    tags: [],
  }
}
