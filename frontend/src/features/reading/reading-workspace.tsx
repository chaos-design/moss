"use client"

import {
  BookOpenTextIcon,
  ChevronLeftIcon,
  LanguagesIcon,
  LoaderCircleIcon,
  PlusIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useMemo, useState } from "react"
import { useAuth } from "@/components/auth-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ReadingBilingualView } from "@/features/reading/reading-bilingual-view"
import { ReadingImportPanel } from "@/features/reading/reading-import-panel"
import { ReadingSentenceView } from "@/features/reading/reading-sentence-view"
import { useReadingState } from "@/features/reading/use-reading-state"
import { getReadingArticle } from "@/lib/reading-articles"
import type { ReadingArticle, ReadingView } from "@/lib/reading-types"

/**
 * 单篇阅读工作区（issue #12 第 2.1 节）：同一路由内切换「全篇对照 / 逐句精读」
 * 两种模式，不拆子路由；模式与位置都落在本地阅读状态，切换保留进度。
 * 业务 UI 全部在 features/reading，页面文件只做 metadata 与参数解析。
 */
export function ReadingWorkspace({ articleKey }: { articleKey: string }) {
  const router = useRouter()
  const { user } = useAuth()
  const builtIn = getReadingArticle(articleKey)
  const [importOpen, setImportOpen] = useState(false)

  const { progress, setMode, setView, goto, bookmark, hideTranslation } = useReadingState(
    builtIn?.articleKey ?? articleKey,
  )

  const article: ReadingArticle | undefined = builtIn

  const totalSentences = useMemo(
    () => article?.paragraphs.reduce((total, p) => total + p.sentences.length, 0) ?? 0,
    [article],
  )

  const onEnterSentence = useCallback(
    (paragraphIndex: number) => {
      if (!progress) {
        return
      }
      const firstSentence = article?.paragraphs[paragraphIndex]?.sentences[0]
      goto(paragraphIndex, firstSentence?.index ?? 0)
      setMode("sentence")
    },
    [progress, article, goto, setMode],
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
        <ReadingListHeader onBack={() => router.push("/workspace/reading")} />
        <div className="flex flex-col items-center gap-2 border-y px-5 py-14 text-center">
          <BookOpenTextIcon className="size-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-serif text-lg font-semibold">语篇暂不可用</p>
          <p className="text-sm text-muted-foreground">
            这篇导入语篇只在当前设备可用；登录后会随账号同步。
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => router.push("/workspace/reading")}
          >
            <ChevronLeftIcon data-icon="inline-start" />
            返回语篇列表
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ReadingArticleHeader
        article={article}
        onBack={() => router.push("/workspace/reading")}
      />

      <Tabs
        value={progress.mode}
        onValueChange={(value) => setMode(value as "bilingual" | "sentence")}
      >
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="bilingual" className="flex-1 sm:flex-none">
            <LanguagesIcon data-icon="inline-start" />
            全篇对照
          </TabsTrigger>
          <TabsTrigger value="sentence" className="flex-1 sm:flex-none">
            <BookOpenTextIcon data-icon="inline-start" />
            逐句精读
          </TabsTrigger>
        </TabsList>

        <div className="mt-4 flex min-w-0 flex-col gap-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              第 {progress.paragraphIndex + 1} / {article.paragraphs.length} 段 · 已读{" "}
              {progress.readParagraphs.length} 段
            </span>
            <span>
              {totalSentences} 句 · 预计 {article.estimatedMinutes} 分钟
            </span>
          </div>

          <fieldset className="flex items-center gap-1.5 text-xs">
            <legend className="sr-only">书本视图</legend>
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
          </fieldset>

          {progress.mode === "bilingual" ? (
            <ReadingBilingualView
              article={article}
              progress={progress}
              onToggleHide={(hide) => hideTranslation(hide)}
              onBookmark={(index) => bookmark(index)}
              onEnterSentence={onEnterSentence}
              onToggle={() => setMode("sentence")}
            />
          ) : (
            <ReadingSentenceView
              article={article}
              progress={progress}
              onGoto={(paragraphIndex, sentenceIndex) => goto(paragraphIndex, sentenceIndex)}
              onToggle={() => setMode("bilingual")}
            />
          )}
        </div>
      </Tabs>

      <div className="flex items-center justify-between border-t pt-3">
        <Button type="button" variant="outline" size="sm" onClick={() => setImportOpen(true)}>
          <PlusIcon data-icon="inline-start" />
          快速导入语篇
        </Button>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {user ? "已登录 · 跨设备同步" : "未登录 · 仅本机"}
          <Badge variant="outline">{progress.view}</Badge>
        </div>
      </div>

      <ReadingImportPanel
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={() => undefined}
      />
    </div>
  )
}

const viewOptions: ReadonlyArray<{ label: string; value: ReadingView }> = [
  { label: "连续滚动", value: "scroll" },
  { label: "单页", value: "single" },
  { label: "双页对照", value: "paired" },
]

function ReadingListHeader({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="ghost" size="sm" onClick={onBack}>
        <ChevronLeftIcon data-icon="inline-start" />
        语篇列表
      </Button>
    </div>
  )
}

function ReadingArticleHeader({
  article,
  onBack,
}: {
  article: ReadingArticle
  onBack: () => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <ChevronLeftIcon data-icon="inline-start" />
          语篇列表
        </Button>
        <div className="flex items-center gap-1.5">
          <Badge variant="secondary">{article.cefrLevel}</Badge>
          <Badge variant="outline">{article.category}</Badge>
        </div>
      </div>
      <h1 className="font-serif text-2xl font-semibold">{article.title}</h1>
      {article.summary ? (
        <p className="text-sm text-muted-foreground">{article.summary}</p>
      ) : null}
    </div>
  )
}
