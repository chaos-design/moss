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
              "inline-flex min-w-0 items-center gap-1 rounded-md border border-[var(--reader-border)] bg-[var(--reader-surface-2)] px-2",
              compact ? "h-6" : "h-8",
              isSpeaking && "border-[var(--reader-accent)] bg-[var(--reader-accent-soft)]",
            )}
          >
            <span
              className={cn(
                "shrink-0 font-sans font-semibold uppercase tracking-wide text-[var(--reader-muted)]",
                compact ? "text-[10px]" : "text-[11px]",
              )}
            >
              {label}
            </span>
            {phonetic ? (
              <span
                className={cn(
                  "min-w-0 truncate font-mono text-[var(--reader-text)]",
                  compact ? "text-[11px]" : "text-xs",
                )}
              >
                {phonetic}
              </span>
            ) : null}
            <button
              type="button"
              aria-label={isSpeaking ? `停止${label}发音` : `朗读${label}发音`}
              aria-pressed={isSpeaking}
              className={cn(
                "flex shrink-0 items-center justify-center rounded transition-colors hover:bg-[var(--reader-surface)]",
                compact ? "size-5" : "size-6",
              )}
              onClick={(event) => {
                event.stopPropagation()
                onSpeak(phrase, value)
              }}
            >
              {isSpeaking ? (
                <Square className="size-2.5 text-[var(--reader-accent)]" />
              ) : (
                <Volume2Icon className={compact ? "size-3" : "size-3.5"} aria-hidden="true" />
              )}
            </button>
          </div>
        )
      })}
    </div>
  )
}
