import { indexExistingExpressionsByPhrase } from "@/lib/expression-import"
import { builtInExpressionItems, normalizeExpressionPhrase } from "@/lib/expression-library"
import type { ExpressionLibraryItem } from "@/lib/expression-library-schema"
import type { ReadingParagraph, ReadingSelection, ReadingSentence } from "@/lib/reading-types"

/**
 * 划词匹配与解析区构建（issue #12 第 3.5 / 4.4 节）。
 *
 * 匹配只在本地索引里做，不发起网络请求：命中内置词库 → 打开详情；未命中 →
 * 提供「生成并导入」入口。`buildParagraphNotes` 把当前句的词汇 / 结构与用法
 * 解析成可读分组，供逐句精读展示。
 */

export type ExpressionMatchResult =
  | { matched: true; item: ExpressionLibraryItem }
  | { matched: false; phrase: string }

export function matchPhraseToLibrary(
  phrase: string,
  items: readonly ExpressionLibraryItem[] = builtInExpressionItems,
): ExpressionMatchResult {
  const normalized = normalizeExpressionPhrase(phrase)
  if (!normalized) {
    return { matched: false, phrase }
  }
  // 与词库页共用同一套归一化索引，保证「同一个词跨场景算同一条」。
  const index = indexExistingExpressionsByPhrase(items)
  const item = index.get(normalized)
  return item ? { matched: true, item } : { matched: false, phrase }
}

export function buildReadingSelection(input: {
  phrase: string
  articleKey: string
  paragraphIndex: number
  sentenceIndex: number
  sourceSentence: ReadingSentence
}): ReadingSelection {
  const normalizedPhrase = normalizeExpressionPhrase(input.phrase)
  return {
    phrase: input.phrase,
    normalizedPhrase,
    articleKey: input.articleKey,
    paragraphIndex: input.paragraphIndex,
    sentenceIndex: input.sourceSentence.index,
    sourceSentence: input.sourceSentence.english,
    sourceTranslation: input.sourceSentence.chinese,
  }
}

export type SentenceNotes = {
  vocabulary: { text: string; note: string }[]
  structure: string
  usage: string
}

/** 把当前句解析成精读区要展示的内容。没有解析数据时给诚实的空文案，不编造。 */
export function buildSentenceNotes(sentence: ReadingSentence): SentenceNotes {
  return {
    vocabulary: sentence.vocabulary,
    structure: sentence.grammarNote ?? "",
    usage: sentence.usageNote ?? "",
  }
}

/** 段落里可划词的地道表达（去重，保持出现顺序）。 */
export function collectParagraphPhrases(paragraph: ReadingParagraph): string[] {
  const seen = new Set<string>()
  const phrases: string[] = []
  for (const sentence of paragraph.sentences) {
    for (const word of sentence.vocabulary) {
      const key = normalizeExpressionPhrase(word.text)
      if (!key || seen.has(key)) {
        continue
      }
      seen.add(key)
      phrases.push(word.text)
    }
  }
  return phrases
}
