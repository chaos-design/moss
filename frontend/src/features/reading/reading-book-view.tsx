"use client"

import {
  BookmarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
} from "lucide-react"
import { useMemo } from "react"
import { Button } from "@/components/ui/button"
import type { ReadingArticle, ReadingProgress, ReadingSentence } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

/**
 * 书本模式主体（issue #12）：正文居中，段落作为「页」；点词/点地道表达触发解析，
 * 词组按词级高亮。视图 scroll/single/paired 只改变版面，不改变进度与学习事件。
 */
export function ReadingBookView({
  article,
  progress,
  onGoto,
  onToggleBookmark,
  onToggleHide,
  onSelectWord,
  selectedWord,
  fontSize,
}: {
  article: ReadingArticle
  progress: ReadingProgress
  onGoto: (paragraphIndex: number, sentenceIndex: number) => void
  onToggleBookmark: (paragraphIndex: number) => void
  onToggleHide: (hide: boolean) => void
  onSelectWord: (word: string, sentence: ReadingSentence) => void
  selectedWord: string
  fontSize: number
}) {
  const paragraph = article.paragraphs[progress.paragraphIndex] ?? article.paragraphs[0]
  const nextParagraph = article.paragraphs[progress.paragraphIndex + 1]
  const paired = progress.view === "paired" && nextParagraph

  const phraseSet = useMemo(
    () => new Set(paragraph.sentences.flatMap((s) => s.vocabulary.map((v) => v.text))),
    [paragraph],
  )

  if (!paragraph) {
    return null
  }

  function changePage(delta: number) {
    const nextIndex = Math.min(
      Math.max(progress.paragraphIndex + delta, 0),
      article.paragraphs.length - 1,
    )
    const firstSentence = article.paragraphs[nextIndex]?.sentences[0]?.index ?? 0
    onGoto(nextIndex, firstSentence)
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => changePage(-1)}
          disabled={progress.paragraphIndex === 0}
        >
          <ChevronLeftIcon data-icon="inline-start" />
          上一页
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => changePage(1)}
          disabled={progress.paragraphIndex >= article.paragraphs.length - 1}
        >
          下一页
          <ChevronRightIcon data-icon="inline-end" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={progress.bookmarks.includes(paragraph.index)}
          onClick={() => onToggleBookmark(paragraph.index)}
        >
          <BookmarkIcon
            data-icon="inline-start"
            className={
              progress.bookmarks.includes(paragraph.index) ? "fill-primary text-primary" : ""
            }
          />
          {progress.bookmarks.includes(paragraph.index) ? "已书签" : "书签"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={progress.hideTranslation}
          onClick={() => onToggleHide(!progress.hideTranslation)}
        >
          {progress.hideTranslation ? (
            <EyeOffIcon data-icon="inline-start" />
          ) : (
            <EyeIcon data-icon="inline-start" />
          )}
          {progress.hideTranslation ? "显示译文" : "隐藏译文"}
        </Button>
        <span className="ml-auto text-xs text-muted-foreground">
          第 {progress.paragraphIndex + 1} / {article.paragraphs.length} 页
        </span>
      </div>

      <div className="flex min-w-0 justify-center">
        <div className="relative w-full max-w-4xl rounded-lg border bg-card shadow-sm">
          <div
            className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-px bg-border lg:block"
            aria-hidden="true"
          />
          <div className={cn("grid gap-0", paired && "lg:grid-cols-2")}>
            <BookPage
              paragraph={paragraph}
              hideTranslation={progress.hideTranslation}
              phraseSet={phraseSet}
              selectedWord={selectedWord}
              fontSize={fontSize}
              onSelectWord={onSelectWord}
            />
            {paired && nextParagraph ? (
              <BookPage
                paragraph={nextParagraph}
                hideTranslation={progress.hideTranslation}
                phraseSet={
                  new Set(
                    nextParagraph.sentences.flatMap((s) => s.vocabulary.map((v) => v.text)),
                  )
                }
                selectedWord={selectedWord}
                fontSize={fontSize}
                onSelectWord={onSelectWord}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

function BookPage({
  paragraph,
  hideTranslation,
  phraseSet,
  selectedWord,
  fontSize,
  onSelectWord,
}: {
  paragraph: ReadingArticle["paragraphs"][number]
  hideTranslation: boolean
  phraseSet: ReadonlySet<string>
  selectedWord: string
  fontSize: number
  onSelectWord: (word: string, sentence: ReadingSentence) => void
}) {
  return (
    <div className="min-w-0 px-5 py-8 sm:px-8 lg:px-10">
      <div className="mb-6 flex items-center justify-between font-mono text-[10px] uppercase text-muted-foreground">
        <span>¶ {paragraph.index + 1}</span>
        <span>Moss reader</span>
      </div>
      <p className="font-serif leading-loose" style={{ fontSize: `${fontSize}px` }}>
        {paragraph.sentences.map((sentence) => (
          <span key={sentence.index}>
            <SentenceWords
              sentence={sentence}
              phraseSet={phraseSet}
              selectedWord={selectedWord}
              onSelectWord={onSelectWord}
            />{" "}
          </span>
        ))}
      </p>
      {!hideTranslation ? (
        <p className="mt-6 border-t pt-4 text-sm leading-7 text-muted-foreground" lang="zh">
          {paragraph.chinese}
        </p>
      ) : null}
    </div>
  )
}

function SentenceWords({
  sentence,
  phraseSet,
  selectedWord,
  onSelectWord,
}: {
  sentence: ReadingSentence
  phraseSet: ReadonlySet<string>
  selectedWord: string
  onSelectWord: (word: string, sentence: ReadingSentence) => void
}) {
  // 先按标注词组切块，再把非词组块按单词切开；每块都可点选查询。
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
                onClick={() => onSelectWord(segment.text, sentence)}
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
                    onClick={() => onSelectWord(word.replace(/[^A-Za-z']/g, ""), sentence)}
                  >
                    {word}
                  </button>
                ),
              ),
      )}
    </>
  )
}
