import { parseReadingArticleInput } from "@/lib/reading-import"
import type { ReadingArticle } from "@/lib/reading-types"

/** AI 生成语篇的领域逻辑：提示词构造与结果解析，不依赖 React 或网络。 */

export const readingGenerationTopicLimit = 120

export type ReadingGenerationRequest = {
  topic: string
  cefrLevel: string
  category: string
}

export function normalizeReadingGenerationRequest(input: ReadingGenerationRequest) {
  const topic = input.topic.normalize("NFKC").replace(/\s+/g, " ").trim()
  return {
    topic: topic.slice(0, readingGenerationTopicLimit),
    cefrLevel: ["A1", "A2", "B1", "B2", "C1", "C2"].includes(input.cefrLevel)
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
  return [
    { role: "system" as const, content: systemPrompt },
    {
      role: "user" as const,
      content: `Write a ${normalized.cefrLevel} article about: ${normalized.topic}\nCategory: ${normalized.category}`,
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

export function createDemoGeneratedArticle(input: ReadingGenerationRequest): ReadingArticle {
  const normalized = normalizeReadingGenerationRequest(input)
  const article = parseReadingArticleInput({
    articleKey: `ai-demo-${Date.now()}`,
    title: normalized.topic,
    source: "imported",
    cefrLevel: normalized.cefrLevel,
    category: normalized.category,
    tags: ["演示", "生成语篇"],
    summary: "演示生成的语篇；连接模型后会生成完整的中英对照内容。",
    estimatedMinutes: 2,
    paragraphs: [
      {
        index: 0,
        english: "This is a demo article about the chosen topic.",
        chinese: "这是一篇关于所选主题的演示语篇。",
        sentences: [
          {
            index: 0,
            english: "This is a demo article about the chosen topic.",
            chinese: "这是一篇关于所选主题的演示语篇。",
            vocabulary: [{ text: "demo", note: "演示：" }],
            grammarNote: "连接模型后会生成真实的语篇与解析。",
          },
        ],
      },
    ],
  })
  if (!article) {
    throw new Error("演示语篇构造失败")
  }
  return article
}
