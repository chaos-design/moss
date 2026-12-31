"use client"

import { BookOpenIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { memo, useCallback, useEffect, useMemo, useState } from "react"
import { ReadingWordCard, type WordCardSpeech } from "@/features/reading/reading-word-card"
import type { ReaderAnnotation } from "@/features/reading/use-reading-prefs"
import { lookupReaderDictionary } from "@/lib/reader-dictionary"
import {
  getPageCount,
  getPageIndex,
  getPageParagraphIndexes,
  normalizeReadingPhrase,
} from "@/lib/reading-page"
import type {
  ReadingArticle,
  ReadingParagraph,
  ReadingProgress,
  ReadingSentence,
} from "@/lib/reading-types"
import { cn } from "@/lib/utils"

/** 点词浮层锚点：词组 + 锚点按钮视口 rect + 来源句，供快速导入带入上下文。 */
type PeekState = {
  phrase: string
  anchor: DOMRect
  sentence: ReadingSentence
  paragraphIndex: number
}

/**
 * 正文视图：仿阅读器的排版与划词交互。
 * 连续滚动为单栏，单页聚焦为居中页，双页并排做书本翻页。
 * 地道词组黄色高亮，生词绿色，点词组弹固定浮窗（收藏/编辑/复制/语音）；
 * 选中词加红框与橙色波浪下划线。分页视图底部居中显示「页码 / 总页数」。
 */
export function ReadingBookView({
  article,
  progress,
  onSelectWord,
  selectedWord,
  fontSize,
  lineHeight = 2,
  fontFamily = "Georgia, serif",
  bold = false,
  annotation = "underline",
  phraseHighlight = true,
  showTranslation = true,
  pairedLayout = "balanced",
  pageWidth = "medium",
  onPageChange,
  wordCard,
  onImportPhrase,
}: {
  article: ReadingArticle
  progress: ReadingProgress
  onSelectWord: (word: string, sentence: ReadingSentence, paragraphIndex: number) => void
  selectedWord: string
  fontSize: number
  lineHeight?: number
  fontFamily?: string
  bold?: boolean
  annotation?: ReaderAnnotation
  phraseHighlight?: boolean
  /** 显示译文：正文段落下方展示中文翻译。默认开启。 */
  showTranslation?: boolean
  pairedLayout?: "balanced" | "compact"
  /** 页宽：作用在正文容器的最大宽度。 */
  pageWidth?: "narrow" | "medium" | "wide"
  /** 翻页回调（单页/双栏）：delta 为 ±1；滚动模式不渲染翻页控件。 */
  onPageChange?: (delta: number) => void
  /** 词组浮窗的能力注入：收藏状态与动作、编辑入口、语音播放。 */
  wordCard?: WordCardSpeech
  /** 词组浮窗快速导入入口：随来源句与段落一起触发导入弹窗。 */
  onImportPhrase?: (phrase: string, sentence: ReadingSentence, paragraphIndex: number) => void
}) {
  const textStyle = useMemo(
    () => ({
      fontSize: `${fontSize}px`,
      lineHeight,
      fontFamily,
      fontWeight: bold ? 600 : 400,
    }),
    [bold, fontFamily, fontSize, lineHeight],
  )

  // 点词浮层：只给词组（vocabulary 条目）用；点正文其他位置收起。细节在右侧解析区。
  const [peek, setPeek] = useState<PeekState | null>(null)

  // 切视图 / 换语篇位置时收起浮层，避免跨页残留。
  useEffect(() => {
    setPeek(null)
  }, [progress.view, progress.paragraphIndex, article.articleKey])

  // 全局收起：鼠标/触摸按下落点不在词组按钮或浮窗内就收起。
  useEffect(() => {
    if (!peek) {
      return
    }
    function handleOutside(event: globalThis.MouseEvent | globalThis.TouchEvent) {
      const target = event.target as HTMLElement | null
      if (target?.closest("[data-reader-word], [data-reader-card]")) {
        return
      }
      setPeek(null)
    }
    document.addEventListener("mousedown", handleOutside)
    document.addEventListener("touchstart", handleOutside)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      document.removeEventListener("touchstart", handleOutside)
    }
  }, [peek])

  const openPeek = useCallback(
    (phrase: string, anchor: DOMRect, sentence: ReadingSentence, paragraphIndex: number) => {
      setPeek({ phrase, anchor, sentence, paragraphIndex })
    },
    [],
  )
  const closePeek = useCallback(() => setPeek(null), [])

  const wordProps = useMemo(
    () => ({
      onSelectWord,
      onPeek: openPeek,
      selectedWord,
      peekedPhrase: peek?.phrase ?? "",
      textStyle,
      annotation,
      phraseHighlight,
    }),
    [onSelectWord, openPeek, selectedWord, peek, textStyle, annotation, phraseHighlight],
  )

  // 页宽：作用在正文容器的最大宽度。
  const pageWidthClass = { narrow: "max-w-2xl", medium: "max-w-3xl", wide: "max-w-4xl" }[
    pageWidth
  ]

  // 当前页（双页）应渲染的段落。hooks 必须在任何早返回之前无条件调用，
  // 否则 scroll 与非 scroll 视图切换时 hooks 数量不一致会触发渲染错误。
  const paragraphs = useMemo(
    () =>
      getPageParagraphIndexes(progress.view, progress.paragraphIndex, article.paragraphs.length)
        .map((index) => article.paragraphs[index])
        .filter((paragraph): paragraph is ReadingParagraph => Boolean(paragraph)),
    [article.paragraphs, progress.paragraphIndex, progress.view],
  )

  if (progress.view === "scroll") {
    return (
      <>
        <div
          className={cn(
            "mx-auto flex w-full min-w-0 flex-col gap-5 px-4 py-8 sm:px-10 sm:py-10",
            pageWidthClass,
          )}
        >
          {article.paragraphs.map((paragraph) => (
            <BookPage
              key={paragraph.index}
              paragraph={paragraph}
              showTranslation={showTranslation}
              {...wordProps}
            />
          ))}
        </div>
        {peek ? (
          <PeekedWordCard
            peek={peek}
            note={vocabNoteFor(peek.phrase, article)}
            wordCard={wordCard}
            onImportPhrase={(phrase, sentence, paragraphIndex) =>
              onImportPhrase?.(phrase, sentence, paragraphIndex)
            }
            onClose={closePeek}
          />
        ) : null}
      </>
    )
  }

  const pageIndex = getPageIndex(
    progress.view,
    progress.paragraphIndex,
    article.paragraphs.length,
  )
  const pageCount = getPageCount(progress.view, article.paragraphs.length)
  const isPaired = progress.view === "paired"
  const canPrev = progress.paragraphIndex > 0
  const canNext = progress.paragraphIndex + 1 < article.paragraphs.length

  return (
    <>
      <div
        className={cn(
          "mx-auto flex w-full min-h-full flex-col px-6 py-6 sm:px-10 sm:py-10",
          isPaired ? "max-w-5xl" : pageWidthClass,
        )}
      >
        <div className="relative flex min-h-[70svh] flex-1 items-stretch">
          <div
            className={cn(
              "grid min-w-0 flex-1 p-1",
              isPaired ? "lg:grid-cols-2" : "mx-auto w-full",
              !isPaired && pageWidthClass,
              isPaired && pairedLayout === "compact" ? "lg:gap-5" : "lg:gap-10",
            )}
          >
            <fieldset className="contents">
              <legend className="sr-only">第 {pageIndex + 1} 页</legend>
              {paragraphs.map((paragraph, index) => (
                <BookPage
                  key={paragraph.index}
                  paragraph={paragraph}
                  pageLabel={isPaired ? (index === 0 ? "左页" : "右页") : undefined}
                  dropCap={index === 0}
                  showTranslation={showTranslation}
                  {...wordProps}
                />
              ))}
              {isPaired && paragraphs.length === 1 ? (
                <div className="hidden min-h-32 items-center justify-center text-sm text-[var(--reader-muted)] lg:flex">
                  本页仅一段
                </div>
              ) : null}
            </fieldset>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-center gap-3 text-[var(--reader-muted)]">
          <button
            type="button"
            aria-label="上一页"
            disabled={!canPrev}
            className="flex size-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--reader-surface-2)] disabled:opacity-40 disabled:hover:bg-transparent"
            onClick={() => onPageChange?.(-1)}
          >
            <ChevronLeftIcon className="size-4" />
          </button>
          <p className="text-center font-mono text-[11px] tabular-nums">
            {pageIndex + 1} / {pageCount}
          </p>
          <button
            type="button"
            aria-label="下一页"
            disabled={!canNext}
            className="flex size-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--reader-surface-2)] disabled:opacity-40 disabled:hover:bg-transparent"
            onClick={() => onPageChange?.(1)}
          >
            <ChevronRightIcon className="size-4" />
          </button>
        </div>
      </div>
      {peek ? (
        <PeekedWordCard
          peek={peek}
          note={vocabNoteFor(peek.phrase, article)}
          wordCard={wordCard}
          onImportPhrase={(phrase, sentence, paragraphIndex) =>
            onImportPhrase?.(phrase, sentence, paragraphIndex)
          }
          onClose={closePeek}
        />
      ) : null}
    </>
  )
}

type WordProps = {
  onSelectWord: (word: string, sentence: ReadingSentence, paragraphIndex: number) => void
  onPeek: (
    phrase: string,
    anchor: DOMRect,
    sentence: ReadingSentence,
    paragraphIndex: number,
  ) => void
  selectedWord: string
  /** 当前打开浮窗的锚点词（空串表示未打开），在正文中保持高亮。 */
  peekedPhrase: string
  textStyle: React.CSSProperties
  annotation: ReaderAnnotation
  phraseHighlight: boolean
}

const BookPage = memo(function BookPage({
  paragraph,
  onSelectWord,
  onPeek,
  selectedWord,
  peekedPhrase,
  textStyle,
  annotation,
  phraseHighlight,
  showTranslation,
  pageLabel,
  dropCap = false,
}: WordProps & {
  paragraph: ReadingArticle["paragraphs"][number]
  pageLabel?: string
  dropCap?: boolean
  showTranslation: boolean
}) {
  // 译文字号随正文字号等比缩放（约 0.75 倍），不再固定 13px 下限导致偏小。
  const translationFontSize = Math.round(
    (Number.parseFloat(String(textStyle.fontSize)) || 16) * 0.75,
  )
  return (
    <section
      className="flex min-w-0 flex-col gap-1"
      aria-label={
        pageLabel
          ? `${pageLabel}：第 ${paragraph.index + 1} 段`
          : `第 ${paragraph.index + 1} 段`
      }
    >
      <p
        className={cn(
          "reader-justify text-[15px] text-left sm:text-[length:inherit] sm:text-justify",
          "text-[var(--reader-text)]",
          dropCap && "reader-dropcap",
        )}
        style={textStyle}
      >
        {paragraph.sentences.map((sentence) => (
          <span key={sentence.index}>
            <SentenceWords
              sentence={sentence}
              paragraphIndex={paragraph.index}
              onSelectWord={onSelectWord}
              onPeek={onPeek}
              selectedWord={selectedWord}
              peekedPhrase={peekedPhrase}
              textStyle={textStyle}
              annotation={annotation}
              phraseHighlight={phraseHighlight}
            />{" "}
          </span>
        ))}
      </p>
      {showTranslation && paragraph.chinese ? (
        <p
          className="text-left text-[var(--reader-muted)]"
          lang="zh"
          style={{ fontSize: translationFontSize, lineHeight: 1.7 }}
        >
          {paragraph.chinese}
        </p>
      ) : null}
    </section>
  )
})

/** 选中/波浪下划线样式提升到模块级，避免每个词渲染都新建对象。 */
const wavyStyle: React.CSSProperties = {
  textDecorationLine: "underline",
  textDecorationStyle: "wavy",
  textDecorationColor: "var(--reader-wavy)",
  textUnderlineOffset: 3,
  textDecorationThickness: 1,
}

const SentenceWords = memo(function SentenceWords({
  sentence,
  paragraphIndex,
  onSelectWord,
  onPeek,
  selectedWord,
  peekedPhrase,
  annotation,
  phraseHighlight,
}: WordProps & {
  sentence: ReadingSentence
  paragraphIndex: number
}) {
  // 分词与释义索引只在句子内容变化时计算一次，避免每次选中词都重建正则与线性查找。
  const { segments, noteMap } = useMemo(() => {
    const phrases = sentence.vocabulary
      .map((item) => item.text)
      .sort((a, b) => b.length - a.length)
    const notes = new Map<string, string | undefined>()
    for (const item of sentence.vocabulary) {
      notes.set(normalizeReadingPhrase(item.text), item.note)
    }
    const phraseSet = new Set(phrases.map((p) => p.toLowerCase()))
    const result: Array<{ text: string; phrase: boolean }> = []
    const pattern = phrases.length
      ? new RegExp(
          `(${phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
          "gi",
        )
      : null
    if (pattern) {
      for (const part of sentence.english.split(pattern)) {
        if (!part) continue
        result.push({ text: part, phrase: phraseSet.has(part.toLowerCase()) })
      }
    } else {
      result.push({ text: sentence.english, phrase: false })
    }
    return { segments: result, noteMap: notes }
  }, [sentence.english, sentence.vocabulary])

  const selectedLower = selectedWord.toLowerCase()
  // 点开浮窗的锚点词：与 selectedWord 独立，不写进度、不切词表，仅正文高亮。
  const peekedLower = peekedPhrase.toLowerCase()

  return (
    <>
      {segments.flatMap((segment, segmentIndex) =>
        segment.phrase
          ? [
              <button
                key={`p-${segmentIndex}`}
                type="button"
                data-reader-word=""
                className={cn(
                  "group relative inline max-w-full cursor-pointer whitespace-normal break-words rounded border border-transparent px-0.5 py-px transition-colors hover:bg-[var(--reader-highlight-strong)]",
                  phraseHighlight &&
                    "bg-[var(--reader-highlight)] text-[var(--reader-text)] decoration-[var(--reader-wavy)] underline decoration-dotted decoration-1 underline-offset-4",
                )}
                style={
                  selectedLower === segment.text.toLowerCase() ||
                  peekedLower === segment.text.toLowerCase()
                    ? {
                        ...wavyStyle,
                        background: "var(--reader-selected)",
                        boxShadow: "inset 0 0 0 1.5px var(--reader-red)",
                      }
                    : annotation === "underline"
                      ? wavyStyle
                      : undefined
                }
                onClick={(event) => {
                  onSelectWord(segment.text, sentence, paragraphIndex)
                  event.stopPropagation()
                  onPeek(
                    segment.text,
                    event.currentTarget.getBoundingClientRect(),
                    sentence,
                    paragraphIndex,
                  )
                }}
              >
                {segment.text}
              </button>,
            ]
          : segment.text
              .split(/(\s+)/)
              .filter((word) => word.length > 0)
              .map((word, wordIndex) => {
                if (/^\s+$/.test(word)) {
                  return <span key={`s-${segmentIndex}-${wordIndex}`}>{word}</span>
                }
                // 纯标点 token（独立逗号/引号等）不含字母数字：普通文本，不渲染按钮、
                // 不产生选中框。
                if (!/[\p{L}\p{N}]/u.test(word)) {
                  return <span key={`p-${segmentIndex}-${wordIndex}`}>{word}</span>
                }
                // 剥离首尾标点：标点不参与选中/高亮框，避免把逗号等包进词框。
                const match = word.match(
                  /^([^\p{L}\p{N}']*)([\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*)([^\p{L}\p{N}]*)$/u,
                )
                const lead = match?.[1] ?? ""
                const core = match?.[2] ?? word
                const trail = match?.[3] ?? ""
                const clean = core.replace(/[^A-Za-z']/g, "")
                const isSelected =
                  selectedLower === clean.toLowerCase() || peekedLower === clean.toLowerCase()
                const isVocab =
                  Boolean(lookupReaderDictionary(clean)) ||
                  noteMap.has(normalizeReadingPhrase(core))
                const vocabStyle = isVocab
                  ? annotation === "opacity"
                    ? { opacity: 0.45 }
                    : annotation === "underline"
                      ? wavyStyle
                      : undefined
                  : undefined
                const vocabClass = isVocab
                  ? annotation === "highlight"
                    ? "text-[var(--reader-green)] decoration-[var(--reader-vocab-underline)] underline decoration-1 underline-offset-2 hover:bg-[var(--reader-highlight)]"
                    : annotation === "underline"
                      ? "text-[var(--reader-green)] hover:bg-[var(--reader-highlight)]"
                      : "decoration-[var(--reader-vocab-underline)] underline decoration-dotted decoration-1 underline-offset-2 hover:bg-[var(--reader-highlight)]"
                  : undefined
                return (
                  <span key={`w-${segmentIndex}-${wordIndex}`}>
                    {lead ? <span>{lead}</span> : null}
                    <button
                      type="button"
                      data-reader-word=""
                      className={cn(
                        "group relative cursor-pointer rounded-sm border border-transparent px-0.5 py-px transition-colors hover:bg-[var(--reader-highlight)]",
                        vocabClass,
                        isSelected && "rounded bg-[var(--reader-selected)]",
                      )}
                      style={
                        isSelected
                          ? { boxShadow: "inset 0 0 0 1.5px var(--reader-red)" }
                          : vocabStyle
                      }
                      onClick={(event) => {
                        // 普通单词只弹浮窗查释义：不切右侧词表、不写阅读进度，
                        // 避免逐词查询触发整篇重渲染与频繁本地/云端持久化。
                        event.stopPropagation()
                        onPeek(
                          clean,
                          event.currentTarget.getBoundingClientRect(),
                          sentence,
                          paragraphIndex,
                        )
                      }}
                    >
                      {core}
                    </button>
                    {trail ? <span>{trail}</span> : null}
                  </span>
                )
              }),
      )}
    </>
  )
})

/** 在整篇语篇里查某个词组的词汇备注（浮窗释义兜底）。 */
function vocabNoteFor(phrase: string, article: ReadingArticle): string | undefined {
  const key = normalizeReadingPhrase(phrase)
  for (const paragraph of article.paragraphs) {
    for (const sentence of paragraph.sentences) {
      const hit = sentence.vocabulary.find((item) => normalizeReadingPhrase(item.text) === key)
      if (hit) {
        return hit.note
      }
    }
  }
  return undefined
}

/** 词组浮窗：挂到 body 层的单实例，位置与功能由注入的 wordCard 能力驱动。 */
function PeekedWordCard({
  peek,
  note,
  wordCard,
  onImportPhrase,
  onClose,
}: {
  peek: PeekState
  note?: string
  wordCard?: WordCardSpeech
  onImportPhrase: (phrase: string, sentence: ReadingSentence, paragraphIndex: number) => void
  onClose: () => void
}) {
  if (!wordCard) {
    return null
  }
  const { phrase, anchor, sentence, paragraphIndex } = peek
  return (
    <ReadingWordCard
      phrase={phrase}
      note={note}
      source={anchor ? "阅读语篇正文" : ""}
      anchor={anchor}
      paragraphIndex={paragraphIndex}
      onImport={() => {
        onImportPhrase(phrase, sentence, paragraphIndex)
        onClose()
      }}
      onAnalyze={() => {
        wordCard.onAnalyze(paragraphIndex)
        onClose()
      }}
      onClose={onClose}
      speak={(text, accent) => wordCard.speak(text, accent)}
      stopSpeaking={wordCard.stopSpeaking}
      speaking={wordCard.speaking}
      context={sentence.english}
    />
  )
}

/** 阅读模式图标，供工具栏与空状态复用。 */
export function BookViewGlyph() {
  return <BookOpenIcon aria-hidden="true" />
}
