"use client"

import { ArrowLeftIcon, ArrowRightIcon, ListIcon, MessagesSquareIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useMemo } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { ReadingSelectionPopover } from "@/features/reading/reading-selection-popover"
import { buildSentenceNotes } from "@/lib/reading-selection"
import type { ReadingArticle, ReadingProgress, ReadingSelection } from "@/lib/reading-types"

/**
 * 逐句精读（issue #12 第 4.3 节）：当前句焦点、其余置灰，词汇 / 结构与用法解析区
 * 完整可见；支持 ←/→ 推进。句内地道表达挂划词浮层；「加入复习」在浮层里触发。
 * 推进与导航是被动行为，不记学习事件。
 */
export function ReadingSentenceView({
  article,
  progress,
  onGoto,
  onToggle,
}: {
  article: ReadingArticle
  progress: ReadingProgress
  onGoto: (paragraphIndex: number, sentenceIndex: number) => void
  onToggle: () => void
}) {
  const router = useRouter()
  const allSentences = useMemo(
    () =>
      article.paragraphs.flatMap((p) =>
        p.sentences.map((s) => ({ ...s, paragraphIndex: p.index })),
      ),
    [article],
  )

  // 用当前段/句定位到平铺索引
  const currentGlobal = useMemo(() => {
    const idx = allSentences.findIndex(
      (s) => s.paragraphIndex === progress.paragraphIndex && s.index === progress.sentenceIndex,
    )
    return idx === -1 ? 0 : idx
  }, [allSentences, progress.paragraphIndex, progress.sentenceIndex])

  const current = allSentences[currentGlobal]

  function prev() {
    if (currentGlobal > 0) {
      onGoto(
        allSentences[currentGlobal - 1].paragraphIndex,
        allSentences[currentGlobal - 1].index,
      )
    }
  }

  function next() {
    if (currentGlobal < allSentences.length - 1) {
      onGoto(
        allSentences[currentGlobal + 1].paragraphIndex,
        allSentences[currentGlobal + 1].index,
      )
    } else {
      toast.success("已读完本语篇全部句子。")
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
        return
      }
      if (event.key === "ArrowRight") {
        next()
      } else if (event.key === "ArrowLeft") {
        prev()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  if (!current) {
    return null
  }

  const notes = buildSentenceNotes(current)
  const selection: ReadingSelection = {
    phrase: "",
    normalizedPhrase: "",
    articleKey: article.articleKey,
    paragraphIndex: current.paragraphIndex,
    sentenceIndex: current.index,
    sourceSentence: current.english,
    sourceTranslation: current.chinese,
  }

  const sentenceInParagraph = article.paragraphs[current.paragraphIndex]?.sentences.length ?? 0

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onToggle}>
          <ListIcon data-icon="inline-start" />
          返回全篇对照
        </Button>
        <div className="text-xs text-muted-foreground">
          ¶{current.paragraphIndex + 1} · 句 {current.index + 1} / {sentenceInParagraph}
        </div>
      </div>

      <div className="rounded-lg border bg-card p-4">
        <p className="font-serif text-lg leading-8">
          {current.vocabulary.length > 0 ? (
            <SentenceWithPhrases
              text={current.english}
              phrases={current.vocabulary.map((v) => v.text)}
              makeSelection={(phrase) => ({ ...selection, phrase, normalizedPhrase: phrase })}
              category={article.category}
            />
          ) : (
            current.english
          )}
        </p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground" lang="zh">
          {current.chinese}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <NotesColumn title="词汇 / 短语" items={notes.vocabulary} />
        <NotesColumn
          title="结构与用法"
          items={[
            ...(notes.structure ? [{ text: "语法", note: notes.structure }] : []),
            ...(notes.usage ? [{ text: "用法", note: notes.usage }] : []),
          ]}
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={prev}
          disabled={currentGlobal === 0}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          上一句
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={next}>
          下一句
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => router.push("/workspace/conversation")}
        >
          <MessagesSquareIcon data-icon="inline-start" />
          去会话
        </Button>
      </div>
    </div>
  )
}

function SentenceWithPhrases({
  text,
  phrases,
  makeSelection,
  category,
}: {
  text: string
  phrases: string[]
  makeSelection: (phrase: string) => ReadingSelection
  category?: string
}) {
  const segments = splitPhrases(text, phrases)
  return (
    <>
      {segments.map((segment, index) =>
        segment.phrase ? (
          <ReadingSelectionPopover
            key={`${index}-${segment.phrase}`}
            phrase={segment.phrase}
            selection={makeSelection(segment.phrase)}
            category={category}
          />
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  )
}

function NotesColumn({
  title,
  items,
}: {
  title: string
  items: { text: string; note: string }[]
}) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <p className="text-xs font-medium text-foreground">{title}</p>
      {items.length === 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">暂无解析</p>
      ) : (
        <ul className="mt-1 flex flex-col gap-1">
          {items.map((entry, index) => (
            <li key={index} className="text-xs leading-5">
              <span className="font-medium">{entry.text}</span>{" "}
              <span className="text-muted-foreground">{entry.note}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type Segment = { text: string; phrase?: string }

function splitPhrases(text: string, phrases: string[]): Segment[] {
  const unique = phrases.filter(Boolean)
  if (unique.length === 0) {
    return [{ text }]
  }
  const pattern = new RegExp(
    `(${unique.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "g",
  )
  return text
    .split(pattern)
    .map(
      (part, index): Segment =>
        index % 2 === 1 ? { text: part, phrase: part } : { text: part },
    )
}
