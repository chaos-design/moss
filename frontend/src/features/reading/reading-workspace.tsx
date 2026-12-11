"use client"

import {
  BookOpenIcon,
  BookOpenTextIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Columns2Icon,
  ExternalLinkIcon,
  LoaderCircleIcon,
  ScrollTextIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ReadingAnalysisPanel } from "@/features/reading/reading-analysis-panel"
import { ReadingBookView } from "@/features/reading/reading-book-view"
import { ReadingImportPanel } from "@/features/reading/reading-import-panel"
import { useReadingArticles } from "@/features/reading/use-reading-articles"
import { useReadingPrefs } from "@/features/reading/use-reading-prefs"
import { useReadingState } from "@/features/reading/use-reading-state"
import { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import { getPageCount, getPageIndex, getParagraphIndexForPage } from "@/lib/reading-page"
import type { ReadingArticle, ReadingPanelTab, ReadingSentence } from "@/lib/reading-types"

/** 单篇阅读工作区：三视图正文 + 三页签解析；同一路由内完成全部阅读交互。 */
export function ReadingWorkspace({ articleKey }: { articleKey: string }) {
  const router = useRouter()
  const { user } = useAuth()
  const { articles, addArticles } = useReadingArticles()
  const article: ReadingArticle | undefined = articles.find((a) => a.articleKey === articleKey)
  const { progress, mark, hideTranslation, setView, goto } = useReadingState(articleKey)
  const { prefs, setFontSize, setPanelTab, setPairedLayout } = useReadingPrefs()
  const wordNotes = useReadingWordNotes(articleKey)
  const [selectedWord, setSelectedWord] = useState("")
  const [selectedSentence, setSelectedSentence] = useState<ReadingSentence | null>(null)
  const [selectedParagraphIndex, setSelectedParagraphIndex] = useState(0)
  const [importOpen, setImportOpen] = useState(false)

  const totalParagraphs = article?.paragraphs.length ?? 0
  const pageCount = useMemo(
    () => (progress ? getPageCount(progress.view, totalParagraphs) : 1),
    [progress, totalParagraphs],
  )
  const pageIndex = useMemo(
    () =>
      progress ? getPageIndex(progress.view, progress.paragraphIndex, totalParagraphs) : 0,
    [progress, totalParagraphs],
  )

  if (!progress) {
    return (
      <div className="flex min-h-64 items-center justify-center text-muted-foreground">
        <LoaderCircleIcon className="size-5 animate-spin" aria-hidden="true" />
      </div>
    )
  }

  if (!article) {
    return (
      <div className="flex flex-col gap-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => router.push("/workspace/reading")}
        >
          <ChevronLeftIcon data-icon="inline-start" />
          语篇列表
        </Button>
        <div className="flex flex-col items-center gap-2 border-y px-5 py-14 text-center">
          <BookOpenTextIcon className="size-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-serif text-lg font-semibold">语篇暂不可用</p>
          <p className="text-sm text-muted-foreground">
            导入语篇只在当前设备可用；登录后会随账号同步。
          </p>
        </div>
      </div>
    )
  }

  const sentence = selectedSentence ?? article.paragraphs[0]?.sentences[0] ?? null
  const currentView = progress.view
  const isPaged = currentView !== "scroll"

  function selectWord(word: string, fromSentence: ReadingSentence, paragraphIndex: number) {
    if (!word) {
      return
    }
    setSelectedWord(word)
    setSelectedSentence(fromSentence)
    setSelectedParagraphIndex(paragraphIndex)
    setPanelTab("words")
    // 标记仅记录本地阅读状态，不写学习事件；学习事件只在「加入复习」时产生。
    mark(`${article?.category ?? "通用"}:${word.toLocaleLowerCase()}`)
  }

  function changePage(delta: number) {
    const target = getParagraphIndexForPage(currentView, pageIndex + delta, totalParagraphs)
    goto(target, 0)
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => router.push("/workspace/reading")}
        >
          <ChevronLeftIcon data-icon="inline-start" />
          语篇列表
        </Button>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">{article.cefrLevel}</Badge>
          <Badge variant="outline">{article.category}</Badge>
          {article.source === "external" ? (
            <Badge variant="outline">{article.sourceLabel ?? "外部来源"}</Badge>
          ) : null}
          <Badge variant="outline">{user ? "已登录" : "本机"}</Badge>
        </div>
      </div>

      <div>
        <h1 className="font-serif text-2xl font-semibold">{article.title}</h1>
        {article.summary ? (
          <p className="mt-1 text-sm text-muted-foreground">{article.summary}</p>
        ) : null}
        {article.sourceUrl ? (
          <a
            href={article.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ExternalLinkIcon aria-hidden="true" />
            查看原链接
          </a>
        ) : null}
      </div>

      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-2 py-1.5">
        <fieldset className="flex min-w-0 flex-wrap items-center gap-1">
          <legend className="sr-only">阅读视图</legend>
          <Button
            type="button"
            size="sm"
            variant={progress.view === "scroll" ? "secondary" : "ghost"}
            aria-pressed={progress.view === "scroll"}
            onClick={() => setView("scroll")}
          >
            <ScrollTextIcon data-icon="inline-start" />
            连续
          </Button>
          <Button
            type="button"
            size="sm"
            variant={progress.view === "single" ? "secondary" : "ghost"}
            aria-pressed={progress.view === "single"}
            onClick={() => setView("single")}
          >
            <BookOpenIcon data-icon="inline-start" />
            单页
          </Button>
          <Button
            type="button"
            size="sm"
            variant={progress.view === "paired" ? "secondary" : "ghost"}
            aria-pressed={progress.view === "paired"}
            onClick={() => setView("paired")}
          >
            <Columns2Icon data-icon="inline-start" />
            双页
          </Button>
        </fieldset>
        <div className="flex items-center gap-2">
          {isPaged ? (
            <>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="上一页"
                disabled={pageIndex <= 0}
                onClick={() => changePage(-1)}
              >
                <ChevronLeftIcon />
              </Button>
              <span className="min-w-20 text-center font-mono text-xs tabular-nums">
                {pageIndex + 1} / {pageCount}
              </span>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="下一页"
                disabled={pageIndex >= pageCount - 1}
                onClick={() => changePage(1)}
              >
                <ChevronRightIcon />
              </Button>
              {progress.view === "paired" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setPairedLayout(prefs.pairedLayout === "balanced" ? "compact" : "balanced")
                  }
                >
                  {prefs.pairedLayout === "balanced" ? "紧凑双页" : "宽松双页"}
                </Button>
              ) : null}
            </>
          ) : (
            <span className="font-mono text-xs text-muted-foreground">连续阅读</span>
          )}
        </div>
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ReadingBookView
          article={article}
          progress={progress}
          onSelectWord={selectWord}
          selectedWord={selectedWord}
          fontSize={prefs.fontSize}
          pairedLayout={prefs.pairedLayout}
        />
        <ReadingAnalysisPanel
          article={article}
          progress={progress}
          selectedWord={selectedWord}
          sentence={sentence}
          selectedParagraphIndex={selectedParagraphIndex}
          activeTab={prefs.panelTab}
          onTabChange={(tab: ReadingPanelTab) => setPanelTab(tab)}
          wordNotes={wordNotes}
          fontSize={prefs.fontSize}
          onFontSizeChange={(updater: (size: number) => number) =>
            setFontSize(updater(prefs.fontSize))
          }
          onToggleHide={hideTranslation}
        />
      </div>

      <ReadingImportPanel
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={addArticles}
      />
    </div>
  )
}
