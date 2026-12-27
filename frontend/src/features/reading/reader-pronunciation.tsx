"use client"

import { Square, Volume2Icon } from "lucide-react"
import {
  type DictionaryEntry,
  type EnglishAccent,
  getDictionaryPhonetic,
} from "@/lib/reader-dictionary"
import { cn } from "@/lib/utils"

const accents: Array<{ value: EnglishAccent; label: string }> = [
  { value: "us", label: "US" },
  { value: "uk", label: "UK" },
]

/**
 * 英美发音组：口音标签、音标与朗读按钮紧贴成一体，不再把喇叭推到行尾。
 * 词库未命中时仍可分别播放美音 / 英音。
 * 状态只跟随正在朗读的词本身（speaking.phrase === 本组件的 phrase），
 * 其他词条的发音不改变本组件状态。
 */
export type SpeakingState = {
  phrase: string
  accent: EnglishAccent
} | null

export function ReaderPronunciation({
  phrase,
  entry,
  onSpeak,
  speaking = null,
  compact = false,
}: {
  phrase: string
  entry?: DictionaryEntry
  onSpeak: (phrase: string, accent: EnglishAccent) => void
  /** 正在朗读的词+口音；只有 phrase 匹配时本组件才显示停止状态。 */
  speaking?: SpeakingState
  compact?: boolean
}) {
  const activeAccent = speaking?.phrase === phrase ? speaking.accent : null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {accents.map(({ value, label }) => {
        const phonetic = getDictionaryPhonetic(entry, value)
        const isSpeaking = activeAccent === value
        return (
          <div
            key={value}
            className={cn(
              "inline-flex min-w-0 items-center gap-1 rounded-md border border-[var(--reader-border)] bg-[var(--reader-surface-2)] px-1.5",
              compact ? "h-6" : "h-7",
              isSpeaking && "border-[var(--reader-accent)] bg-[var(--reader-accent-soft)]",
            )}
          >
            <span className="shrink-0 font-sans text-[10px] font-semibold uppercase tracking-wide text-[var(--reader-muted)]">
              {label}
            </span>
            {phonetic ? (
              <span className="min-w-0 truncate font-mono text-[11px] text-[var(--reader-text)]">
                {phonetic}
              </span>
            ) : null}
            <button
              type="button"
              aria-label={isSpeaking ? `停止${label}发音` : `朗读${label}发音`}
              aria-pressed={isSpeaking}
              className="flex size-5 shrink-0 items-center justify-center rounded transition-colors hover:bg-[var(--reader-surface)]"
              onClick={(event) => {
                event.stopPropagation()
                onSpeak(phrase, value)
              }}
            >
              {isSpeaking ? (
                <Square className="size-2.5 text-[var(--reader-accent)]" />
              ) : (
                <Volume2Icon className="size-3 text-[var(--reader-muted)]" />
              )}
            </button>
          </div>
        )
      })}
    </div>
  )
}
