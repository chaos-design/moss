"use client"

import { useCallback, useEffect, useState } from "react"
import type { ReadingPanelTab } from "@/lib/reading-types"

/**
 * 阅读设备偏好（R4/R6/R7）：只存本机，不进入 Supabase、学习记忆或日志。
 */
export type ReadingPrefs = {
  fontSize: number
  panelTab: ReadingPanelTab
  pairedLayout: "balanced" | "compact"
}

const storageKey = "moss:reading-prefs:v1"

export const defaultReadingPrefs: ReadingPrefs = {
  fontSize: 19,
  panelTab: "words",
  pairedLayout: "balanced",
}

export function getReadingPrefsStorageKey() {
  return storageKey
}

export function parseReadingPrefs(raw: unknown): ReadingPrefs {
  if (!raw || typeof raw !== "object") {
    return defaultReadingPrefs
  }
  const value = raw as Partial<ReadingPrefs>
  return {
    fontSize:
      typeof value.fontSize === "number" && value.fontSize >= 16 && value.fontSize <= 26
        ? value.fontSize
        : defaultReadingPrefs.fontSize,
    panelTab:
      value.panelTab === "words" || value.panelTab === "sentences" || value.panelTab === "stats"
        ? value.panelTab
        : defaultReadingPrefs.panelTab,
    pairedLayout: value.pairedLayout === "compact" ? "compact" : "balanced",
  }
}

export function useReadingPrefs() {
  const [prefs, setPrefs] = useState<ReadingPrefs>(defaultReadingPrefs)

  useEffect(() => {
    if (typeof window === "undefined") {
      return
    }
    try {
      const raw = window.localStorage.getItem(storageKey)
      setPrefs(raw ? parseReadingPrefs(JSON.parse(raw) as unknown) : defaultReadingPrefs)
    } catch {
      setPrefs(defaultReadingPrefs)
    }
  }, [])

  const updatePrefs = useCallback((patch: Partial<ReadingPrefs>) => {
    setPrefs((current) => {
      const next = parseReadingPrefs({ ...current, ...patch })
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next))
        } catch {
          // 本机缓存不足时保留内存状态，不阻断阅读。
        }
      }
      return next
    })
  }, [])

  return {
    prefs,
    setFontSize: (fontSize: number) => updatePrefs({ fontSize }),
    setPanelTab: (panelTab: ReadingPanelTab) => updatePrefs({ panelTab }),
    setPairedLayout: (pairedLayout: ReadingPrefs["pairedLayout"]) =>
      updatePrefs({ pairedLayout }),
    storageKey,
  }
}
