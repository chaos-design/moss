"use client"

import { BookOpenIcon, ClockIcon, SearchIcon, SparklesIcon, TimerIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { filterReadingArticles, flattenSentences } from "@/lib/reading-articles"
import type { ReadingCefrLevel } from "@/lib/reading-types"

const levelFilters: Array<{ label: string; value: ReadingCefrLevel | "all" }> = [
  { label: "全部", value: "all" },
  { label: "A1", value: "A1" },
  { label: "A2", value: "A2" },
  { label: "B1", value: "B1" },
  { label: "B2", value: "B2" },
  { label: "C1", value: "C1" },
]

export function ReadingArticleList() {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [level, setLevel] = useState<ReadingCefrLevel | "all">("all")

  const filtered = useMemo(
    () => filterReadingArticles({ query, level: level === "all" ? undefined : level }),
    [query, level],
  )

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <InputGroup className="sm:max-w-md">
            <InputGroupAddon>
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索语篇、主题或标签"
              aria-label="搜索语篇"
            />
          </InputGroup>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="sm:ml-auto"
            onClick={() => setQuery("")}
            disabled={!query && level === "all"}
          >
            清除筛选
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="按等级筛选">
          {levelFilters.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={level === option.value}
              onClick={() => setLevel(option.value)}
              className={
                level === option.value
                  ? "rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground"
                  : "rounded-full border px-3 py-1 text-xs text-muted-foreground hover:text-foreground"
              }
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      {filtered.length === 0 ? (
        <section className="border-y px-5 py-16 text-center" aria-live="polite">
          <BookOpenIcon className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-serif text-lg font-semibold">暂无匹配语篇</p>
          <p className="mt-1 text-sm text-muted-foreground">
            调整关键词或等级筛选，或稍后导入自己的语篇。
          </p>
        </section>
      ) : (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="语篇列表">
          {filtered.map((article) => (
            <button
              key={article.articleKey}
              type="button"
              onClick={() => router.push(`/workspace/reading/${article.articleKey}`)}
              className="group flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{article.cefrLevel}</Badge>
                <Badge variant="outline">{article.category}</Badge>
                {article.source === "imported" ? <Badge>导入</Badge> : null}
              </div>
              <div className="min-w-0">
                <h3 className="truncate font-serif text-base font-semibold">{article.title}</h3>
                {article.summary ? (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {article.summary}
                  </p>
                ) : null}
              </div>
              <div className="mt-auto flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <ClockIcon aria-hidden="true" />
                  {article.estimatedMinutes} 分钟
                </span>
                <span>{article.paragraphs.length} 段</span>
                <span>{flattenSentences(article).length} 句</span>
              </div>
            </button>
          ))}
        </section>
      )}

      <section className="flex items-center justify-between rounded-lg border border-dashed px-4 py-3 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <SparklesIcon aria-hidden="true" />
          快速导入自己的语篇（粘贴文本或来源 URL）
        </div>
        <TimerIcon aria-hidden="true" />
      </section>
    </div>
  )
}
