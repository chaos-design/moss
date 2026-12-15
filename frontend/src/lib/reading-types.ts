/**
 * 在线阅读学习（issue #12）的领域契约。
 *
 * 这里只定义阅读数据模型，不含 React。语篇内容来自 `reading-articles.ts`（内置）
 * 或用户粘贴文本；阅读进度与视图偏好属于本地阅读状态（`reading-state.ts`），
 * 不进入学习记忆快照，导航 / 被动阅读不记任何学习事件。
 */

export type ReadingMode = "bilingual" | "sentence"

/** 书本式翻页模型，与阅读模式正交：对照偏双页/连续，精读偏单页聚焦。 */
export type ReadingView = "scroll" | "single" | "paired"

export type ReadingCefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2"

export type ReadingSource = "builtin" | "imported" | "external"

/** 单句：词汇与结构解析的载体。句子在语篇内有稳定 index，推进与状态都按它记账。 */
export type ReadingSentence = {
  index: number
  english: string
  chinese: string
  vocabulary: { text: string; note: string }[]
  grammarNote?: string
  usageNote?: string
}

export type ReadingParagraph = {
  index: number
  english: string
  chinese: string
  sentences: ReadingSentence[]
}

export type ReadingArticle = {
  /** 内置语篇为稳定 slug；导入语篇为本地 clientId。 */
  articleKey: string
  title: string
  source: ReadingSource
  cefrLevel: ReadingCefrLevel
  category: string
  tags: string[]
  summary?: string
  /** 外部来源的展示名，例如「BBC」、《经济学人》；本地语篇可省略。 */
  sourceLabel?: string
  /** 外部来源的原文链接，用于回溯出处；本地语篇可省略。 */
  sourceUrl?: string
  paragraphs: ReadingParagraph[]
  /** 通读预计时长（分钟），仅用于展示。 */
  estimatedMinutes: number
}

/** 阅读进度：位置与已读标记。mode 切换保留位置，view 切换不影响位置。 */
export type ReadingProgress = {
  articleKey: string
  mode: ReadingMode
  view: ReadingView
  paragraphIndex: number
  sentenceIndex: number
  readParagraphs: number[]
  readSentences: number[]
  /** 段落级书签：「回到这里」。 */
  bookmarks: number[]
  /** 已标记的地道表达身份（sceneCategory:normalizedPhrase），去重。 */
  markedExpressions: string[]
  /** 译文挑战模式是否开启（隐藏译文）。 */
  hideTranslation: boolean
  /** 累计阅读时长（秒），只落在阅读状态，不算学习事件。 */
  readingSeconds: number
  updatedAt: string
}

/** 划词选区：定位到具体句子，供详情 Sheet 与快速导入携带来源。 */
export type ReadingSelection = {
  phrase: string
  normalizedPhrase: string
  articleKey: string
  paragraphIndex: number
  sentenceIndex: number
  sourceSentence: string
  sourceTranslation: string
}

export type ReadingPanelTab = "words" | "sentences" | "stats"

export type ReadingRelatedPhrase = {
  phrase: string
  translation?: string
  note?: string
  createdAt: string
}

/** 用户围绕当前词/词组补充的阅读笔记，不进入学习记忆或向量库。 */
export type ReadingWordNote = {
  clientId: string
  articleKey: string
  phrase: string
  normalizedPhrase: string
  translation?: string
  note?: string
  /** 是否已收藏（词卡/词表爱心）；本机与云端同步。 */
  starred?: boolean
  relatedPhrases: ReadingRelatedPhrase[]
  sourceParagraphIndex: number
  sourceSentenceIndex: number
  createdAt: string
  updatedAt: string
  deletedAt?: string
}

export type ReadingStats = {
  pageParagraphs: number
  pageSentences: number
  bookParagraphs: number
  bookSentences: number
  uniqueVocabulary: number
  markedExpressions: number
}
