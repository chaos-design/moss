"use client"

import { useCallback, useEffect, useState } from "react"
import type { ReadingPanelTab } from "@/lib/reading-types"

/**
 * 阅读设备偏好（R4/R6/R7）：只存本机，不进入 Supabase、学习记忆或日志。
 * 仿微信读书阅读器：主题、字号、行距、字体、页宽、注释与高亮方式都在这里。
 */
export type ReaderTheme = "light" | "sepia" | "dark"
export type ReaderAnnotation = "highlight" | "opacity" | "underline"
export type ReaderPageWidth = "narrow" | "medium" | "wide"

export type ReadingPrefs = {
  fontSize: number
  lineHeight: number
  fontFamily: string
  bold: boolean
  pageWidth: ReaderPageWidth
  theme: ReaderTheme
  annotation: ReaderAnnotation
  vocabBook: boolean
  learningBook: boolean
  phraseHighlight: boolean
  /** 显示译文（正文下方与右侧句子区是否展示中文）。默认开启。 */
  showTranslation: boolean
  /** 学习词本：标记/加入复习时归入的场景词本；"all" 表示按词条自身场景归类。 */
  learningBookCategory: string
  /** 词组高亮：只高亮所选场景分类的词组；"all" 表示高亮全部可划词词组。 */
  phraseHighlightCategory: string
  panelTab: ReadingPanelTab
  pairedLayout: "balanced" | "compact"
}

const storageKey = "moss:reading-prefs:v1"

export const defaultReadingPrefs: ReadingPrefs = {
  fontSize: 20,
  lineHeight: 2,
  fontFamily: "Georgia",
  bold: false,
  pageWidth: "medium",
  theme: "dark",
  annotation: "underline",
  vocabBook: true,
  learningBook: true,
  phraseHighlight: true,
  showTranslation: true,
  learningBookCategory: "all",
  phraseHighlightCategory: "all",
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
      typeof value.fontSize === "number" && value.fontSize >= 14 && value.fontSize <= 32
        ? value.fontSize
        : defaultReadingPrefs.fontSize,
    lineHeight:
      typeof value.lineHeight === "number" && value.lineHeight >= 1.4 && value.lineHeight <= 3
        ? value.lineHeight
        : defaultReadingPrefs.lineHeight,
    fontFamily:
      typeof value.fontFamily === "string" && value.fontFamily.trim().length > 0
        ? value.fontFamily
        : defaultReadingPrefs.fontFamily,
    bold: typeof value.bold === "boolean" ? value.bold : defaultReadingPrefs.bold,
    pageWidth:
      value.pageWidth === "narrow" || value.pageWidth === "wide" ? value.pageWidth : "medium",
    theme:
      value.theme === "light" || value.theme === "sepia" || value.theme === "dark"
        ? value.theme
        : defaultReadingPrefs.theme,
    annotation:
      value.annotation === "highlight" ||
      value.annotation === "opacity" ||
      value.annotation === "underline"
        ? value.annotation
        : defaultReadingPrefs.annotation,
    vocabBook: typeof value.vocabBook === "boolean" ? value.vocabBook : true,
    learningBook: typeof value.learningBook === "boolean" ? value.learningBook : true,
    phraseHighlight: typeof value.phraseHighlight === "boolean" ? value.phraseHighlight : true,
    showTranslation: typeof value.showTranslation === "boolean" ? value.showTranslation : true,
    learningBookCategory:
      typeof value.learningBookCategory === "string" && value.learningBookCategory.length > 0
        ? value.learningBookCategory
        : defaultReadingPrefs.learningBookCategory,
    phraseHighlightCategory:
      typeof value.phraseHighlightCategory === "string" &&
      value.phraseHighlightCategory.length > 0
        ? value.phraseHighlightCategory
        : defaultReadingPrefs.phraseHighlightCategory,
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
    updatePrefs,
    setFontSize: (fontSize: number) => updatePrefs({ fontSize }),
    setPanelTab: (panelTab: ReadingPanelTab) => updatePrefs({ panelTab }),
    setPairedLayout: (pairedLayout: ReadingPrefs["pairedLayout"]) =>
      updatePrefs({ pairedLayout }),
    storageKey,
  }
}
