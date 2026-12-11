"use client"

import { useMemo } from "react"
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

/**
 * 正文视图（R1/R5）：按 progress.view 分派连续滚动、单页聚焦或双页并排。
 * 页码由段落索引派生；这里只负责渲染，不写持久化，也不记学习事件。
 * 视觉对齐参考稿：地道词组黄色高亮，选中词加红框与橙色波浪下划线，
 * 悬停/聚焦时在词上方浮出词卡；分页视图底部居中显示「页码 / 总页数」。
 */
export function ReadingBookView({
  article,
  progress,
  onSelectWord,
  selectedWord,
  fontSize,
  pairedLayout = "balanced",
}: {
  article: ReadingArticle
  progress: ReadingProgress
  onSelectWord: (word: string, sentence: ReadingSentence, paragraphIndex: number) => void
  selectedWord: string
  fontSize: number
  pairedLayout?: "balanced" | "compact"
}) {
  const paragraphs = useMemo(
    () =>
      getPageParagraphIndexes(progress.view, progress.paragraphIndex, article.paragraphs.length)
        .map((index) => article.paragraphs[index])
        .filter((paragraph): paragraph is ReadingParagraph => Boolean(paragraph)),
    [article.paragraphs, progress.paragraphIndex, progress.view],
  )

  if (progress.view === "scroll") {
    return (
      <div className="mx-auto flex min-w-0 max-w-3xl flex-col gap-6">
        {article.paragraphs.map((paragraph) => (
          <BookPage
            key={paragraph.index}
            paragraph={paragraph}
            hideTranslation={progress.hideTranslation}
            selectedWord={selectedWord}
            fontSize={fontSize}
            onSelectWord={onSelectWord}
            level={article.cefrLevel}
          />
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

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <fieldset
        className={cn(
          "grid min-w-0 gap-6",
          isPaired ? "lg:grid-cols-2" : "mx-auto max-w-3xl",
          isPaired && pairedLayout === "compact" ? "lg:gap-4" : "lg:gap-8",
        )}
      >
        <legend className="sr-only">第 {pageIndex + 1} 页</legend>
        {paragraphs.map((paragraph, index) => (
          <BookPage
            key={paragraph.index}
            paragraph={paragraph}
            hideTranslation={progress.hideTranslation}
            selectedWord={selectedWord}
            fontSize={fontSize}
            onSelectWord={onSelectWord}
            level={article.cefrLevel}
            pageLabel={isPaired ? (index === 0 ? "左页" : "右页") : undefined}
          />
        ))}
        {isPaired && paragraphs.length === 1 ? (
          <div className="hidden min-h-32 items-center justify-center rounded-lg border border-dashed p-6 text-sm text-muted-foreground lg:flex">
            本页仅一段
          </div>
        ) : null}
      </fieldset>
      <p className="text-center font-mono text-xs tabular-nums text-muted-foreground">
        {pageIndex + 1} / {pageCount}
      </p>
    </div>
  )
}

function BookPage({
  paragraph,
  hideTranslation,
  selectedWord,
  fontSize,
  onSelectWord,
  pageLabel,
  level,
}: {
  paragraph: ReadingArticle["paragraphs"][number]
  hideTranslation: boolean
  selectedWord: string
  fontSize: number
  onSelectWord: (word: string, sentence: ReadingSentence, paragraphIndex: number) => void
  level: string
  pageLabel?: string
}) {
  const phraseSet = useMemo(
    () => new Set(paragraph.sentences.flatMap((s) => s.vocabulary.map((v) => v.text))),
    [paragraph],
  )

  return (
    <section
      className="flex min-w-0 flex-col gap-2"
      aria-label={
        pageLabel
          ? `${pageLabel}：第 ${paragraph.index + 1} 段`
          : `第 ${paragraph.index + 1} 段`
      }
    >
      {pageLabel ? (
        <p className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
          {pageLabel}
        </p>
      ) : null}
      <p className="font-serif leading-loose" style={{ fontSize: `${fontSize}px` }}>
        {paragraph.sentences.map((sentence) => (
          <span key={sentence.index}>
            <SentenceWords
              sentence={sentence}
              paragraphIndex={paragraph.index}
              phraseSet={phraseSet}
              selectedWord={selectedWord}
              onSelectWord={onSelectWord}
              level={level}
            />{" "}
          </span>
        ))}
      </p>
      {!hideTranslation ? (
        <p className="mt-1 text-sm leading-6 text-muted-foreground" lang="zh">
          {paragraph.chinese}
        </p>
      ) : null}
    </section>
  )
}

function HoverCard({ word, note, level }: { word: string; note?: string; level: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden w-56 -translate-x-1/2 rounded-lg border bg-card p-2.5 text-left shadow-lg group-hover:block group-focus-within:block"
    >
      <span className="flex items-center gap-1.5">
        <span className="font-serif text-sm font-semibold">{word}</span>
        <span className="ml-auto rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-medium text-primary">
          {level}
        </span>
      </span>
      {note ? (
        <span className="mt-1 block text-xs leading-5 text-foreground">{note}</span>
      ) : (
        <span className="mt-1 block text-xs text-muted-foreground">点选后在右侧查看详情</span>
      )}
      <span className="mt-1.5 block text-[10px] uppercase tracking-wide text-muted-foreground">
        地道表达
      </span>
    </span>
  )
}

function SentenceWords({
  sentence,
  paragraphIndex,
  phraseSet,
  selectedWord,
  onSelectWord,
  level,
}: {
  sentence: ReadingSentence
  paragraphIndex: number
  phraseSet: ReadonlySet<string>
  selectedWord: string
  onSelectWord: (word: string, sentence: ReadingSentence, paragraphIndex: number) => void
  level: string
}) {
  const phrases = [...phraseSet].sort((a, b) => b.length - a.length)
  const segments: Array<{ text: string; phrase: boolean }> = []
  const pattern = phrases.length
    ? new RegExp(
        `(${phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
        "gi",
      )
    : null
  if (pattern) {
    for (const part of sentence.english.split(pattern)) {
      if (!part) {
        continue
      }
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

  return (
    <>
      {segments.flatMap((segment, segmentIndex) =>
        segment.phrase
          ? [
              <button
                key={`p-${segmentIndex}`}
                type="button"
                className={cn(
                  "group relative rounded-sm border-2 border-transparent bg-yellow-200/70 px-0.5 text-amber-950",
                  selectedWord.toLowerCase() === segment.text.toLowerCase() &&
                    "border-red-400 bg-yellow-200",
                )}
                onClick={() => onSelectWord(segment.text, sentence, paragraphIndex)}
              >
                {segment.text}
                <HoverCard word={segment.text} note={vocabNote(segment.text)} level={level} />
              </button>,
            ]
          : segment.text
              .split(/(\s+)/)
              .filter((word) => word.length > 0)
              .map((word, wordIndex) =>
                /^\s+$/.test(word) ? (
                  <span key={`s-${segmentIndex}-${wordIndex}`}>{word}</span>
                ) : (
                  <button
                    key={`w-${segmentIndex}-${wordIndex}`}
                    type="button"
                    className={cn(
                      "group relative rounded-sm border-2 border-transparent px-0.5 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                      selectedWord.toLowerCase() ===
                        word.replace(/[^A-Za-z']/g, "").toLowerCase() &&
                        "border-red-400 bg-yellow-100 underline decoration-orange-400 underline-offset-4",
                    )}
                    onClick={() =>
                      onSelectWord(word.replace(/[^A-Za-z']/g, ""), sentence, paragraphIndex)
                    }
                  >
                    {word}
                    <HoverCard
                      word={word.replace(/[^A-Za-z']/g, "")}
                      note={vocabNote(word)}
                      level={level}
                    />
                  </button>
                ),
              ),
      )}
    </>
  )
}
