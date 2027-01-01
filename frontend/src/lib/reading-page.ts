import type {
  ReadingArticle,
  ReadingProgress,
  ReadingStats,
  ReadingView,
  ReadingWordNote,
} from "@/lib/reading-types"

/**
 * 阅读视图的纯派生物（R1/R5/R6）。
 *
 * 页码不单独持久化：始终由 progress.paragraphIndex 与 view 推导。
 * 这里不依赖 React，也不访问存储。
 */

export function isReadingView(value: unknown): value is ReadingView {
  return value === "scroll" || value === "single" || value === "paired"
}

export function getPageSize(view: ReadingView, totalParagraphs: number): number {
  if (view === "single") {
    return 1
  }
  if (view === "paired") {
    return 2
  }
  return Math.max(1, totalParagraphs)
}

export function getPageCount(view: ReadingView, totalParagraphs: number): number {
  if (totalParagraphs <= 0) {
    return 1
  }
  return Math.max(1, Math.ceil(totalParagraphs / getPageSize(view, totalParagraphs)))
}

export function getPageIndex(
  view: ReadingView,
  paragraphIndex: number,
  totalParagraphs: number,
): number {
  if (view === "scroll" || totalParagraphs <= 0) {
    return 0
  }
  const size = getPageSize(view, totalParagraphs)
  const page = Math.floor(Math.max(0, paragraphIndex) / size)
  return Math.min(page, getPageCount(view, totalParagraphs) - 1)
}

export function getParagraphIndexForPage(
  view: ReadingView,
  pageIndex: number,
  totalParagraphs: number,
): number {
  if (view === "scroll" || totalParagraphs <= 0) {
    return 0
  }
  const size = getPageSize(view, totalParagraphs)
  const maxPage = getPageCount(view, totalParagraphs) - 1
  const safePage = Math.min(Math.max(0, Math.floor(pageIndex)), maxPage)
  return Math.min(safePage * size, totalParagraphs - 1)
}

export function getPageParagraphIndexes(
  view: ReadingView,
  paragraphIndex: number,
  totalParagraphs: number,
): number[] {
  if (totalParagraphs <= 0) {
    return []
  }
  if (view === "scroll") {
    return Array.from({ length: totalParagraphs }, (_, index) => index)
  }
  const size = getPageSize(view, totalParagraphs)
  const page = getPageIndex(view, paragraphIndex, totalParagraphs)
  const start = page * size
  return Array.from({ length: size }, (_, offset) => start + offset).filter(
    (index) => index < totalParagraphs,
  )
}

export function getReadingStats(
  article: ReadingArticle,
  progress: ReadingProgress,
  notes: readonly ReadingWordNote[] = [],
): ReadingStats {
  const total = article.paragraphs.length
  const pageIndexes = getPageParagraphIndexes(progress.view, progress.paragraphIndex, total)
  const paragraphs = article.paragraphs.filter((paragraph) =>
    pageIndexes.includes(paragraph.index),
  )
  const readParagraphs = new Set(progress.readParagraphs)
  const readSentences = new Set(progress.readSentences)

  let pageParagraphs = 0
  let pageSentences = 0
  for (const paragraph of paragraphs) {
    if (readParagraphs.has(paragraph.index)) {
      pageParagraphs += 1
    }
    for (const sentence of paragraph.sentences) {
      if (readSentences.has(sentence.index)) {
        pageSentences += 1
      }
    }
  }

  const vocabulary = new Set<string>()
  for (const paragraph of article.paragraphs) {
    for (const sentence of paragraph.sentences) {
      for (const item of sentence.vocabulary) {
        const key = normalizeReadingPhrase(item.text)
        if (key) {
          vocabulary.add(key)
        }
      }
    }
  }

  const marked = new Set(progress.markedExpressions)
  for (const note of notes) {
    if (!note.deletedAt) {
      marked.add(note.normalizedPhrase)
    }
  }

  return {
    pageParagraphs,
    pageSentences,
    bookParagraphs: readParagraphs.size,
    bookSentences: readSentences.size,
    uniqueVocabulary: vocabulary.size,
    markedExpressions: marked.size,
  }
}

/** 与词库归一化不同：只做文本归一，不做词形还原，避免合并不同表达。 */
export function normalizeReadingPhrase(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}
