"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useAuth } from "@/components/auth-provider"
import { loadCloudReadingProgress, saveCloudReadingProgress } from "@/lib/reading-client"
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
 * 阅读进度本地优先 hook。先写本机再异步同步云端；云同步失败不回滚。
 * 登录用户按 user id 分 key，匿名共享默认 key。
 */
export function useReadingState(articleKey: string) {
  const { user } = useAuth()
  const userId = user?.id
  const [progress, setProgress] = useState<ReadingProgress | null>(null)
  const hydratedRef = useRef(false)

  useEffect(() => {
    if (typeof window === "undefined") {
      return
    }
    hydratedRef.current = false
    setProgress(loadReadingProgress(window.localStorage, articleKey, userId))
    if (userId) {
      const controller = new AbortController()
      void loadCloudReadingProgress(controller.signal)
        .then((cloud) => {
          const remote = cloud.progress[articleKey]
          if (remote) {
            const local = loadReadingProgress(window.localStorage, articleKey, userId)
            const merged: ReadingProgress =
              typeof remote.updatedAt === "string" && local.updatedAt > remote.updatedAt
                ? local
                : { ...remote, articleKey }
            setProgress(merged)
            saveReadingProgress(window.localStorage, merged, userId)
          }
        })
        .catch(() => {
          // 云端失败保持本机真相。
        })
        .finally(() => {
          hydratedRef.current = true
        })
      return () => controller.abort()
    }
    hydratedRef.current = true
  }, [articleKey, userId])

  const commit = useCallback(
    (next: ReadingProgress) => {
      setProgress(next)
      if (typeof window !== "undefined") {
        try {
          saveReadingProgress(window.localStorage, next, userId)
        } catch {
          // 本地存储满等异常不影响阅读体验。
        }
      }
      if (userId) {
        window.setTimeout(() => {
          void saveCloudReadingProgress(next).catch(() => undefined)
        }, 800)
      }
    },
    [userId],
  )

  // 稳定动作引用：点词组时才写进度，避免正文 memo 子树因回调变化整体重渲染。
  const actions = useMemo(
    () => ({
      setMode: (mode: ReadingProgress["mode"]) =>
        progress && commit(switchMode(progress, mode)),
      setView: (view: ReadingProgress["view"]) =>
        progress && commit(switchView(progress, view)),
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
    }),
    [progress, commit, userId],
  )

  return { progress, ...actions }
}
