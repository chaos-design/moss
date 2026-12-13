"use client"

import { BookOpenTextIcon, LoaderCircleIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { ReaderToolbar } from "@/features/reading/reader-toolbar"
import { ReadingAnalysisPanel } from "@/features/reading/reading-analysis-panel"
import { ReadingBookView } from "@/features/reading/reading-book-view"
import { useReadingArticles } from "@/features/reading/use-reading-articles"
import { useReadingPrefs } from "@/features/reading/use-reading-prefs"
import { useReadingState } from "@/features/reading/use-reading-state"
import { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import { getPageCount, getPageIndex } from "@/lib/reading-page"
import type { ReadingArticle, ReadingPanelTab, ReadingSentence } from "@/lib/reading-types"

const panelTabs: Array<{ value: ReadingPanelTab; label: string }> = [
  { value: "words", label: "单词" },
  { value: "sentences", label: "句子" },
  { value: "stats", label: "统计" },
]

/** 单篇阅读工作区：全屏仿真阅读器，顶部工具栏 + 正文 + 右侧三页签解析。 */
export function ReadingWorkspace({ articleKey }: { articleKey: string }) {
  const router = useRouter()
  const { articles } = useReadingArticles()
  const article: ReadingArticle | undefined = articles.find((a) => a.articleKey === articleKey)
  const { progress, mark, hideTranslation, setView, goto, bookmark } =
    useReadingState(articleKey)
  const { prefs, updatePrefs, setPanelTab } = useReadingPrefs()
  const wordNotes = useReadingWordNotes(articleKey)
  const [selectedWord, setSelectedWord] = useState("")
  const [selectedSentence, setSelectedSentence] = useState<ReadingSentence | null>(null)
  const [selectedParagraphIndex, setSelectedParagraphIndex] = useState(0)

  const totalParagraphs = article?.paragraphs.length ?? 0
  const pageIndex = useMemo(
    () =>
      progress ? getPageIndex(progress.view, progress.paragraphIndex, totalParagraphs) : 0,
    [progress, totalParagraphs],
  )
  const pageCount = useMemo(
    () => (progress ? getPageCount(progress.view, totalParagraphs) : 1),
    [progress, totalParagraphs],
  )

  if (!progress) {
    return (
      <div className="flex min-h-svh items-center justify-center text-muted-foreground">
        <LoaderCircleIcon className="size-5 animate-spin" aria-hidden="true" />
      </div>
    )
  }

  if (!article) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-3">
        <BookOpenTextIcon className="size-8 text-muted-foreground" aria-hidden="true" />
        <p className="font-serif text-lg font-semibold">语篇暂不可用</p>
        <p className="text-sm text-muted-foreground">
          导入语篇只在当前设备可用；登录后随账号同步。
        </p>
        <Button type="button" size="sm" onClick={() => router.push("/workspace/reading")}>
          语篇列表
        </Button>
      </div>
    )
  }

  const currentProgress = progress
  const sentence = selectedSentence ?? article.paragraphs[0]?.sentences[0] ?? null
  const bookmarked = currentProgress.bookmarks.includes(currentProgress.paragraphIndex)

  function selectWord(word: string, fromSentence: ReadingSentence, paragraphIndex: number) {
    if (!word) return
    setSelectedWord(word)
    setSelectedSentence(fromSentence)
    setSelectedParagraphIndex(paragraphIndex)
    setPanelTab("words")
    // 本地阅读标记，不写学习事件；学习事件只在「加入复习」时产生。
    mark(`${article?.category ?? "通用"}:${word.toLocaleLowerCase()}`)
  }

  function changePage(delta: number) {
    const target = Math.max(0, Math.min(pageCount - 1, pageIndex + delta))
    const size = currentProgress.view === "paired" ? 2 : 1
    goto(target * size, 0)
  }

  function toggleBookmark() {
    bookmark(currentProgress.paragraphIndex)
  }

  return (
    <div
      className="reader-root flex h-full min-h-[560px] flex-col overflow-hidden"
      data-reader-theme={prefs.theme}
    >
      <ReaderToolbar
        title={article.title}
        bookmarked={bookmarked}
        onToggleBookmark={toggleBookmark}
        onBack={() => router.push("/workspace/reading")}
        view={progress.view}
        onViewChange={(view) => {
          setView(view)
          hideTranslation(false)
        }}
        prefs={prefs}
        onPrefsChange={updatePrefs}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main
          className="reader-scrollbar relative min-h-[52svh] min-w-0 flex-1 overflow-y-auto lg:min-h-0"
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") changePage(-1)
            if (event.key === "ArrowRight") changePage(1)
          }}
          tabIndex={-1}
        >
          {progress.view !== "scroll" ? (
            <div className="pointer-events-none fixed inset-y-0 left-0 z-10 hidden items-center pl-3 lg:flex">
              <PageButton
                direction="prev"
                disabled={pageIndex <= 0}
                onClick={() => changePage(-1)}
              />
            </div>
          ) : null}
          <ReadingBookView
            article={article}
            progress={progress}
            onSelectWord={selectWord}
            selectedWord={selectedWord}
            fontSize={prefs.fontSize}
            lineHeight={prefs.lineHeight}
            fontFamily={prefs.fontFamily}
            bold={prefs.bold}
            annotation={prefs.annotation}
            phraseHighlight={prefs.phraseHighlight}
            pairedLayout={prefs.pairedLayout}
          />
          {progress.view !== "scroll" ? (
            <div className="pointer-events-none fixed inset-y-0 right-[212px] z-10 hidden items-center pr-3 lg:flex">
              <PageButton
                direction="next"
                disabled={pageIndex >= pageCount - 1}
                onClick={() => changePage(1)}
              />
            </div>
          ) : null}
        </main>

        <ReadingAnalysisPanel
          article={article}
          progress={progress}
          selectedWord={selectedWord}
          sentence={sentence}
          selectedParagraphIndex={selectedParagraphIndex}
          activeTab={prefs.panelTab}
          onTabChange={(tab: ReadingPanelTab) => setPanelTab(tab)}
          onSelectWord={(word) => setSelectedWord(word)}
          wordNotes={wordNotes}
          panelTabs={panelTabs}
        />
      </div>
    </div>
  )
}

function PageButton({
  direction,
  disabled,
  onClick,
}: {
  direction: "prev" | "next"
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={direction === "prev" ? "上一页" : "下一页"}
      onClick={onClick}
      disabled={disabled}
      className="pointer-events-auto flex size-8 items-center justify-center rounded-full border bg-[var(--reader-surface)] text-[var(--reader-muted)] shadow-sm disabled:opacity-30"
      style={{ borderColor: "var(--reader-border)" }}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
        <path
          d={direction === "prev" ? "M9 2 4 7l5 5" : "M5 2l5 5-5 5"}
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
