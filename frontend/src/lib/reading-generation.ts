import { readingArticles } from "@/lib/reading-articles"
import { parseReadingArticleInput } from "@/lib/reading-import"
import type { ReadingArticle } from "@/lib/reading-types"

/** AI 生成语篇的领域逻辑：提示词构造与结果解析，不依赖 React 或网络。 */

export const readingGenerationTopicLimit = 120

export type ReadingGenerationRequest = {
  topic: string
  cefrLevel: string
  category: string
}

const cefrLevels = ["A1", "A2", "B1", "B2", "C1", "C2"]
export const cefrLevelAuto = "auto"

export function normalizeReadingGenerationRequest(input: ReadingGenerationRequest) {
  const topic = input.topic.normalize("NFKC").replace(/\s+/g, " ").trim()
  return {
    topic: topic.slice(0, readingGenerationTopicLimit),
    // cefrLevel === "auto" 时交给模型自选；否则必须命中枚举，缺省 B1。
    cefrLevel:
      input.cefrLevel === cefrLevelAuto
        ? cefrLevelAuto
        : cefrLevels.includes(input.cefrLevel)
          ? input.cefrLevel
          : "B1",
    category: input.category.trim().slice(0, 40) || "通用",
  }
}

const levels = ["A1", "A2", "B1", "B2", "C1", "C2"].join("、")

const systemPrompt = `You build a short bilingual reading article for a Chinese learner of English. Return ONLY one JSON object, no prose and no code fences, with exactly these fields:
articleKey, title, source, cefrLevel, category, tags, summary, paragraphs, estimatedMinutes.
Rules:
- articleKey: stable lowercase slug derived from the topic, 3-40 chars, letters/digits/hyphens only; prefix "ai-" .
- source must be "imported".
- cefrLevel must be one of: ${levels}.
- category, tags, summary are Simplified Chinese. tags is an array of 2-3 short strings.
- paragraphs is an array of 3-5 objects {index, english, chinese, sentences}.
- each sentences entry is {index, english, chinese, vocabulary, grammarNote, usageNote}; index starts at 0 and is unique across the whole article; vocabulary is an array of {text, note} with Simplified Chinese notes; grammarNote and usageNote are optional Simplified Chinese strings.
- english/chinese in each sentence must correspond; each english sentence is complete with terminal punctuation.
- Do not add clientId, id, createdAt, updatedAt or extra fields.`

export function createReadingGenerationMessages(input: ReadingGenerationRequest) {
  const normalized = normalizeReadingGenerationRequest(input)
  const levelDirective =
    normalized.cefrLevel === cefrLevelAuto
      ? `Pick the most suitable CEFR level among ${levels} for this topic, and set cefrLevel accordingly.`
      : `The article must be written at level ${normalized.cefrLevel}.`
  const categoryDirective =
    normalized.category === cefrLevelAuto
      ? `Pick a fitting Chinese category (e.g. 生活、职场、旅行、校园、社交、健康、通用) and set it.`
      : `Category must be: ${normalized.category}.`
  return [
    { role: "system" as const, content: systemPrompt },
    {
      role: "user" as const,
      content: `Write a reading article about: ${normalized.topic}\n${levelDirective}\n${categoryDirective}`,
    },
  ]
}

export function parseReadingGeneration(content: string): ReadingArticle {
  const candidate = content.trim()
  const fenced = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced?.[1] ?? candidate
  const start = body.indexOf("{")
  const end = body.lastIndexOf("}")
  if (start < 0 || end <= start) {
    throw new Error("生成结果不是 JSON 对象")
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(body.slice(start, end + 1)) as unknown
  } catch {
    throw new Error("生成结果不是有效 JSON")
  }
  const article = parseReadingArticleInput(parsed)
  if (!article) {
    throw new Error("生成结果未通过语篇字段校验")
  }
  return article
}

const cefrOrder = ["A1", "A2", "B1", "B2", "C1", "C2"] as const

function articleRelevanceScore(
  article: ReadingArticle,
  topic: string,
  cefrLevel: string,
  category: string,
) {
  const text = `${article.title} ${article.summary} ${article.tags.join(" ")}`.toLowerCase()
  const tokens = topic
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 1)
  let score = 0
  for (const token of tokens) {
    if (text.includes(token)) {
      score += 2
    }
  }
  if (article.category === category) {
    score += 2
  }
  // auto 时不按难度加分，让模型/匹配自选。
  if (cefrLevel !== cefrLevelAuto) {
    const levelGap = Math.abs(
      cefrOrder.indexOf(article.cefrLevel) -
        cefrOrder.indexOf(cefrLevel as (typeof cefrOrder)[number]),
    )
    score += Math.max(0, 3 - levelGap)
  }
  return score
}

/**
 * 演示模式生成：返回内置语篇库中按主题/难度/场景匹配度最高的真实语篇，
 * 让本地体验与真实语篇一致；完全无匹配时按主题哈希确定性挑选，避免每次随机。
 */
export function createDemoGeneratedArticle(input: ReadingGenerationRequest): ReadingArticle {
  const normalized = normalizeReadingGenerationRequest(input)
  const ranked = readingArticles
    .map((article) => ({
      article,
      score: articleRelevanceScore(
        article,
        normalized.topic,
        normalized.cefrLevel,
        normalized.category,
      ),
    }))
    .sort((a, b) => b.score - a.score || a.article.title.localeCompare(b.article.title))
  const best = ranked[0]
  if (best.score > 0) {
    return structuredClone(best.article)
  }
  const hash = [...normalized.topic].reduce((acc, char) => acc + char.charCodeAt(0), 0)
  const article = readingArticles[hash % readingArticles.length]
  return structuredClone(article)
}
