"use client"

import { BookmarkIcon, EyeIcon, EyeOffIcon, ListIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ReadingSelectionPopover } from "@/features/reading/reading-selection-popover"
import type { ReadingArticle, ReadingProgress, ReadingSelection } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

/**
 * 全篇对照阅读（issue #12 第 4.2 节）：桌面左右分栏（英/中），窄屏上下排列；
 * 当前段聚焦、其余降低透明度；译文开关一键进入纯英文挑战，隐藏时高度不跳。
 * 段落点击进入逐句精读并带入该段；书签是被动行为，不记学习事件。
 */
export function ReadingBilingualView({
  article,
  progress,
  onToggleHide,
  onBookmark,
  onEnterSentence,
  onToggle,
}: {
  article: ReadingArticle
  progress: ReadingProgress
  onToggleHide: (hide: boolean) => void
  onBookmark: (paragraphIndex: number) => void
  onEnterSentence: (paragraphIndex: number) => void
  onToggle: () => void
}) {
  const hide = progress.hideTranslation

  function buildSelection(paragraphIndex: number, sentenceIndex: number, phrase: string) {
    const sentence = article.paragraphs[paragraphIndex]?.sentences[sentenceIndex]
    if (!sentence) {
      return null
    }
    return {
      phrase,
      normalizedPhrase: phrase,
      articleKey: article.articleKey,
      paragraphIndex,
      sentenceIndex: sentence.index,
      sourceSentence: sentence.english,
      sourceTranslation: sentence.chinese,
    } satisfies ReadingSelection
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-pressed={hide}
          onClick={() => onToggleHide(!hide)}
        >
          {hide ? (
            <EyeOffIcon data-icon="inline-start" />
          ) : (
            <EyeIcon data-icon="inline-start" />
          )}
          {hide ? "纯英文挑战中 · 显示译文" : "隐藏译文"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onToggle}>
          <ListIcon data-icon="inline-start" />
          切到逐句精读
        </Button>
        {progress.view === "paired" ? <Badge variant="outline">双页对照</Badge> : null}
      </div>

      <div
        className={cn(
          "grid gap-4",
          progress.view === "paired" ? "md:grid-cols-2 md:gap-0 md:divide-x" : "grid-cols-1",
        )}
      >
        <div className="flex min-w-0 flex-col gap-4">
          {article.paragraphs.map((paragraph) => (
            <ParagraphBlock
              key={paragraph.index}
              paragraph={paragraph}
              focused={paragraph.index === progress.paragraphIndex}
              hide={hide}
              bookmarked={progress.bookmarks.includes(paragraph.index)}
              onBookmark={() => onBookmark(paragraph.index)}
              onEnterSentence={() => onEnterSentence(paragraph.index)}
              selectionFor={(sentenceIndex, phrase) =>
                buildSelection(paragraph.index, sentenceIndex, phrase)
              }
            />
          ))}
        </div>
        {!hide && progress.view === "paired" ? (
          <div className="flex min-w-0 flex-col gap-4 md:pl-4">
            {article.paragraphs.map((paragraph) => (
              <div
                key={paragraph.index}
                className={cn(
                  "rounded-lg border px-4 py-3 font-serif text-sm leading-7",
                  paragraph.index === progress.paragraphIndex
                    ? "border-primary/40 bg-primary/5"
                    : "border-transparent text-muted-foreground/70",
                )}
                lang="zh"
              >
                {paragraph.chinese}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function ParagraphBlock({
  paragraph,
  focused,
  hide,
  bookmarked,
  onBookmark,
  onEnterSentence,
  selectionFor,
}: {
  paragraph: ReadingArticle["paragraphs"][number]
  focused: boolean
  hide: boolean
  bookmarked: boolean
  onBookmark: () => void
  onEnterSentence: () => void
  selectionFor: (sentenceIndex: number, phrase: string) => ReadingSelection | null
}) {
  return (
    <article
      className={cn(
        "rounded-lg border px-4 py-3 transition-opacity",
        focused
          ? "border-primary/40 bg-card opacity-100"
          : "border-transparent opacity-60 hover:opacity-100",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>第 {paragraph.index + 1} 段</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 hover:bg-muted",
              bookmarked && "bg-primary/10 text-primary",
            )}
            aria-pressed={bookmarked}
            onClick={onBookmark}
          >
            <BookmarkIcon className="size-3" aria-hidden="true" />
            {bookmarked ? "已书签" : "书签"}
          </button>
          <button
            type="button"
            className="rounded-sm px-1.5 py-0.5 hover:bg-muted"
            onClick={onEnterSentence}
          >
            精读这段
          </button>
        </div>
      </div>

      <p className="font-serif text-sm leading-7">
        {paragraph.sentences.map((sentence, sentenceIndex) => (
          <span key={sentence.index}>
            <SentenceText
              text={sentence.english}
              vocabulary={sentence.vocabulary}
              selectionFor={(phrase) => selectionFor(sentenceIndex, phrase)}
            />
            {sentenceIndex < paragraph.sentences.length - 1 ? " " : ""}
          </span>
        ))}
      </p>

      {!hide ? (
        <p className="mt-2 text-sm leading-6 text-muted-foreground" lang="zh">
          {paragraph.chinese}
        </p>
      ) : null}
    </article>
  )
}

function SentenceText({
  text,
  vocabulary,
  selectionFor,
}: {
  text: string
  vocabulary: { text: string; note: string }[]
  selectionFor: (phrase: string) => ReadingSelection | null
}) {
  // 把标注的地道表达包进划词浮层；非标注部分原样展示。
  const segments = splitByPhrases(
    text,
    vocabulary.map((v) => v.text),
  )
  return (
    <>
      {segments.map((segment, index) =>
        segment.phrase ? (
          <ReadingSelectionPopover
            key={`${index}-${segment.phrase}`}
            phrase={segment.phrase}
            selection={
              selectionFor(segment.phrase) ?? makeFallbackSelection(segment.phrase, text)
            }
            category={undefined}
          />
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  )
}

function makeFallbackSelection(phrase: string, sourceSentence: string): ReadingSelection {
  return {
    phrase,
    normalizedPhrase: phrase,
    articleKey: "unknown",
    paragraphIndex: 0,
    sentenceIndex: 0,
    sourceSentence,
    sourceTranslation: "",
  }
}

type Segment = { text: string; phrase?: string }

/** 按短语出现顺序切分文本，标注短语单独成段以挂浮层，非标注连续部分合并。 */
function splitByPhrases(text: string, phrases: string[]): Segment[] {
  const unique = phrases.filter(Boolean)
  if (unique.length === 0) {
    return [{ text }]
  }
  const pattern = new RegExp(
    `(${unique.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "g",
  )
  const parts = text.split(pattern)
  return parts.map(
    (part, index): Segment => (index % 2 === 1 ? { text: part, phrase: part } : { text: part }),
  )
}
