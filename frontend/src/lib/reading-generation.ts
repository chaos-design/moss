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
    // cefrLevel === "auto" 时交给模型在 B2+ 内自选；否则必须命中枚举，缺省 B2。
    cefrLevel:
      input.cefrLevel === cefrLevelAuto
        ? cefrLevelAuto
        : cefrLevels.includes(input.cefrLevel)
          ? input.cefrLevel
          : "B2",
    category: input.category.trim().slice(0, 40) || "通用",
  }
}

const systemPrompt = `You build a substantial bilingual reading article for a Chinese learner of English. Return ONLY one JSON object, no prose and no code fences, with exactly these fields:
articleKey, title, source, cefrLevel, category, tags, summary, paragraphs, estimatedMinutes.
Rules:
- articleKey: stable lowercase slug derived from the topic, 3-40 chars, letters/digits/hyphens only; prefix "ai-" .
- source must be "imported".
- cefrLevel must be one of: B2, C1, C2 (B2 or above only).
- category, tags, summary are Simplified Chinese. tags is an array of 2-3 short strings.
- paragraphs is an array of 5-7 objects {index, english, chinese, sentences}.
- each paragraph has 4-6 sentences and 70-120 English words; the whole article must contain 450-700 English words with a clear beginning, development and conclusion, not a short notice or dialogue snippet.
- each sentences entry is {index, english, chinese, vocabulary, grammarNote, usageNote}; index starts at 0 and is unique across the whole article; vocabulary is an array of {text, note} with Simplified Chinese notes (2-3 useful phrases or words per sentence); grammarNote and usageNote are Simplified Chinese strings explaining sentence structure, tense, clause or usage.
- Use rich, natural, connected prose with subordinate clauses, non-finite verbs and cohesive devices appropriate to the chosen level.
- english/chinese in each sentence must correspond; each english sentence is complete with terminal punctuation.
- Do not add clientId, id, createdAt, updatedAt or extra fields.`

export function createReadingGenerationMessages(
  input: ReadingGenerationRequest,
  sourceContent?: { title: string; body: string },
) {
  const normalized = normalizeReadingGenerationRequest(input)
  const levelDirective =
    normalized.cefrLevel === cefrLevelAuto
      ? `Pick B2, C1 or C2 according to the topic and set cefrLevel accordingly; never write below B2.`
      : `The article must be written at level ${normalized.cefrLevel} (B2 or above).`
  const categoryDirective =
    normalized.category === cefrLevelAuto
      ? `Pick a fitting Chinese category (e.g. 生活、职场、旅行、校园、社交、健康、通用) and set it.`
      : `Category must be: ${normalized.category}.`
  const sourceDirective = sourceContent
    ? `\nAn article at the source URL has the title "${sourceContent.title}". Its main content:\n"""\n${sourceContent.body}\n"""\nBase the new reading article on THIS content: keep its real subject, facts, and narrative arc, but rewrite it as an original, level-appropriate prose for a learner (do not copy the wording verbatim).`
    : ""
  return [
    { role: "system" as const, content: systemPrompt },
    {
      role: "user" as const,
      content: `Write a reading article about: ${normalized.topic}\n${levelDirective}\n${categoryDirective}${sourceDirective}`,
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
  // auto 时在 B2+ 语篇中优先匹配；否则按目标难度距离加分。
  if (cefrLevel === cefrLevelAuto) {
    if (cefrOrder.indexOf(article.cefrLevel as (typeof cefrOrder)[number]) >= 2) {
      score += 2
    }
  } else {
    const levelGap = Math.abs(
      cefrOrder.indexOf(article.cefrLevel as (typeof cefrOrder)[number]) -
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
