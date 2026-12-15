"use client"

import {
  CheckIcon,
  CopyIcon,
  HeartIcon,
  PencilIcon,
  Square,
  Volume2Icon,
  XIcon,
} from "lucide-react"
import { useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { lookupReaderDictionary } from "@/lib/reader-dictionary"
import { normalizeReadingPhrase } from "@/lib/reading-page"
import { cn } from "@/lib/utils"

/** 浮窗能力注入：正文视图只传数据，动作（收藏/编辑/语音）由工作区接线。 */
export type WordCardSpeech = {
  /** 当前词在本语篇是否已收藏。 */
  isStarred: (phrase: string) => boolean
  /** 收藏 / 取消收藏。 */
  onToggleStar: (phrase: string, starred: boolean) => void
  /** 跳到右侧词注表单编辑当前词。 */
  onEdit: (phrase: string) => void
  /** 朗读当前词（例句或词本身）。 */
  speak: (phrase: string) => void
  /** 停止朗读。 */
  stopSpeaking: () => void
  /** 是否正在朗读。 */
  speaking: boolean
}

/**
 * 词组浮窗：单一实例，fixed 定位经 portal 挂到 body（z-50），不被右侧面板 /
 * 滚动容器裁剪。位置按锚点词自适应——上方空间不足时翻转到下方，左右夹取到
 * 视口内。四个功能：收藏（写词注 starred）、编辑（跳右侧词注表单）、复制、语音。
 */
export function ReadingWordCard({
  phrase,
  note,
  source,
  anchor,
  starred,
  onToggleStar,
  onEdit,
  onClose,
  speak,
  stopSpeaking,
  speaking,
}: {
  phrase: string
  note?: string
  source: string
  /** 锚点词按钮的视口 rect（点击时快照）。 */
  anchor: DOMRect
  starred: boolean
  onToggleStar: (starred: boolean) => void
  onEdit: () => void
  onClose: () => void
  speak: () => void
  stopSpeaking: () => void
  speaking: boolean
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  // 按锚点位置自适应：上方放不下就翻到下方；左右夹取到视口内。
  useLayoutEffect(() => {
    const card = cardRef.current
    if (!card) {
      return
    }
    const width = card.offsetWidth
    const height = card.offsetHeight
    const preferAbove = anchor.top > height + 24
    let top = preferAbove ? anchor.top - height - 8 : anchor.bottom + 8
    top = Math.max(8, Math.min(top, window.innerHeight - height - 8))
    const left = Math.max(
      8,
      Math.min(anchor.left + anchor.width / 2 - width / 2, window.innerWidth - width - 8),
    )
    setPos({ top, left })
  }, [anchor])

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

  const entry = lookupReaderDictionary(phrase)
  const senses = entry?.senses ?? (note ? [{ pos: "词", meaning: note }] : [])

  function copy() {
    if (copied) {
      return
    }
    void navigator.clipboard?.writeText(phrase).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1200)
  }

  return createPortal(
    <div
      ref={cardRef}
      data-reader-card=""
      className={cn(
        "reader-root reader-word-card fixed z-50 hidden flex-col gap-2 rounded-lg border border-[var(--reader-border)] bg-[var(--reader-surface)] p-3 text-left shadow-[0_16px_40px_-16px_rgba(0,0,0,0.55)]",
        pos && "flex",
      )}
      style={{
        top: pos?.top,
        left: pos?.left,
        width: "min(288px, calc(100vw - 16px))",
      }}
    >
      <div className="flex items-start gap-1.5">
        <span className="min-w-0 flex-1 truncate text-base font-semibold text-[var(--reader-text)]">
          {phrase}
        </span>
        <CardActionButton
          ariaLabel={starred ? "取消收藏" : "收藏"}
          pressed={starred}
          active={starred}
          onClick={() => onToggleStar(!starred)}
        >
          <HeartIcon
            className={cn(
              "size-4",
              starred && "fill-[var(--reader-red)] text-[var(--reader-red)]",
            )}
          />
        </CardActionButton>
        <CardActionButton ariaLabel="编辑笔记" onClick={onEdit}>
          <PencilIcon className="size-3.5 text-[var(--reader-muted)]" />
        </CardActionButton>
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-[var(--reader-muted)]">
        <span className="rounded-sm bg-[var(--reader-surface-2)] px-1 py-px font-sans">us</span>
        <span className="font-sans">{entry?.phonetic ?? ""}</span>
        <CardActionButton
          ariaLabel={speaking ? "停止朗读" : "朗读"}
          active={speaking}
          onClick={() => (speaking ? stopSpeaking() : speak())}
        >
          {speaking ? <Square className="size-3.5" /> : <Volume2Icon className="size-3.5" />}
        </CardActionButton>
      </div>

      {senses.length > 0 ? (
        <div className="flex flex-col gap-1 border-t border-[var(--reader-border)] pt-2">
          {senses.map((sense, index) => (
            <div key={index} className="flex gap-1.5 text-[11px] leading-4">
              <span className="shrink-0 rounded-sm bg-[var(--reader-surface-2)] px-1 font-sans text-[10px] text-[var(--reader-muted)]">
                {sense.pos}
              </span>
              <span className="text-[var(--reader-text)]">{sense.meaning}</span>
            </div>
          ))}
        </div>
      ) : null}

      {entry?.example ? (
        <div className="flex flex-col gap-0.5 border-t border-[var(--reader-border)] pt-2 text-[11px] leading-4">
          <span className="font-serif italic text-[var(--reader-text)]">{entry.example}</span>
          <span className="text-[var(--reader-muted)]">{entry.exampleTranslation}</span>
        </div>
      ) : null}

      <div className="flex items-center justify-between border-t border-[var(--reader-border)] pt-1.5 font-sans text-[10px] text-[var(--reader-muted)]">
        <span>例句 {entry?.example ? 1 : 0}</span>
        <span className="inline-flex items-center gap-1">
          <CardActionButton ariaLabel={copied ? "已复制" : "复制"} onClick={copy}>
            {copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
          </CardActionButton>
          <CardActionButton ariaLabel="关闭" onClick={onClose}>
            <XIcon className="size-3.5 text-[var(--reader-muted)]" />
          </CardActionButton>
        </span>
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
        "rounded p-0.5 transition-colors hover:bg-[var(--reader-surface-2)]",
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

/** 供浮窗与面板共享的收藏判断：按规范化词在本语篇词注里查 starred。 */
export function isReadingWordStarred(
  notes: readonly { normalizedPhrase: string; starred?: boolean }[],
  phrase: string,
) {
  const key = normalizeReadingPhrase(phrase)
  return notes.some((item) => item.normalizedPhrase === key && item.starred)
}
