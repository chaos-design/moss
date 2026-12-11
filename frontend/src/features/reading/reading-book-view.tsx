"use client"

import { useMemo } from "react"
import { getPageIndex, getPageParagraphIndexes } from "@/lib/reading-page"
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
      <div className="flex min-w-0 flex-col gap-2">
        {article.paragraphs.map((paragraph) => (
          <BookPage
            key={paragraph.index}
            paragraph={paragraph}
            hideTranslation={progress.hideTranslation}
            selectedWord={selectedWord}
            fontSize={fontSize}
            onSelectWord={onSelectWord}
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
  const isPaired = progress.view === "paired"

  return (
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
          pageLabel={isPaired ? (index === 0 ? "左页" : "右页") : undefined}
        />
      ))}
      {isPaired && paragraphs.length === 1 ? (
        <div className="hidden min-h-32 items-center justify-center rounded-lg border border-dashed p-6 text-sm text-muted-foreground lg:flex">
          本页仅一段
        </div>
      ) : null}
    </fieldset>
  )
}

function BookPage({
  paragraph,
  hideTranslation,
  selectedWord,
  fontSize,
  onSelectWord,
  pageLabel,
}: {
  paragraph: ReadingArticle["paragraphs"][number]
  hideTranslation: boolean
  selectedWord: string
  fontSize: number
  onSelectWord: (word: string, sentence: ReadingSentence, paragraphIndex: number) => void
  pageLabel?: string
}) {
  const phraseSet = useMemo(
    () => new Set(paragraph.sentences.flatMap((s) => s.vocabulary.map((v) => v.text))),
    [paragraph],
  )

  return (
    <section
      className="flex min-w-0 flex-col gap-3 border-b pb-6 last:border-b-0"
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
            />{" "}
          </span>
        ))}
      </p>
      {!hideTranslation ? (
        <p className="mt-1 text-sm leading-7 text-muted-foreground" lang="zh">
          {paragraph.chinese}
        </p>
      ) : null}
    </section>
  )
}

function SentenceWords({
  sentence,
  paragraphIndex,
  phraseSet,
  selectedWord,
  onSelectWord,
}: {
  sentence: ReadingSentence
  paragraphIndex: number
  phraseSet: ReadonlySet<string>
  selectedWord: string
  onSelectWord: (word: string, sentence: ReadingSentence, paragraphIndex: number) => void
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

  return (
    <>
      {segments.flatMap((segment, segmentIndex) =>
        segment.phrase
          ? [
              <button
                key={`p-${segmentIndex}`}
                type="button"
                className={cn(
                  "rounded-sm bg-primary/15 px-0.5 text-primary underline decoration-primary/40 underline-offset-2",
                  selectedWord.toLowerCase() === segment.text.toLowerCase() && "bg-primary/30",
                )}
                onClick={() => onSelectWord(segment.text, sentence, paragraphIndex)}
              >
                {segment.text}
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
                      "rounded-sm px-0.5 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                      selectedWord.toLowerCase() ===
                        word.replace(/[^A-Za-z']/g, "").toLowerCase() &&
                        "bg-muted text-foreground",
                    )}
                    onClick={() =>
                      onSelectWord(word.replace(/[^A-Za-z']/g, ""), sentence, paragraphIndex)
                    }
                  >
                    {word}
                  </button>
                ),
              ),
      )}
    </>
  )
}
