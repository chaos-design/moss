"use client"

import { useCallback, useEffect, useState } from "react"
import { useAuth } from "@/components/auth-provider"
import {
  getReadingStorageKey,
  loadReadingProgress,
  markExpression,
  saveReadingProgress,
  setPosition,
  switchMode,
  switchView,
  toggleBookmark,
  toggleHideTranslation,
} from "@/lib/reading-state"
import type { ReadingProgress } from "@/lib/reading-types"

/**
 * 阅读进度本地优先 hook。登录用户按 user id 分 key，匿名共享默认 key；
 * 云同步由学习记忆 provider 独立负责，阅读状态本身只落本地（版本化 key）。
 */
export function useReadingState(articleKey: string) {
  const { user } = useAuth()
  const userId = user?.id
  const [progress, setProgress] = useState<ReadingProgress | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") {
      return
    }
    setProgress(loadReadingProgress(window.localStorage, articleKey, userId))
  }, [articleKey, userId])

  const commit = useCallback(
    (next: ReadingProgress) => {
      setProgress(next)
      if (typeof window !== "undefined") {
        try {
          saveReadingProgress(window.localStorage, next, userId)
        } catch {
          // 本地存储满等异常不影响阅读体验，下一次进入会重新读默认进度。
        }
      }
    },
    [userId],
  )

  const actions = {
    setMode: (mode: ReadingProgress["mode"]) => progress && commit(switchMode(progress, mode)),
    setView: (view: ReadingProgress["view"]) => progress && commit(switchView(progress, view)),
    goto: (paragraphIndex: number, sentenceIndex: number) =>
      progress && commit(setPosition(progress, paragraphIndex, sentenceIndex)),
    bookmark: (paragraphIndex: number) =>
      progress && commit(toggleBookmark(progress, paragraphIndex)),
    mark: (identity: string) => progress && commit(markExpression(progress, identity)),
    hideTranslation: (hide: boolean) =>
      progress && commit(toggleHideTranslation(progress, hide)),
    get storageKey() {
      return getReadingStorageKey(userId)
    },
  }

  return { progress, ...actions }
}
