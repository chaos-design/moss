import type {
  ReadingArticle,
  ReadingParagraph,
  ReadingProgress,
  ReadingSentence,
} from "@/lib/reading-types"

/**
 * 语篇导入的本地预处理（issue #12 第 3.6 节）：把粘贴文本按空行切段、按句末标点切句，
 * 估算通读时长。全程本地完成，不发起网络请求；不产生任何学习事件。
 */

export type ParagraphPreview = {
  title: string
  paragraphs: ReadingParagraph[]
  estimatedMinutes: number
}

/** 通读速度：每分钟约 150 词（对照阅读更慢，取 120）。 */
const WORDS_PER_MINUTE = 120

function splitSentences(
  english: string,
  chinese: string,
  startIndex: number,
): ReadingSentence[] {
  const enParts = english.match(/[^.!?]+[.!?]?/g)?.filter((part) => part.trim()) ?? [english]
  const zhParts = chinese
    ? (chinese.match(/[。！？]+|[^。！？]+/g)?.filter((part) => part.trim()) ?? [])
    : []
  const count = enParts.length
  const sentences: ReadingSentence[] = []
  for (let i = 0; i < count; i += 1) {
    sentences.push({
      index: startIndex + i,
      english: (enParts[i] ?? "").trim(),
      chinese: (zhParts[i] ?? "").trim(),
      vocabulary: [],
    })
  }
  return sentences
}

export function splitIntoParagraphs(text: string): ParagraphPreview {
  const blocks = text
    .replace(/\r/g, "")
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean)

  const paragraphs: ReadingParagraph[] = []
  let sentenceCursor = 0

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index]
    // 支持「英文行 + 中文行」成对，或纯英文段落。
    const lines = block
      .split(/\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    const english = lines.find((line) => /[A-Za-z]/.test(line)) ?? ""
    const chinese = lines.find((line) => /[\u4e00-\u9fff]/.test(line)) ?? ""
    if (!english) {
      continue
    }
    const sentences = splitSentences(english, chinese, sentenceCursor)
    sentenceCursor += sentences.length
    paragraphs.push({
      index: index,
      english: sentences.map((s) => s.english).join(" "),
      chinese: sentences.map((s) => s.chinese).join(" "),
      sentences,
    })
  }

  const wordCount = paragraphs.reduce(
    (total, paragraph) => total + paragraph.english.split(/\s+/).filter(Boolean).length,
    0,
  )
  const estimatedMinutes = Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE))

  return { title: "", paragraphs, estimatedMinutes }
}

/** 导入预检结果：有效语篇 + 逐行错误。 */
export type ReadingImportResult = {
  items: ReadingArticle[]
  issues: { row: number; message: string }[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

const cefrLevels = new Set(["A1", "A2", "B1", "B2", "C1", "C2"])

/** 服务端与前端共用的语篇字段校验：只接受契约内的字段，逐项检查长度。 */
export function parseReadingArticleInput(value: unknown): ReadingArticle | null {
  if (!isRecord(value)) {
    return null
  }
  const {
    articleKey,
    title,
    source,
    cefrLevel,
    category,
    tags,
    summary,
    sourceLabel,
    sourceUrl,
    paragraphs,
    estimatedMinutes,
  } = value
  if (
    typeof articleKey !== "string" ||
    articleKey.trim().length < 1 ||
    articleKey.length > 160 ||
    typeof title !== "string" ||
    title.trim().length < 1 ||
    title.length > 200 ||
    (source !== undefined &&
      source !== "builtin" &&
      source !== "imported" &&
      source !== "external") ||
    typeof cefrLevel !== "string" ||
    !cefrLevels.has(cefrLevel) ||
    typeof category !== "string" ||
    category.trim().length < 1 ||
    category.length > 40 ||
    (summary !== undefined &&
      summary !== null &&
      (typeof summary !== "string" || summary.length > 500)) ||
    (sourceLabel !== undefined &&
      sourceLabel !== null &&
      (typeof sourceLabel !== "string" || sourceLabel.length > 80)) ||
    (sourceUrl !== undefined &&
      sourceUrl !== null &&
      (typeof sourceUrl !== "string" || sourceUrl.length > 500)) ||
    !Array.isArray(tags) ||
    tags.some((tag) => typeof tag !== "string" || tag.length > 40) ||
    !Array.isArray(paragraphs) ||
    paragraphs.length === 0 ||
    (estimatedMinutes !== undefined &&
      (typeof estimatedMinutes !== "number" || estimatedMinutes < 1 || estimatedMinutes > 240))
  ) {
    return null
  }
  const parsedParagraphs = paragraphs.map(parseParagraphInput)
  if (parsedParagraphs.some((paragraph) => paragraph === null)) {
    return null
  }
  return {
    articleKey,
    title,
    source: source === "builtin" || source === "external" ? source : "imported",
    cefrLevel: cefrLevel as ReadingArticle["cefrLevel"],
    category,
    tags: tags as string[],
    ...(typeof summary === "string" ? { summary } : {}),
    ...(typeof sourceLabel === "string" ? { sourceLabel } : {}),
    ...(typeof sourceUrl === "string" ? { sourceUrl } : {}),
    paragraphs: parsedParagraphs as ReadingParagraph[],
    estimatedMinutes: typeof estimatedMinutes === "number" ? estimatedMinutes : 1,
  }
}

function parseParagraphInput(value: unknown): ReadingParagraph | null {
  if (!isRecord(value) || typeof value.index !== "number" || !Array.isArray(value.sentences)) {
    return null
  }
  const sentences = value.sentences.map((sentence) => parseSentenceInput(sentence))
  if (sentences.some((sentence) => sentence === null)) {
    return null
  }
  return {
    index: value.index,
    english: typeof value.english === "string" ? value.english : "",
    chinese: typeof value.chinese === "string" ? value.chinese : "",
    sentences: sentences as ReadingSentence[],
  }
}

function parseSentenceInput(value: unknown): ReadingSentence | null {
  if (
    !isRecord(value) ||
    typeof value.index !== "number" ||
    typeof value.english !== "string"
  ) {
    return null
  }
  return {
    index: value.index,
    english: value.english,
    chinese: typeof value.chinese === "string" ? value.chinese : "",
    vocabulary: Array.isArray(value.vocabulary)
      ? value.vocabulary.filter(
          (v): v is { text: string; note: string } =>
            isRecord(v) && typeof v.text === "string" && typeof v.note === "string",
        )
      : [],
    ...(typeof value.grammarNote === "string" ? { grammarNote: value.grammarNote } : {}),
    ...(typeof value.usageNote === "string" ? { usageNote: value.usageNote } : {}),
  }
}

export function parseReadingProgressInput(value: unknown): ReadingProgress | null {
  if (
    !isRecord(value) ||
    typeof value.articleKey !== "string" ||
    value.articleKey.length > 160
  ) {
    return null
  }
  const toNumbers = (input: unknown) =>
    Array.isArray(input) ? input.filter((n): n is number => typeof n === "number") : []
  return {
    articleKey: value.articleKey,
    mode: value.mode === "sentence" ? "sentence" : "bilingual",
    view: value.view === "single" || value.view === "paired" ? value.view : "scroll",
    paragraphIndex: typeof value.paragraphIndex === "number" ? value.paragraphIndex : 0,
    sentenceIndex: typeof value.sentenceIndex === "number" ? value.sentenceIndex : 0,
    readParagraphs: toNumbers(value.readParagraphs),
    readSentences: toNumbers(value.readSentences),
    bookmarks: toNumbers(value.bookmarks),
    markedExpressions: Array.isArray(value.markedExpressions)
      ? value.markedExpressions.filter((v): v is string => typeof v === "string")
      : [],
    hideTranslation: value.hideTranslation === true,
    readingSeconds: typeof value.readingSeconds === "number" ? value.readingSeconds : 0,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString(),
  }
}

const maximumImportBytes = 3_000_000

/** JSON / CSV 批量导入预检。CSV 列：articleKey,title,cefrLevel,category,tags,summary,paragraphs(JSON),estimatedMinutes。 */
export function parseReadingImport(content: string, filename = ""): ReadingImportResult {
  const issues: ReadingImportResult["issues"] = []
  if (new Blob([content]).size > maximumImportBytes) {
    return { items: [], issues: [{ row: 0, message: "导入内容超过 3 MB。" }] }
  }
  const trimmed = content.trim()
  if (!trimmed) {
    return { items: [], issues: [{ row: 0, message: "导入内容为空。" }] }
  }
  let rows: unknown[] = []
  if (filename.toLowerCase().endsWith(".csv") || trimmed.startsWith("articleKey,")) {
    rows = parseCsvRows(trimmed)
  } else {
    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      return { items: [], issues: [{ row: 0, message: "JSON 数据无法解析。" }] }
    }
    if (Array.isArray(parsed)) {
      rows = parsed
    } else if (isRecord(parsed) && Array.isArray(parsed.articles)) {
      rows = parsed.articles
    } else if (isRecord(parsed) && parseReadingArticleInput(parsed)) {
      rows = [parsed]
    } else {
      return { items: [], issues: [{ row: 0, message: "JSON 需为语篇对象或数组。" }] }
    }
  }
  const items: ReadingArticle[] = []
  const seen = new Set<string>()
  rows.forEach((row, index) => {
    const article = parseReadingArticleInput(row)
    if (!article) {
      issues.push({ row: index + 1, message: "字段不符合语篇契约。" })
      return
    }
    if (seen.has(article.articleKey)) {
      issues.push({ row: index + 1, message: `重复的语篇标识 ${article.articleKey}。` })
      return
    }
    seen.add(article.articleKey)
    items.push(article)
  })
  return { items, issues }
}

function parseCsvRows(content: string): unknown[] {
  const lines = content
    .replace(/\r/g, "")
    .split("\n")
    .filter((line) => line.trim())
  if (lines.length === 0) {
    return []
  }
  const header = parseCsvLine(lines[0]).map((cell) => cell.trim())
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line)
    const row: Record<string, unknown> = {}
    header.forEach((name, index) => {
      row[name] = cells[index] ?? ""
    })
    try {
      row.paragraphs = JSON.parse(String(row.paragraphs ?? "[]")) as unknown
    } catch {
      row.paragraphs = []
    }
    const rawTags = String(row.tags ?? "")
    row.tags = rawTags
      ? rawTags
          .split(/[|，,]/)
          .map((tag) => tag.trim())
          .filter(Boolean)
      : []
    row.estimatedMinutes = Number(row.estimatedMinutes ?? 1)
    return row
  })
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ""
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index]
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"'
        index += 1
      } else {
        quoted = !quoted
      }
    } else if (char === "," && !quoted) {
      cells.push(current)
      current = ""
    } else {
      current += char
    }
  }
  cells.push(current)
  return cells
}
