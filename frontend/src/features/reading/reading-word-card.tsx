"use client"

import { FileUpIcon, RefreshCwIcon, SparklesIcon, XIcon } from "lucide-react"
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import {
  ReaderPronunciation,
  type SpeakingState,
} from "@/features/reading/reader-pronunciation"
import {
  type DictionaryEntry,
  type EnglishAccent,
  lookupReaderDictionary,
} from "@/lib/reader-dictionary"
import { requestWordLookup } from "@/lib/reading-client"
import type { ReadingSentence } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

// 例句里出现被查词时高亮，突出「词 ↔ 例句」的对应关系。
// split 带捕获组时，匹配片段固定在奇数下标（0/2/4… 为普通文本）。
function renderExampleText(text: string, word: string) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const hasMatch = new RegExp(`\\b${escaped}\\b`, "i").test(text)
  if (!hasMatch) {
    return text
  }
  const parts = text.split(new RegExp(`(${escaped})`, "gi"))
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <mark
        key={index}
        className="bg-[var(--reader-accent-soft)] font-semibold text-[var(--reader-accent)]"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  )
}

// 同一词反复点击不重复请求 AI；失败只做短时缓存，允许后续重试。
const wordLookupCache = new Map<string, { entry: DictionaryEntry | null; at: number }>()

/** 浮窗能力注入：正文视图只传数据，动作（快速导入/语音/句法分析）由工作区接线。 */
export type WordCardSpeech = {
  /** 从词组浮窗快速导入表达库，来源句随导入带入。 */
  onImport: (phrase: string, sentence: ReadingSentence, paragraphIndex: number) => void
  /** 按口音朗读当前词（词本身，非例句）。 */
  speak: (phrase: string, accent: EnglishAccent) => void
  /** 停止朗读。 */
  stopSpeaking: () => void
  /** 正在朗读的词+口音；状态只跟随该词。 */
  speaking?: SpeakingState
  /** 打开指定段落的整段 AI 句法分析。 */
  onAnalyze: (paragraphIndex: number) => void
}

/**
 * 词组浮窗：单一实例，fixed 定位经 portal 挂到 body（z-50），不被右侧面板 /
 * 滚动容器裁剪。位置按锚点词自适应，左右夹取到视口内；宽度固定充足且所有
 * 标签/按钮 shrink-0、释义 flex-1 换行，避免内容被挤压成竖条。
 */
export function ReadingWordCard({
  phrase,
  note,
  source,
  anchor,
  paragraphIndex,
  onImport,
  onAnalyze,
  onClose,
  speak,
  stopSpeaking,
  speaking,
  context,
}: {
  phrase: string
  note?: string
  source: string
  /** 锚点词按钮的视口 rect（点击时快照）。 */
  anchor: DOMRect
  /** 锚点所在段落序号，供整段句法分析使用。 */
  paragraphIndex: number
  /** 快速导入表达库：来源句与段落随导入带入。 */
  onImport: () => void
  /** 整段 AI 句法分析。 */
  onAnalyze?: (paragraphIndex: number) => void
  onClose: () => void
  speak: (phrase: string, accent: EnglishAccent) => void
  stopSpeaking: () => void
  /** 正在朗读的词+口音；状态只跟随该词。 */
  speaking?: SpeakingState
  /** 来源句原文：静态词典未命中时供 AI 查询结合语境选义。 */
  context?: string
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  // 静态词典未命中时，AI 查询兜底返回音标/词性/释义；查询中不阻塞卡片展示。
  const [aiEntry, setAiEntry] = useState<DictionaryEntry | null>(null)
  const [aiQuerying, setAiQuerying] = useState(false)

  const entry = lookupReaderDictionary(phrase)
  const runLookup = () => {
    let active = true
    setAiEntry(null)
    if (entry) {
      return
    }
    const cached = wordLookupCache.get(phrase)
    if (cached?.entry) {
      setAiEntry(cached.entry)
      return
    }
    if (cached && Date.now() - cached.at < 30_000) {
      return
    }
    setAiQuerying(true)
    requestWordLookup({ word: phrase, context })
      .then((result) => {
        wordLookupCache.set(phrase, { entry: result, at: Date.now() })
        if (active) {
          setAiEntry(result)
        }
      })
      .catch(() => {
        // 查询失败静默回退：仍展示语篇自带释义（note），不报错打扰阅读。
        wordLookupCache.set(phrase, { entry: null, at: Date.now() })
      })
      .finally(() => {
        if (active) {
          setAiQuerying(false)
        }
      })
    return () => {
      active = false
    }
  }
  useEffect(runLookup, [phrase, entry, context])
  // 重搜：清掉本词缓存（含失败占位）立即重新查询，例句缺失时可补全。
  function reQuery() {
    wordLookupCache.delete(phrase)
    runLookup()
  }
  const resolvedEntry = entry ?? aiEntry

  // 定位避开锚点词：优先放右侧（left 对齐锚点右缘 + 间隙），空间不足翻左侧；
  // 再把整张卡片夹进视口内，保证卡片内容完整可见、不被视口边缘裁掉。
  // 卡片定位前必须保持可见（visibility 而非 display），否则量不到真实宽高。
  const place = useCallback(() => {
    const card = cardRef.current
    if (!card) {
      return
    }
    const width = card.offsetWidth
    const height = card.offsetHeight
    const margin = 8
    const gap = 10
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    // 右侧放不下就翻到左侧；两侧都放不下时夹取进视口。
    let left = anchor.right + gap
    if (left + width > viewportWidth - margin) {
      left = anchor.left - width - gap
    }
    left = Math.min(Math.max(margin, left), Math.max(margin, viewportWidth - width - margin))
    const top = Math.min(
      Math.max(margin, anchor.top),
      Math.max(margin, viewportHeight - height - margin),
    )
    setPos((current) =>
      current && current.top === top && current.left === left ? current : { top, left },
    )
  }, [anchor])

  useLayoutEffect(() => {
    place()
    const card = cardRef.current
    if (!card || typeof ResizeObserver === "undefined") {
      return
    }
    // AI 释义回填后卡片会变高，重新夹取一次，避免底部被裁切。
    const observer = new ResizeObserver(() => place())
    observer.observe(card)
    return () => observer.disconnect()
  }, [place])

  // 滚动 / 缩放会让卡片脱离锚点：统一收起，避免悬空。
  useLayoutEffect(() => {
    function handleDrift() {
      onClose()
    }
    window.addEventListener("scroll", handleDrift, true)
    window.addEventListener("resize", handleDrift)
    return () => {
      window.removeEventListener("scroll", handleDrift, true)
      window.removeEventListener("resize", handleDrift)
    }
  }, [onClose])

  const rawSenses = (entry ?? aiEntry)?.senses ?? (note ? [{ pos: "释义", meaning: note }] : [])
  // 相同词性合并为一行（用「；」拼接释义），不同词性各自独立成行。
  const groupedSenses = rawSenses.reduce<Array<{ pos: string; meaning: string }>>(
    (groups, sense) => {
      const target = groups.find((group) => group.pos === sense.pos)
      if (target) {
        target.meaning += `；${sense.meaning}`
      } else {
        groups.push({ ...sense })
      }
      return groups
    },
    [],
  )

  return createPortal(
    <div
      ref={cardRef}
      data-reader-card=""
      className="reader-root reader-word-card fixed z-50 flex flex-col gap-2.5 overflow-y-auto rounded-lg border border-[var(--reader-border)] bg-[var(--reader-surface)] p-4 text-left shadow-[0_16px_40px_-16px_rgba(0,0,0,0.55)]"
      style={{
        top: pos?.top,
        left: pos?.left,
        width: "min(400px, calc(100vw - 16px))",
        // 定位完成前保持占位可见（不可见但可测量），量到真实宽高后再显示。
        visibility: pos ? "visible" : "hidden",
        maxHeight: "calc(100vh - 16px)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 flex-1 break-words text-lg font-semibold leading-7 text-[var(--reader-text)]">
          {phrase}
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          <CardActionButton ariaLabel="关闭" onClick={onClose}>
            <XIcon className="size-4 text-[var(--reader-muted)]" />
          </CardActionButton>
        </div>
      </div>

      <ReaderPronunciation
        phrase={phrase}
        entry={resolvedEntry ?? undefined}
        speaking={speaking?.phrase === phrase ? speaking : null}
        onSpeak={(text, accent) =>
          speaking?.phrase === phrase && speaking.accent === accent
            ? stopSpeaking()
            : speak(text, accent)
        }
      />

      {aiQuerying ? (
        <p className="text-xs leading-5 text-[var(--reader-muted)]">正在查询释义…</p>
      ) : null}

      {groupedSenses.length > 0 ? (
        <div className="flex flex-col gap-1.5 border-t border-[var(--reader-border)] pt-2">
          {groupedSenses.map((sense, index) => (
            <div key={index} className="flex items-start gap-2">
              <span className="shrink-0 whitespace-nowrap rounded-sm bg-[var(--reader-surface-2)] px-1.5 py-0.5 font-sans text-[11px] leading-5 text-[var(--reader-muted)]">
                {sense.pos}
              </span>
              <span className="min-w-0 flex-1 break-words text-[13px] leading-6 text-[var(--reader-text)]">
                {sense.meaning}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {resolvedEntry?.example ? (
        <div className="flex flex-col gap-1 border-t border-[var(--reader-border)] pt-2">
          <p className="text-[11px] font-medium text-[var(--reader-muted)]">例句</p>
          <p className="font-serif text-[15px] leading-6 text-[var(--reader-text)]">
            {renderExampleText(resolvedEntry.example, phrase)}
          </p>
          <p className="text-[13px] leading-5 text-[var(--reader-muted)]">
            {resolvedEntry.exampleTranslation}
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1 border-t border-[var(--reader-border)] pt-2">
        <button
          type="button"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--reader-text)] transition-colors hover:bg-[var(--reader-surface-2)]"
          onClick={(event) => {
            event.stopPropagation()
            onImport()
          }}
        >
          <FileUpIcon className="size-4" aria-hidden="true" />
          导入表达库
        </button>
        {onAnalyze ? (
          <button
            type="button"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--reader-accent)] transition-colors hover:bg-[var(--reader-surface-2)]"
            onClick={(event) => {
              event.stopPropagation()
              onAnalyze?.(paragraphIndex)
            }}
          >
            <SparklesIcon className="size-4" aria-hidden="true" />
            整段句法分析
          </button>
        ) : null}
        {!entry && !aiQuerying ? (
          <button
            type="button"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--reader-muted)] transition-colors hover:bg-[var(--reader-surface-2)]"
            onClick={(event) => {
              event.stopPropagation()
              reQuery()
            }}
          >
            <RefreshCwIcon className="size-3.5" aria-hidden="true" />
            重新查询
          </button>
        ) : null}
      </div>

      <span className="sr-only">来源：{source}</span>
    </div>,
    document.body,
  )
}

function CardActionButton({
  ariaLabel,
  active,
  pressed,
  onClick,
  children,
}: {
  ariaLabel: string
  active?: boolean
  pressed?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={pressed}
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded p-0.5 transition-colors hover:bg-[var(--reader-surface-2)]",
        active && "bg-[var(--reader-accent-soft)]",
      )}
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
    >
      {children}
    </button>
  )
}
