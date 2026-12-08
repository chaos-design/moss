import type { ReadingParagraph, ReadingSentence } from "@/lib/reading-types"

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
