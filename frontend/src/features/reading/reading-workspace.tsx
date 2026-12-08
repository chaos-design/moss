"use client"

import {
  BookOpenTextIcon,
  ChevronLeftIcon,
  LoaderCircleIcon,
  MinusIcon,
  PlusIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ReadingAnalysisPanel } from "@/features/reading/reading-analysis-panel"
import { ReadingBookView } from "@/features/reading/reading-book-view"
import { ReadingImportPanel } from "@/features/reading/reading-import-panel"
import { useReadingArticles } from "@/features/reading/use-reading-articles"
import { useReadingState } from "@/features/reading/use-reading-state"
import type { ReadingArticle, ReadingSentence, ReadingView } from "@/lib/reading-types"

const viewOptions: ReadonlyArray<{ label: string; value: ReadingView }> = [
  { label: "单页", value: "single" },
  { label: "双页", value: "paired" },
  { label: "滚动", value: "scroll" },
]

/** 单篇阅读工作区：书本主体 + 侧栏解析；同一路由内完成全部阅读交互。 */
export function ReadingWorkspace({ articleKey }: { articleKey: string }) {
  const router = useRouter()
  const { user } = useAuth()
  const { articles, addArticles } = useReadingArticles()
  const article: ReadingArticle | undefined = articles.find((a) => a.articleKey === articleKey)
  const { progress, goto, bookmark, hideTranslation, mark, setView } =
    useReadingState(articleKey)
  const [selectedWord, setSelectedWord] = useState("")
  const [selectedSentence, setSelectedSentence] = useState<ReadingSentence | null>(null)
  const [fontSize, setFontSize] = useState(19)
  const [importOpen, setImportOpen] = useState(false)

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

  const paragraph = article.paragraphs[progress.paragraphIndex] ?? article.paragraphs[0]
  const sentence = selectedSentence ?? paragraph?.sentences[0] ?? null

  function selectWord(word: string, fromSentence: ReadingSentence) {
    if (!word) {
      return
    }
    setSelectedWord(word)
    setSelectedSentence(fromSentence)
    // 标记仅记录本地阅读状态，不写学习事件；学习事件只在「加入复习」时产生。
    mark(`${article?.category ?? "通用"}:${word.toLocaleLowerCase()}`)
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
        <div className="flex items-center gap-1.5">
          <Badge variant="secondary">{article.cefrLevel}</Badge>
          <Badge variant="outline">{article.category}</Badge>
          <Badge variant="outline">{user ? "已登录" : "本机"}</Badge>
        </div>
      </div>

      <div>
        <h1 className="font-serif text-2xl font-semibold">{article.title}</h1>
        {article.summary ? (
          <p className="mt-1 text-sm text-muted-foreground">{article.summary}</p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-y py-2 text-xs">
        <span className="text-muted-foreground">视图</span>
        {viewOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={progress.view === option.value}
            onClick={() => setView(option.value)}
            className={
              progress.view === option.value
                ? "rounded-full bg-primary px-2.5 py-0.5 text-primary-foreground"
                : "rounded-full border px-2.5 py-0.5 text-muted-foreground hover:text-foreground"
            }
          >
            {option.label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="缩小字号"
            onClick={() => setFontSize((size) => Math.max(16, size - 1))}
          >
            <MinusIcon />
          </Button>
          <span className="font-mono tabular-nums">{fontSize}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="放大字号"
            onClick={() => setFontSize((size) => Math.min(26, size + 1))}
          >
            <PlusIcon />
          </Button>
        </div>
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ReadingBookView
          article={article}
          progress={progress}
          onGoto={goto}
          onToggleBookmark={bookmark}
          onToggleHide={hideTranslation}
          onSelectWord={selectWord}
          selectedWord={selectedWord}
          fontSize={fontSize}
        />
        <ReadingAnalysisPanel
          article={article}
          progress={progress}
          selectedWord={selectedWord}
          sentence={sentence}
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
