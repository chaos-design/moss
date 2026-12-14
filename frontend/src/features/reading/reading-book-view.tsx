"use client"

import { BookOpenIcon, CopyIcon, HeartIcon, PencilIcon, Volume2Icon } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import type { ReaderAnnotation } from "@/features/reading/use-reading-prefs"
import { type DictionaryEntry, lookupReaderDictionary } from "@/lib/reader-dictionary"
import {
  getPageCount,
  getPageIndex,
  getPageParagraphIndexes,
  normalizeReadingPhrase,
} from "@/lib/reading-page"
import { matchPhraseToLibrary } from "@/lib/reading-selection"
import type {
  ReadingArticle,
  ReadingParagraph,
  ReadingProgress,
  ReadingSentence,
} from "@/lib/reading-types"
import { cn } from "@/lib/utils"

/**
 * 正文视图：仿阅读器的排版与划词交互。
 * 连续滚动为单栏，单页聚焦为居中页，双页并排做书本翻页。
 * 地道词组黄色高亮，生词绿色，词卡在词上方浮出；选中词加红框与橙色波浪下划线。
 * 分页视图底部居中显示「页码 / 总页数」。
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
  phraseHighlightCategory = "all",
  pairedLayout = "balanced",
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
  /** 词组高亮分类：只高亮所选场景分类的词组；"all" 高亮全部。 */
  phraseHighlightCategory?: string
  pairedLayout?: "balanced" | "compact"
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

  // 点词浮层：点正文词/词组展开该词卡片；点其他位置收起。内容细节仍在右侧解析区。
  const [peekedPhrase, setPeekedPhrase] = useState("")

  function openPeek(phrase: string) {
    setPeekedPhrase(phrase)
  }

  // 全局收起：鼠标/触摸按下落点不在任何词按钮内就收起浮层。
  useEffect(() => {
    if (!peekedPhrase) {
      return
    }
    function handleOutside(event: globalThis.MouseEvent | globalThis.TouchEvent) {
      const target = event.target as HTMLElement | null
      if (target?.closest("[data-reader-word]")) {
        return
      }
      setPeekedPhrase("")
    }
    document.addEventListener("mousedown", handleOutside)
    document.addEventListener("touchstart", handleOutside)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      document.removeEventListener("touchstart", handleOutside)
    }
  }, [peekedPhrase])

  const wordProps = {
    onSelectWord,
    onPeek: openPeek,
    peekedPhrase,
    selectedWord,
    textStyle,
    annotation,
    phraseHighlight,
    phraseHighlightCategory,
  }

  if (progress.view === "scroll") {
    return (
      <div className="mx-auto flex min-w-0 max-w-3xl flex-col gap-5 px-4 py-8 sm:px-10 sm:py-10">
        {article.paragraphs.map((paragraph) => (
          <BookPage key={paragraph.index} paragraph={paragraph} {...wordProps} />
        ))}
      </div>
    )
  }

  const pageIndex = getPageIndex(
    progress.view,
    progress.paragraphIndex,
    article.paragraphs.length,
  )
  const pageCount = getPageCount(progress.view, article.paragraphs.length)
  const isPaired = progress.view === "paired"
  const paragraphs = useMemo(
    () =>
      getPageParagraphIndexes(progress.view, progress.paragraphIndex, article.paragraphs.length)
        .map((index) => article.paragraphs[index])
        .filter((paragraph): paragraph is ReadingParagraph => Boolean(paragraph)),
    [article.paragraphs, progress.paragraphIndex, progress.view],
  )

  return (
    <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-6 py-6 sm:px-10 sm:py-10">
      <div className="relative flex min-h-[70svh] flex-1 items-stretch">
        <div
          className={cn(
            "grid min-w-0 flex-1 rounded-lg border bg-[var(--reader-surface)] p-7 shadow-[0_18px_50px_-30px_rgba(0,0,0,0.65)] sm:p-10",
            isPaired ? "lg:grid-cols-2" : "mx-auto max-w-3xl",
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
      <p className="mt-5 text-center font-mono text-[11px] tabular-nums text-[var(--reader-muted)]">
        {pageIndex + 1} / {pageCount}
      </p>
    </div>
  )
}

type WordProps = {
  onSelectWord: (word: string, sentence: ReadingSentence, paragraphIndex: number) => void
  onPeek: (phrase: string) => void
  peekedPhrase: string
  selectedWord: string
  textStyle: React.CSSProperties
  annotation: ReaderAnnotation
  phraseHighlight: boolean
  phraseHighlightCategory: string
}

function BookPage({
  paragraph,
  onSelectWord,
  onPeek,
  peekedPhrase,
  selectedWord,
  textStyle,
  annotation,
  phraseHighlight,
  phraseHighlightCategory,
  pageLabel,
  dropCap = false,
}: WordProps & {
  paragraph: ReadingArticle["paragraphs"][number]
  pageLabel?: string
  dropCap?: boolean
}) {
  return (
    <section
      className="flex min-w-0 flex-col"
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
              peekedPhrase={peekedPhrase}
              selectedWord={selectedWord}
              textStyle={textStyle}
              annotation={annotation}
              phraseHighlight={phraseHighlight}
              phraseHighlightCategory={phraseHighlightCategory}
            />{" "}
          </span>
        ))}
      </p>
    </section>
  )
}

function SentenceWords({
  sentence,
  paragraphIndex,
  onSelectWord,
  onPeek,
  peekedPhrase,
  selectedWord,
  annotation,
  phraseHighlight,
  phraseHighlightCategory,
}: WordProps & {
  sentence: ReadingSentence
  paragraphIndex: number
}) {
  const phrases = useMemo(
    () =>
      [...sentence.vocabulary.map((item) => item.text)]
        .filter((text) => phraseCategoryMatches(text, phraseHighlightCategory))
        .sort((a, b) => b.length - a.length),
    [sentence.vocabulary, phraseHighlightCategory],
  )
  const segments: Array<{ text: string; phrase: boolean }> = []
  const pattern = phrases.length
    ? new RegExp(
        `(${phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
        "gi",
      )
    : null
  if (pattern) {
    for (const part of sentence.english.split(pattern)) {
      if (!part) continue
      segments.push({
        text: part,
        phrase: phrases.some((p) => p.toLowerCase() === part.toLowerCase()),
      })
    }
  } else {
    segments.push({ text: sentence.english, phrase: false })
  }

  function vocabNote(text: string): string | undefined {
    const key = normalizeReadingPhrase(text)
    return sentence.vocabulary.find((item) => normalizeReadingPhrase(item.text) === key)?.note
  }

  const wavyStyle: React.CSSProperties = {
    textDecorationLine: "underline",
    textDecorationStyle: "wavy",
    textDecorationColor: "var(--reader-wavy)",
    textUnderlineOffset: 3,
    textDecorationThickness: 1,
  }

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
                  "group relative inline max-w-full whitespace-normal break-words rounded-sm px-0.5",
                  phraseHighlight && "bg-[var(--reader-highlight)] text-[var(--reader-text)]",
                )}
                style={
                  selectedWord.toLowerCase() === segment.text.toLowerCase()
                    ? { ...wavyStyle, background: "var(--reader-selected)" }
                    : annotation === "underline"
                      ? wavyStyle
                      : undefined
                }
                onClick={(event) => {
                  onSelectWord(segment.text, sentence, paragraphIndex)
                  event.stopPropagation()
                  onPeek(segment.text)
                }}
              >
                {segment.text}
                <WordCard
                  phrase={segment.text}
                  note={vocabNote(segment.text)}
                  open={peekedPhrase.toLowerCase() === segment.text.toLowerCase()}
                />
              </button>,
            ]
          : segment.text
              .split(/(\s+)/)
              .filter((word) => word.length > 0)
              .map((word, wordIndex) => {
                if (/^\s+$/.test(word)) {
                  return <span key={`s-${segmentIndex}-${wordIndex}`}>{word}</span>
                }
                const clean = word.replace(/[^A-Za-z']/g, "")
                const isSelected = selectedWord.toLowerCase() === clean.toLowerCase()
                const isVocab =
                  Boolean(lookupReaderDictionary(clean)) || Boolean(vocabNote(word))
                return (
                  <button
                    key={`w-${segmentIndex}-${wordIndex}`}
                    type="button"
                    data-reader-word=""
                    className={cn(
                      "group relative rounded-sm px-px",
                      isVocab && annotation !== "opacity" && "text-[var(--reader-green)]",
                      isSelected &&
                        "rounded border border-[var(--reader-red)] bg-[var(--reader-selected)] px-0.5",
                    )}
                    style={isVocab && annotation === "underline" ? wavyStyle : undefined}
                    onClick={(event) => {
                      onSelectWord(clean, sentence, paragraphIndex)
                      event.stopPropagation()
                      onPeek(clean)
                    }}
                  >
                    {word}
                    <WordCard
                      phrase={clean}
                      note={vocabNote(word)}
                      open={peekedPhrase.toLowerCase() === clean.toLowerCase()}
                    />
                  </button>
                )
              }),
      )}
    </>
  )
}

function WordCard({ phrase, note, open }: { phrase: string; note?: string; open: boolean }) {
  const [copied, setCopied] = useState(false)
  const entry: DictionaryEntry | undefined = lookupReaderDictionary(phrase)
  const senses = entry?.senses ?? (note ? [{ pos: "词", meaning: note }] : [])

  return (
    <span
      aria-hidden="true"
      className={cn(
        "reader-word-card pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-64 max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col gap-2 rounded-lg border border-[var(--reader-border)] bg-[var(--reader-surface)] p-3 text-left shadow-[0_16px_40px_-16px_rgba(0,0,0,0.7)]",
        open && "flex",
      )}
    >
      <span className="flex items-start gap-1.5">
        <span className="min-w-0 flex-1 truncate text-base font-semibold text-[var(--reader-text)]">
          {phrase}
        </span>
        <HeartIcon className="size-4 shrink-0 fill-[var(--reader-red)] text-[var(--reader-red)]" />
        <PencilIcon className="size-3.5 shrink-0 text-[var(--reader-muted)]" />
      </span>
      <span className="flex items-center gap-1.5 text-[11px] text-[var(--reader-muted)]">
        <span className="rounded-sm bg-[var(--reader-surface-2)] px-1 py-px font-sans">us</span>
        <span className="font-sans">{entry?.phonetic ?? ""}</span>
        {entry?.phonetic ? <Volume2Icon className="size-3.5" /> : null}
      </span>
      {senses.length > 0 ? (
        <span className="flex flex-col gap-1 border-t border-[var(--reader-border)] pt-2">
          {senses.map((sense, index) => (
            <span key={index} className="flex gap-1.5 text-[11px] leading-4">
              <span className="shrink-0 rounded-sm bg-[var(--reader-surface-2)] px-1 font-sans text-[10px] text-[var(--reader-muted)]">
                {sense.pos}
              </span>
              <span className="text-[var(--reader-text)]">{sense.meaning}</span>
            </span>
          ))}
        </span>
      ) : null}
      {entry?.example ? (
        <span className="flex flex-col gap-0.5 border-t border-[var(--reader-border)] pt-2 text-[11px] leading-4">
          <span className="font-serif italic text-[var(--reader-text)]">{entry.example}</span>
          <span className="text-[var(--reader-muted)]">{entry.exampleTranslation}</span>
        </span>
      ) : null}
      {entry?.tags?.length ? (
        <span className="flex items-center gap-1 font-sans text-[10px] text-[var(--reader-muted)]">
          {entry.tags.map((tag) => (
            <span key={tag} className="rounded-sm border border-[var(--reader-border)] px-1">
              {tag}
            </span>
          ))}
          <span className="ml-auto font-mono">{entry.level}</span>
        </span>
      ) : null}
      <span className="flex items-center justify-between border-t border-[var(--reader-border)] pt-1.5 font-sans text-[10px] text-[var(--reader-muted)]">
        <span>例句 {entry?.example ? 1 : 0}</span>
        <CopyIcon
          className="size-3.5 cursor-pointer"
          onClick={(event) => {
            event.stopPropagation()
            setCopied(true)
          }}
          aria-label={copied ? "已复制" : "复制"}
        />
      </span>
    </span>
  )
}

/**
 * 词组是否落在所选高亮分类内。"all" 全部命中；否则按词组在内置词库里的
 * sceneCategory 判断，未收录的词组不计入指定分类。
 */
function phraseCategoryMatches(phrase: string, category: string): boolean {
  if (category === "all") {
    return true
  }
  const match = matchPhraseToLibrary(phrase)
  return match.matched ? match.item.sceneCategory === category : false
}

/** 阅读模式图标，供工具栏与空状态复用。 */
export function BookViewGlyph() {
  return <BookOpenIcon aria-hidden="true" />
}
