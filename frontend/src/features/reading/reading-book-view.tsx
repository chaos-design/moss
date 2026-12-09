"use client"

import { useMemo } from "react"
import type { ReadingArticle, ReadingProgress, ReadingSentence } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

/**
 * 连续书本正文（issue #12）：所有段落按阅读顺序纵向铺平为单一阅读列，
 * 模拟电子书 / 网络小说的连续阅读效果，不保留上一页 / 下一页与单页 / 双页视图。
 * 段内标注词组按词级高亮，点词后由侧栏解析区呈现注释；被动浏览不记学习事件。
 */
export function ReadingBookView({
  article,
  progress,
  onSelectWord,
  selectedWord,
  fontSize,
}: {
  article: ReadingArticle
  progress: ReadingProgress
  onSelectWord: (word: string, sentence: ReadingSentence) => void
  selectedWord: string
  fontSize: number
}) {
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

function BookPage({
  paragraph,
  hideTranslation,
  selectedWord,
  fontSize,
  onSelectWord,
}: {
  paragraph: ReadingArticle["paragraphs"][number]
  hideTranslation: boolean
  selectedWord: string
  fontSize: number
  onSelectWord: (word: string, sentence: ReadingSentence) => void
}) {
  const phraseSet = useMemo(
    () => new Set(paragraph.sentences.flatMap((s) => s.vocabulary.map((v) => v.text))),
    [paragraph],
  )

  return (
    <section
      className="border-b pb-6 last:border-b-0"
      aria-label={`第 ${paragraph.index + 1} 段`}
    >
      <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>¶ {paragraph.index + 1}</span>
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
        <p className="mt-3 text-sm leading-7 text-muted-foreground" lang="zh">
          {paragraph.chinese}
        </p>
      ) : null}
    </section>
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
