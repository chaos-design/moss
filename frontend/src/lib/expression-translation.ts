import type { AiChatMessage } from "@/lib/ai-provider"
import type { ExpressionLibraryItem } from "@/lib/expression-library-schema"

/** 一次补译文批量请求最多翻译的条目数，避免单次响应过大。 */
export const expressionTranslationBatchLimit = 20

/** 单条例句译文的长度上限，与导入字段契约（exampleTranslation ≤ 500）保持一致。 */
const translationMaxLength = 500

/** 找出缺失主例句译文的已导入条目，作为批量补译文的处理范围。 */
export function findImportedItemsMissingExampleTranslation(
  items: readonly ExpressionLibraryItem[],
) {
  return items.filter((item) => item.source === "imported" && !item.exampleTranslation?.trim())
}

const systemPrompt = `You translate English example sentences into Simplified Chinese for a Chinese learner's expression library. Return ONLY one JSON array, no prose and no code fences. For each input sentence return one object with exactly one field:
- translation: a natural Simplified Chinese translation of that example.
The array must have the same length and order as the input list.`

/** 把缺失译文的条目打包成提示词：只取主例句，译文按输入顺序回填。 */
export function createExpressionTranslationMessages(
  items: readonly Pick<ExpressionLibraryItem, "example">[],
): AiChatMessage[] {
  return [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content: `Translate the following example sentences:\n${items
        .map((item, index) => `${index + 1}. ${item.example}`)
        .join("\n")}`,
    },
  ]
}

function extractJsonArray(content: string) {
  const candidate = content.trim()
  const fenced = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const body = fenced?.[1] ?? candidate
  const start = body.indexOf("[")
  const end = body.lastIndexOf("]")
  if (start < 0 || end <= start) {
    throw new Error("补译文结果不是 JSON 数组")
  }
  return body.slice(start, end + 1)
}

function isFilledTranslation(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= translationMaxLength
  )
}

/**
 * 校验补译文结果与请求条目逐条对应、译文非空且不过长，返回可直接回填的译文数组。
 * 数量或任一译文缺失都会抛错，避免把没补齐的条目误标为已补齐。
 */
export function parseExpressionTranslation(content: string, expectedCount: number): string[] {
  let rows: unknown
  try {
    rows = JSON.parse(extractJsonArray(content)) as unknown
  } catch {
    throw new Error("补译文结果不是有效 JSON")
  }
  if (!Array.isArray(rows) || rows.length !== expectedCount) {
    throw new Error("补译文结果与请求条目数量不一致")
  }
  return rows.map((row) => {
    const translation =
      typeof row === "string"
        ? row
        : row && typeof row === "object" && !Array.isArray(row)
          ? String((row as { translation?: unknown }).translation ?? "")
          : ""
    if (!isFilledTranslation(translation)) {
      throw new Error("补译文缺少某条例句译文")
    }
    return translation.trim()
  })
}
