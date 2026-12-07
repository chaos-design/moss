import { describe, expect, it } from "vitest"
import {
  createExpressionTranslationMessages,
  expressionTranslationBatchLimit,
  findImportedItemsMissingExampleTranslation,
  parseExpressionTranslation,
} from "@/lib/expression-translation"
import type { ExpressionLibraryItem } from "@/lib/expression-library-schema"

function makeItem(overrides: Partial<ExpressionLibraryItem>): ExpressionLibraryItem {
  return {
    id: "imported:test",
    clientId: "test",
    phrase: "keep an eye on",
    meaning: "留意；照看",
    why: "eye 代表观察。",
    origin: "由视觉动作形成。",
    example: "Could you keep an eye on my bag?",
    context: "通用",
    kind: "idiom",
    sceneCategory: "social",
    source: "imported",
    ...overrides,
  }
}

describe("expression translation", () => {
  it("selects only imported items missing an example translation", () => {
    const items = [
      makeItem({ source: "imported" }),
      makeItem({ source: "imported", exampleTranslation: "已有时保留" }),
      makeItem({ source: "builtin", exampleTranslation: undefined }),
    ]

    expect(findImportedItemsMissingExampleTranslation(items)).toHaveLength(1)
  })

  it("builds a numbered prompt in input order", () => {
    const messages = createExpressionTranslationMessages(
      [{ example: "First sentence." }, { example: "Second sentence." }],
    )

    expect(messages[1]?.content).toContain("1. First sentence.")
    expect(messages[1]?.content).toContain("2. Second sentence.")
  })

  it("parses object and string translation arrays in order", () => {
    const translations = parseExpressionTranslation(
      JSON.stringify([
        { translation: "能帮我看一下包吗？" },
        "收工吧。",
      ]),
      2,
    )

    expect(translations).toEqual(["能帮我看一下包吗？", "收工吧。"])
  })

  it("rejects when the translation count does not match the request", () => {
    expect(() => parseExpressionTranslation(JSON.stringify([{ translation: "只有一条" }]), 2)).toThrow(
      "补译文结果与请求条目数量不一致",
    )
  })

  it("rejects an empty or oversized translation", () => {
    expect(() => parseExpressionTranslation(JSON.stringify([{ translation: "  " }]), 1)).toThrow(
      "补译文缺少某条例句译文",
    )
    expect(() =>
      parseExpressionTranslation(
        JSON.stringify([{ translation: "字".repeat(expressionTranslationBatchLimit * 30) }]),
        1,
      ),
    ).toThrow()
  })

  it("bounds the batch limit to a small number", () => {
    expect(expressionTranslationBatchLimit).toBeGreaterThan(0)
    expect(expressionTranslationBatchLimit).toBeLessThanOrEqual(20)
  })
})
