"use client"

import {
  BookOpenTextIcon,
  CheckSquareIcon,
  ChevronDownIcon,
  ClockIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { ReadingImportPanel } from "@/features/reading/reading-import-panel"
import { useReadingArticles } from "@/features/reading/use-reading-articles"
import { flattenSentences } from "@/lib/reading-articles"
import type { ReadingArticle } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

const levelOptions = ["A1", "A2", "B1", "B2", "C1", "C2"]
const categoryOptions = ["生活", "职场", "旅行", "校园", "社交", "健康", "通用"]

/** 语篇列表：筛选交互沿用场景库 / 表达库的 sticky 搜索 + 多选下拉规范。 */
export function ReadingArticleList() {
  const router = useRouter()
  const {
    articles,
    imported,
    loading,
    cloudAvailable,
    addArticles,
    removeArticle,
    removeArticles,
  } = useReadingArticles()
  const [query, setQuery] = useState("")
  const [levels, setLevels] = useState<string[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [importOpen, setImportOpen] = useState(false)
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedKeys, setSelectedKeys] = useState<string[]>([])
  const [deleteTarget, setDeleteTarget] = useState<{ keys: string[]; title: string } | null>(
    null,
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    return articles.filter((article) => {
      if (levels.length > 0 && !levels.includes(article.cefrLevel)) {
        return false
      }
      if (categories.length > 0 && !categories.includes(article.category)) {
        return false
      }
      if (q) {
        const haystack = [
          article.title,
          article.category,
          article.summary ?? "",
          ...article.tags,
        ]
          .join(" ")
          .toLocaleLowerCase()
        if (!haystack.includes(q)) {
          return false
        }
      }
      return true
    })
  }, [articles, categories, levels, query])

  const deletableKeys = useMemo(
    () => filtered.filter((article) => article.source !== "builtin").map((a) => a.articleKey),
    [filtered],
  )
  const selectedDeletable = selectedKeys.filter((key) => deletableKeys.includes(key))
  const allDeletableSelected =
    deletableKeys.length > 0 && selectedDeletable.length === deletableKeys.length

  function toggleFilter(
    value: string,
    checked: boolean,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
  ) {
    setter((current) =>
      checked
        ? Array.from(new Set([...current, value]))
        : current.filter((item) => item !== value),
    )
  }

  function clearFilters() {
    setQuery("")
    setLevels([])
    setCategories([])
  }

  function toggleSelection(articleKey: string) {
    setSelectedKeys((current) =>
      current.includes(articleKey)
        ? current.filter((key) => key !== articleKey)
        : [...current, articleKey],
    )
  }

  function exitSelectionMode() {
    setSelectionMode(false)
    setSelectedKeys([])
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    const keys = deleteTarget.keys
    setDeleteTarget(null)
    if (keys.length === 1) {
      await removeArticle(keys[0])
    } else {
      await removeArticles(keys)
    }
    setSelectedKeys((current) => current.filter((key) => !keys.includes(key)))
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section className="sticky top-16 z-30 -mx-4 mb-1 flex flex-wrap items-center gap-2 border-b bg-background px-4 py-3 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        <InputGroup className="min-w-40 flex-1 sm:max-w-sm">
          <InputGroupAddon>
            <SearchIcon aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索语篇、主题或标签"
            aria-label="搜索语篇"
          />
          {query ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="清除搜索"
                onClick={() => setQuery("")}
              >
                <XIcon />
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
        </InputGroup>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button type="button" variant="outline" className="min-w-28 justify-between">
                等级{levels.length > 0 ? ` ${levels.length}` : ""}
                <ChevronDownIcon data-icon="inline-end" />
              </Button>
            }
          />
          <DropdownMenuContent align="start" className="min-w-40">
            <DropdownMenuGroup>
              <DropdownMenuLabel>等级可多选</DropdownMenuLabel>
              {levelOptions.map((value) => (
                <DropdownMenuCheckboxItem
                  key={value}
                  checked={levels.includes(value)}
                  onCheckedChange={(checked) =>
                    toggleFilter(value, checked === true, setLevels)
                  }
                >
                  {value}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
            {levels.length > 0 ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={() => setLevels([])}>
                    清除等级筛选
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button type="button" variant="outline" className="min-w-28 justify-between">
                场景{categories.length > 0 ? ` ${categories.length}` : ""}
                <ChevronDownIcon data-icon="inline-end" />
              </Button>
            }
          />
          <DropdownMenuContent align="start" className="min-w-40">
            <DropdownMenuGroup>
              <DropdownMenuLabel>场景可多选</DropdownMenuLabel>
              {categoryOptions.map((value) => (
                <DropdownMenuCheckboxItem
                  key={value}
                  checked={categories.includes(value)}
                  onCheckedChange={(checked) =>
                    toggleFilter(value, checked === true, setCategories)
                  }
                >
                  {value}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
            {categories.length > 0 ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onClick={() => setCategories([])}>
                    清除场景筛选
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clearFilters}
          disabled={!query && levels.length === 0 && categories.length === 0}
        >
          清除
        </Button>
        {selectionMode ? (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedKeys(allDeletableSelected ? [] : deletableKeys)}
              disabled={deletableKeys.length === 0}
            >
              {allDeletableSelected ? "取消全选" : "全选可删"}
            </Button>
            <span className="text-xs text-muted-foreground">
              已选 {selectedDeletable.length}
            </span>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={selectedDeletable.length === 0}
              onClick={() =>
                setDeleteTarget({
                  keys: selectedDeletable,
                  title: `将删除选中的 ${selectedDeletable.length} 篇语篇，不可恢复。`,
                })
              }
            >
              <Trash2Icon data-icon="inline-start" />
              删除所选
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={exitSelectionMode}>
              完成
            </Button>
          </div>
        ) : (
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectionMode(true)}
              disabled={deletableKeys.length === 0}
            >
              <CheckSquareIcon data-icon="inline-start" />
              批量删除
            </Button>
            <Button type="button" size="sm" onClick={() => setImportOpen(true)}>
              <PlusIcon data-icon="inline-start" />
              导入语篇
            </Button>
          </div>
        )}
      </section>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {filtered.length} 篇语篇 · {imported.length} 篇导入
        </span>
        <span>{cloudAvailable ? "云端已连接" : "本机模式"}</span>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-36 animate-pulse rounded-lg border bg-muted/40" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <section className="border-y px-5 py-14 text-center" aria-live="polite">
          <BookOpenTextIcon
            className="mx-auto size-8 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="mt-3 font-serif text-lg font-semibold">暂无匹配语篇</p>
          <p className="mt-1 text-sm text-muted-foreground">调整筛选，或导入一篇自己的语篇。</p>
          <Button type="button" size="sm" className="mt-4" onClick={() => setImportOpen(true)}>
            导入语篇
          </Button>
        </section>
      ) : (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="语篇列表">
          {filtered.map((article) => {
            const deletable = article.source !== "builtin"
            const selected = selectedKeys.includes(article.articleKey)
            return (
              <ArticleCard
                key={article.articleKey}
                article={article}
                selectionMode={selectionMode}
                selected={selected}
                onOpen={() =>
                  selectionMode
                    ? deletable && toggleSelection(article.articleKey)
                    : router.push(`/workspace/reading/${article.articleKey}`)
                }
                onDelete={
                  deletable
                    ? () =>
                        setDeleteTarget({
                          keys: [article.articleKey],
                          title: `将删除「${article.title}」，不可恢复。`,
                        })
                    : undefined
                }
              />
            )
          })}
        </section>
      )}

      <ReadingImportPanel
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={addArticles}
      />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleteTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除语篇</AlertDialogTitle>
            <AlertDialogDescription>{deleteTarget?.title}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void confirmDelete()}>
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function ArticleCard({
  article,
  selectionMode,
  selected,
  onOpen,
  onDelete,
}: {
  article: ReadingArticle
  selectionMode: boolean
  selected: boolean
  onOpen: () => void
  onDelete?: () => void
}) {
  return (
    <article
      className={cn(
        "relative flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4",
        selectionMode && selected && "border-primary bg-primary/5",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-col gap-3 text-left focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center gap-1.5">
          <Badge variant="secondary">{article.cefrLevel}</Badge>
          <Badge variant="outline">{article.category}</Badge>
          {article.source === "external" ? (
            <Badge variant="outline">{article.sourceLabel ?? "外部"}</Badge>
          ) : article.source === "imported" ? (
            <Badge>导入</Badge>
          ) : null}
        </div>
        <div className="min-w-0">
          <h3 className="truncate font-serif text-base font-semibold">{article.title}</h3>
          {article.summary ? (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{article.summary}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <ClockIcon className="size-2.5" aria-hidden="true" />
            {article.estimatedMinutes} 分钟
          </span>
          <span>{article.paragraphs.length} 段</span>
          <span>{flattenSentences(article).length} 句</span>
        </div>
      </button>
      {selectionMode ? (
        onDelete ? (
          <div className="absolute right-3 top-3">
            <Checkbox
              aria-label={`选择语篇 ${article.title}`}
              checked={selected}
              onCheckedChange={onOpen}
            />
          </div>
        ) : null
      ) : onDelete ? (
        <button
          type="button"
          aria-label={`删除语篇 ${article.title}`}
          onClick={onDelete}
          className="absolute right-3 top-3 rounded-sm p-1 text-muted-foreground hover:text-destructive"
        >
          <Trash2Icon className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </article>
  )
}
