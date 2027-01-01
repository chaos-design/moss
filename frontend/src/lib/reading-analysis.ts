/** 阅读整段 AI 分析：提示词构造、结果校验与演示模式兜底，不依赖 React 或网络。 */

export const readingAnalysisEnglishLimit = 3_000
export const readingAnalysisSentenceLimit = 12

export type ReadingAnalysisSentenceInput = {
  english: string
  chinese?: string
  grammarNote?: string
  usageNote?: string
}

export type ReadingAnalysisRequest = {
  english: string
  chinese?: string
  sentences: ReadingAnalysisSentenceInput[]
}

export type ReadingAnalysisSentence = {
  index: number
  english: string
  translation: string
  structure: string
  grammar: string
  keyExpressions: Array<{ text: string; note: string }>
}

export type ReadingAnalysisRecommendation = {
  text: string
  reason: string
}

export type ReadingAnalysisResult = {
  overview: string
  structure: string
  grammarFocus: string[]
  recommendations: ReadingAnalysisRecommendation[]
  sentences: ReadingAnalysisSentence[]
}

export function normalizeReadingAnalysisRequest(
  input: ReadingAnalysisRequest,
): ReadingAnalysisRequest {
  const english = input.english.normalize("NFKC").replace(/\s+/g, " ").trim()
  const sentences = input.sentences
    .map((sentence) => ({
      english: sentence.english.normalize("NFKC").replace(/\s+/g, " ").trim(),
      chinese: sentence.chinese?.trim() || undefined,
      grammarNote: sentence.grammarNote?.trim() || undefined,
      usageNote: sentence.usageNote?.trim() || undefined,
    }))
    .filter((sentence) => sentence.english.length > 0)
    .slice(0, readingAnalysisSentenceLimit)
  return {
    english: english.slice(0, readingAnalysisEnglishLimit),
    chinese: input.chinese?.trim().slice(0, 1_500) || undefined,
    sentences,
  }
}

const systemPrompt = `You are an English syntax and discourse tutor for Chinese learners. Analyze ONE reading paragraph. Return ONLY one JSON object, no prose and no code fences, with exactly these fields:
overview, structure, grammarFocus, recommendations, sentences.
Rules:
- All prose values (overview, structure, grammarFocus, translation, grammar, note, reason) must be in Simplified Chinese.
- overview: 1-2 sentences on the paragraph's main idea and role in the article.
- structure: how the sentences connect (topic sentence, elaboration, contrast, conclusion, cohesive devices).
- grammarFocus: an array of 2-4 distinct grammar or syntax points worth learning from this paragraph (e.g. 定语从句, 非谓语, 虚拟语气, 被动语态, 倒装), each a concise Chinese explanation.
- recommendations: an array of 2-4 most worth memorizing or transferring items from this paragraph, each {text, reason}. text must be a verbatim English phrase from the paragraph or a concise Chinese grammar pattern name; reason is a concise Simplified Chinese explanation of why it is worth learning and how to reuse it.
- sentences: one object per input sentence in the same order, with {index, english, translation, structure, grammar, keyExpressions}.
  - index: 0-based sentence index matching the input order.
  - english: copy the input sentence verbatim.
  - translation: accurate Simplified Chinese translation.
  - structure: sentence skeleton in Chinese, naming subject, predicate, object, complement, clauses and modifiers (e.g. 主句 + which 引导的非限制性定语从句).
  - grammar: tense, voice, mood, non-finite verbs, clause types and why the form is used.
  - keyExpressions: array of 1-3 {text, note} pairs for the most useful phrases or collocations in that sentence; text must appear verbatim in the sentence and note is a concise Simplified Chinese explanation.
- Be precise and concrete; do not invent text that is not in the paragraph.
- Do not add extra fields.`

export function createReadingAnalysisMessages(input: ReadingAnalysisRequest) {
  const normalized = normalizeReadingAnalysisRequest(input)
  const lines = normalized.sentences.map(
    (sentence, index) =>
      `${index}. ${sentence.english}${sentence.chinese ? `\n   参考译文：${sentence.chinese}` : ""}`,
  )
  return [
    { role: "system" as const, content: systemPrompt },
    {
      role: "user" as const,
      content: `Paragraph:\n${normalized.english}\n\nSentences:\n${lines.join("\n")}`,
    },
  ]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function cleanString(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

/** 解析并校验模型输出；字段缺失时降级为空串，保证 UI 可安全渲染。 */
export function parseReadingAnalysis(content: string): ReadingAnalysisResult {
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
  if (!isRecord(parsed) || !Array.isArray(parsed.sentences)) {
    throw new Error("生成结果未通过句法分析字段校验")
  }
  const sentences: ReadingAnalysisSentence[] = parsed.sentences
    .filter(isRecord)
    .map((item, index) => ({
      index: typeof item.index === "number" ? item.index : index,
      english: cleanString(item.english),
      translation: cleanString(item.translation),
      structure: cleanString(item.structure),
      grammar: cleanString(item.grammar),
      keyExpressions: Array.isArray(item.keyExpressions)
        ? item.keyExpressions
            .filter(isRecord)
            .map((entry) => ({
              text: cleanString(entry.text),
              note: cleanString(entry.note),
            }))
            .filter((entry) => entry.text.length > 0)
        : [],
    }))
  if (sentences.length === 0) {
    throw new Error("生成结果没有逐句分析")
  }
  return {
    overview: cleanString(parsed.overview),
    structure: cleanString(parsed.structure),
    grammarFocus: Array.isArray(parsed.grammarFocus)
      ? parsed.grammarFocus.map(cleanString).filter(Boolean)
      : [],
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations
          .filter(isRecord)
          .map((entry) => ({
            text: cleanString(entry.text),
            reason: cleanString(entry.reason),
          }))
          .filter((entry) => entry.text.length > 0)
          .slice(0, 4)
      : [],
    sentences,
  }
}

/** 演示模式兜底：用段落自带的句法备注与可观察线索拼出结构化分析，不编造原文。 */
export function createDemoReadingAnalysis(
  input: ReadingAnalysisRequest,
): ReadingAnalysisResult {
  const normalized = normalizeReadingAnalysisRequest(input)
  const sentences: ReadingAnalysisSentence[] = normalized.sentences.map((sentence, index) => {
    const cues: string[] = []
    if (/\b(which|who|whom|whose|that|where|when)\b/i.test(sentence.english)) {
      cues.push("含关系词引导的从句，注意先行词与从句成分")
    }
    if (/\b(is|are|was|were|be|been|being)\s+\w+ed\b/i.test(sentence.english)) {
      cues.push("可能出现被动语态，关注动作承受者作主语")
    }
    if (/\b(having|been|to have|would have|had been)\b/i.test(sentence.english)) {
      cues.push("含完成时或非谓语结构，注意动作先后关系")
    }
    if (
      /\b(although|though|however|but|because|since|while|if|unless)\b/i.test(sentence.english)
    ) {
      cues.push("含逻辑连接词，承担转折、因果或条件关系")
    }
    if (cues.length === 0) {
      cues.push("先找主句主谓宾，再识别修饰成分")
    }
    if (sentence.grammarNote) {
      cues.push(sentence.grammarNote)
    }
    return {
      index,
      english: sentence.english,
      translation: sentence.chinese ?? "（演示模式：原文未附参考译文）",
      structure: sentence.grammarNote || "主句 + 修饰成分；先定位主干再看从句与非谓语。",
      grammar: cues.join("；"),
      keyExpressions: [],
    }
  })
  return {
    overview:
      "演示模式：基于本段原句与已有句法备注生成的结构化分析；配置模型后可获得完整 AI 解读。",
    structure: "按原文句序拆解各句主干、从句和逻辑衔接，帮助逐句理解段落推进。",
    grammarFocus: Array.from(
      new Set(
        normalized.sentences
          .map((sentence) => sentence.grammarNote || sentence.usageNote)
          .filter((note): note is string => Boolean(note)),
      ),
    ).slice(0, 4),
    recommendations: Array.from(
      new Set(
        normalized.sentences
          .map((sentence) => sentence.grammarNote || sentence.usageNote)
          .filter((note): note is string => Boolean(note)),
      ),
    )
      .slice(0, 4)
      .map((note) => ({
        text: note,
        reason: "演示模式：来自本段已有句法备注，配置模型后可获得完整推荐理由。",
      })),
    sentences,
  }
}
