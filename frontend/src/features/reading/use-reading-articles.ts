"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { getLocalOnlySuffix } from "@/lib/auth-status"
import { builtInReadingArticles } from "@/lib/reading-articles"
import {
  deleteCloudReadingArticle,
  loadCloudReadingArticles,
  saveCloudReadingArticles,
} from "@/lib/reading-client"
import type { ReadingArticle } from "@/lib/reading-types"

const localArticlesKey = "moss:reading-articles:v1"

function loadLocalArticles(): ReadingArticle[] {
  if (typeof window === "undefined") {
    return []
  }
  try {
    const raw = window.localStorage.getItem(localArticlesKey)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as ReadingArticle[]) : []
  } catch {
    return []
  }
}

function saveLocalArticles(articles: readonly ReadingArticle[]) {
  window.localStorage.setItem(localArticlesKey, JSON.stringify(articles))
}

/**
 * 阅读语篇数据源：内置语篇随构建发布；用户导入语篇以云端表为准，本机
 * `moss:reading-articles:v1` 是离线缓存。先入云端再更新本机，失败保留草稿。
 */
export function useReadingArticles() {
  const { status } = useAuth()
  const [imported, setImported] = useState<ReadingArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [cloudAvailable, setCloudAvailable] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    Promise.allSettled([
      status === "authenticated"
        ? loadCloudReadingArticles(controller.signal)
        : Promise.resolve(null),
    ])
      .then(([cloudResult]) => {
        if (!active) {
          return
        }
        const cloud = cloudResult.status === "fulfilled" ? cloudResult.value : null
        const local = loadLocalArticles()
        const merged = new Map(local.map((article) => [article.articleKey, article]))
        for (const article of cloud?.articles ?? []) {
          merged.set(article.articleKey, article)
        }
        const items = [...merged.values()]
        setImported(items)
        setCloudAvailable(cloud?.cloudAvailable === true)
        if (cloud?.cloudAvailable) {
          try {
            saveLocalArticles(items)
          } catch {
            toast.error("云端语篇已载入，但本机缓存空间不足。")
          }
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [reloadToken, status])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  const addArticles = useCallback(
    async (articles: readonly ReadingArticle[]) => {
      const localOnlySuffix = getLocalOnlySuffix(status)
      let stored = false
      if (status === "authenticated") {
        stored = await saveCloudReadingArticles(articles)
        if (!stored) {
          toast.error(`语篇未写入数据库，本机未做更改。${localOnlySuffix ?? ""}`)
          return false
        }
        setCloudAvailable(true)
      }
      const next = [...imported]
      for (const article of articles) {
        const index = next.findIndex((item) => item.articleKey === article.articleKey)
        if (index >= 0) {
          next[index] = article
        } else {
          next.push(article)
        }
      }
      setImported(next)
      try {
        saveLocalArticles(next)
      } catch {
        toast.error("语篇已入库，但本机缓存空间不足，离线时可能看不到。")
      }
      toast.success(
        stored
          ? `已导入 ${articles.length} 篇语篇并同步`
          : `已导入 ${articles.length} 篇语篇（仅本机）`,
      )
      return true
    },
    [imported, status],
  )

  const removeArticle = useCallback(
    async (articleKey: string) => {
      const next = imported.filter((article) => article.articleKey !== articleKey)
      setImported(next)
      try {
        saveLocalArticles(next)
      } catch {
        toast.error("本机缓存空间不足，删除尚未保存。")
      }
      if (status === "authenticated") {
        try {
          const deleted = await deleteCloudReadingArticle(articleKey)
          setCloudAvailable(deleted)
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "云端删除失败，本机已移除。")
        }
      }
    },
    [imported, status],
  )

  const removeArticles = useCallback(
    async (articleKeys: readonly string[]) => {
      const keys = new Set(articleKeys)
      if (keys.size === 0) {
        return
      }
      const next = imported.filter((article) => !keys.has(article.articleKey))
      setImported(next)
      try {
        saveLocalArticles(next)
      } catch {
        toast.error("本机缓存空间不足，删除尚未保存。")
      }
      if (status === "authenticated") {
        const results = await Promise.allSettled(
          [...keys].map((articleKey) => deleteCloudReadingArticle(articleKey)),
        )
        const failed = results.filter(
          (result) => result.status === "rejected" || result.value === false,
        ).length
        if (failed > 0) {
          toast.error(`${failed} 篇云端删除失败，本机已移除。`)
        }
        setCloudAvailable(failed === 0)
      }
    },
    [imported, status],
  )

  const allArticles = useMemo(() => [...builtInReadingArticles, ...imported], [imported])

  return {
    articles: allArticles,
    imported,
    loading,
    cloudAvailable,
    reload,
    addArticles,
    removeArticle,
    removeArticles,
  }
}
