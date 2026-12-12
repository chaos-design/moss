"use client"

import {
  BookOpenIcon,
  BookOpenTextIcon,
  ChevronLeftIcon,
  Columns2Icon,
  ExternalLinkIcon,
  LoaderCircleIcon,
  MessagesSquareIcon,
  ScrollTextIcon,
  SettingsIcon,
  SparklesIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ReadingAnalysisPanel } from "@/features/reading/reading-analysis-panel"
import { ReadingBookView } from "@/features/reading/reading-book-view"
import { ReadingImportPanel } from "@/features/reading/reading-import-panel"
import { useReadingArticles } from "@/features/reading/use-reading-articles"
import { useReadingPrefs } from "@/features/reading/use-reading-prefs"
import { useReadingState } from "@/features/reading/use-reading-state"
import { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import { getPageCount, getPageIndex, getParagraphIndexForPage } from "@/lib/reading-page"
import type { ReadingArticle, ReadingPanelTab, ReadingSentence } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

const panelTabs: Array<{ value: ReadingPanelTab; label: string; icon: typeof SparklesIcon }> = [
  { value: "words", label: "单词", icon: SparklesIcon },
  { value: "sentences", label: "句子", icon: MessagesSquareIcon },
  { value: "stats", label: "统计", icon: BookOpenIcon },
]

/** 单篇阅读工作区：三视图正文 + 顶部单行工具栏 + 右侧三页签解析。 */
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
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="语篇列表"
          onClick={() => router.push("/workspace/reading")}
        >
          <ChevronLeftIcon />
        </Button>
        <h1 className="min-w-0 flex-1 truncate font-serif text-base font-semibold">
          {article.title}
        </h1>
        <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
          {article.cefrLevel} · {article.category}
        </Badge>

        <fieldset className="flex shrink-0 items-center rounded-lg border bg-card p-0.5">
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

        <div className="flex shrink-0 items-center gap-1">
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
              <span className="min-w-16 text-center font-mono text-xs tabular-nums">
                {pageIndex + 1} / {getPageCount(currentView, totalParagraphs)}
              </span>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="下一页"
                disabled={pageIndex >= getPageCount(currentView, totalParagraphs) - 1}
                onClick={() => changePage(1)}
              >
                <ChevronLeftIcon className="rotate-180" />
              </Button>
            </>
          ) : null}
          <Popover>
            <PopoverTrigger
              render={
                <Button type="button" size="icon-sm" variant="ghost" aria-label="阅读设置" />
              }
            >
              <SettingsIcon />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-3" aria-label="阅读设置">
              <p className="text-xs font-medium">阅读设置</p>
              <div className="mt-2 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">字号</span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="缩小字号"
                      onClick={() => setFontSize(Math.max(16, prefs.fontSize - 1))}
                    >
                      <span className="text-sm">A-</span>
                    </Button>
                    <span className="w-8 text-center font-mono text-xs tabular-nums">
                      {prefs.fontSize}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="放大字号"
                      onClick={() => setFontSize(Math.min(26, prefs.fontSize + 1))}
                    >
                      <span className="text-sm">A+</span>
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">显示译文</span>
                  <Button
                    type="button"
                    size="sm"
                    variant={progress.hideTranslation ? "ghost" : "secondary"}
                    onClick={() => hideTranslation(!progress.hideTranslation)}
                  >
                    {progress.hideTranslation ? "关" : "开"}
                  </Button>
                </div>
                {progress.view === "paired" ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">双页密度</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setPairedLayout(
                          prefs.pairedLayout === "balanced" ? "compact" : "balanced",
                        )
                      }
                    >
                      {prefs.pairedLayout === "balanced" ? "宽松" : "紧凑"}
                    </Button>
                  </div>
                ) : null}
              </div>
            </PopoverContent>
          </Popover>
          <span
            className={cn(
              "hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] sm:inline-block",
              user ? "bg-primary/12 text-primary" : "bg-muted text-muted-foreground",
            )}
          >
            {user ? "已登录" : "本机"}
          </span>
        </div>
      </div>

      {article.summary ? (
        <p className="text-sm leading-6 text-muted-foreground">{article.summary}</p>
      ) : null}
      {article.sourceUrl ? (
        <a
          href={article.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ExternalLinkIcon aria-hidden="true" />
          查看原链接
        </a>
      ) : null}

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
          panelTabs={panelTabs}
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
