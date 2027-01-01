import { describe, expect, it } from "vitest"
import {
  createDemoReadingAnalysis,
  createReadingAnalysisMessages,
  normalizeReadingAnalysisRequest,
  parseReadingAnalysis,
} from "@/lib/reading-analysis"

const sampleInput = {
  english: "Although it rained, she walked to the station, which was only ten minutes away.",
  chinese: "尽管下雨，她还是步行去了只有十分钟路程的车站。",
  sentences: [
    {
      english:
        "Although it rained, she walked to the station, which was only ten minutes away.",
      chinese: "尽管下雨，她还是步行去了只有十分钟路程的车站。",
      grammarNote: "although 引导让步状语从句，which 引导非限制性定语从句。",
    },
  ],
}

describe("reading analysis", () => {
  it("normalizes and truncates long paragraph input", () => {
    const result = normalizeReadingAnalysisRequest({
      english: `  a   ${"b ".repeat(4_000)}`,
      sentences: sampleInput.sentences,
    })
    expect(result.english.length).toBeLessThanOrEqual(3_000)
    expect(result.english.startsWith("a b")).toBe(true)
  })

  it("builds messages with verbatim sentences and reference translation", () => {
    const messages = createReadingAnalysisMessages(sampleInput)
    expect(messages[0].content).toContain("sentence skeleton in Chinese")
    expect(messages[0].content).toContain("recommendations")
    expect(messages[1].content).toContain(sampleInput.sentences[0].english)
    expect(messages[1].content).toContain("参考译文")
  })

  it("parses structured JSON analysis", () => {
    const analysis = parseReadingAnalysis(
      `\`\`\`json\n${JSON.stringify({
        overview: "段落描写雨天步行。",
        structure: "让步状语从句开篇，定语从句补充。",
        grammarFocus: ["让步状语从句", "非限制性定语从句"],
        recommendations: [
          { text: "Although it rained", reason: "让步状语从句开篇，适合迁移到写作" },
        ],
        sentences: [
          {
            index: 0,
            english: sampleInput.english,
            translation: sampleInput.chinese,
            structure: "主句 + although 从句 + which 从句",
            grammar: "一般过去时",
            keyExpressions: [{ text: "walked to", note: "步行前往" }],
          },
        ],
      })}\n\`\`\``,
    )
    expect(analysis.overview).toContain("雨天")
    expect(analysis.recommendations).toHaveLength(1)
    expect(analysis.recommendations[0].text).toBe("Although it rained")
    expect(analysis.sentences).toHaveLength(1)
    expect(analysis.sentences[0].keyExpressions[0].text).toBe("walked to")
  })

  it("rejects invalid JSON", () => {
    expect(() => parseReadingAnalysis("not json")).toThrow("JSON")
  })

  it("builds a deterministic demo analysis from existing notes", () => {
    const analysis = createDemoReadingAnalysis(sampleInput)
    expect(analysis.sentences).toHaveLength(1)
    expect(analysis.grammarFocus).toContain(sampleInput.sentences[0].grammarNote)
    expect(analysis.recommendations.length).toBeGreaterThan(0)
    expect(analysis.sentences[0].grammar).toContain("关系词")
  })
})
