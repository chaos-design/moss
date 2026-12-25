"use client"

import {
  BookOpenTextIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  LoaderCircleIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { builtInReadingArticles, flattenSentences } from "@/lib/reading-articles"
import type { ReadingArticle } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

const levelOptions = ["A1", "A2", "B1", "B2", "C1", "C2"]
const categoryOptions = ["生活", "职场", "旅行", "校园", "社交", "健康", "通用"]

/** 滚动加载：每批追加的语篇数量。 */
const PAGE_SIZE = 12

/** 语篇列表：筛选交互沿用场景库 / 表达库的 sticky 搜索 + 多选下拉规范。 */
export function ReadingArticleList() {
  const router = useRouter()
  const {
    articles,
    loading,
    cloudAvailable,
    addArticles,
    removeArticle,
    removeArticles,
    restoreBuiltins,
  } = useReadingArticles()
  const [query, setQuery] = useState("")
  const [levels, setLevels] = useState<string[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [importOpen, setImportOpen] = useState(false)
  const [managerOpen, setManagerOpen] = useState(false)
  const [selectedKeys, setSelectedKeys] = useState<string[]>([])
  const [deleteTarget, setDeleteTarget] = useState<{ keys: string[]; title: string } | null>(
    null,
  )
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const observerRef = useRef<IntersectionObserver | null>(null)

  // 滚动加载：哨兵 ref-callback 绑定/释放 IntersectionObserver，进入视口追加下一批。
  const sentinelRefCallback = (node: HTMLDivElement | null) => {
    observerRef.current?.disconnect()
    observerRef.current = null
    if (!node) {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((current) => current + PAGE_SIZE)
        }
      },
      { rootMargin: "320px 0px" },
    )
    observer.observe(node)
    observerRef.current = observer
  }
  useEffect(() => () => observerRef.current?.disconnect(), [])

  // 筛选条件变化时回到首批。
  const filterSignature = `${query}|${levels.join(",")}|${categories.join(",")}`
  const filterSignatureRef = useRef(filterSignature)
  useEffect(() => {
    if (filterSignatureRef.current !== filterSignature) {
      filterSignatureRef.current = filterSignature
      setVisibleCount(PAGE_SIZE)
    }
  }, [filterSignature])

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

  const selectable = articles
  const hiddenBuiltinCount =
    builtInReadingArticles.length -
    articles.filter((article) => article.source === "builtin").length
  const selectedCount = selectedKeys.filter((key) =>
    selectable.some((a) => a.articleKey === key),
  ).length
  const allSelected = selectable.length > 0 && selectedCount === selectable.length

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

  function openManager() {
    setSelectedKeys([])
    setManagerOpen(true)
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
    if (selectedKeys.length === keys.length) {
      setManagerOpen(false)
    }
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

        <div className="ml-auto flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={openManager}>
            <Trash2Icon data-icon="inline-start" />
            管理语篇
          </Button>
          <Button type="button" size="sm" onClick={() => setImportOpen(true)}>
            <PlusIcon data-icon="inline-start" />
            导入语篇
          </Button>
        </div>
      </section>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{filtered.length} 篇语篇</span>
        <span>{cloudAvailable ? "云端已连接" : "本机模式"}</span>
      </div>

      {loading ? (
        <ReadingArticleSkeletons />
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
        <div className="flex flex-col gap-4">
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="语篇列表">
            {filtered.slice(0, visibleCount).map((article) => {
              return (
                <ArticleCard
                  key={article.articleKey}
                  article={article}
                  onOpen={() => router.push(`/workspace/reading/${article.articleKey}`)}
                  onDelete={() =>
                    setDeleteTarget({
                      keys: [article.articleKey],
                      title:
                        article.source === "builtin"
                          ? `将移除内置语篇「${article.title}」（本机），可稍后在清除弹窗中恢复。`
                          : `将删除「${article.title}」，不可恢复。`,
                    })
                  }
                />
              )
            })}
          </section>
          {filtered.length > visibleCount ? (
            <div
              ref={sentinelRefCallback}
              className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground"
            >
              <LoaderCircleIcon className="size-3.5 animate-spin" aria-hidden="true" />
              正在加载更多语篇…
            </div>
          ) : filtered.length > 0 ? (
            <p className="pb-1 text-center text-[11px] text-muted-foreground/70">
              已显示全部 {filtered.length} 篇语篇
            </p>
          ) : null}
        </div>
      )}

      <ReadingImportPanel
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={addArticles}
      />

      <Dialog open={managerOpen} onOpenChange={setManagerOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>管理语篇</DialogTitle>
            <DialogDescription>
              勾选后删除；内置语篇删除仅在本机生效，可随时恢复。
            </DialogDescription>
          </DialogHeader>

          {selectable.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center">
              <BookOpenTextIcon className="size-7 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium">当前没有语篇</p>
              <p className="text-xs text-muted-foreground">
                导入或 AI 生成语篇后，可在此批量管理。
              </p>
              <Button
                type="button"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setManagerOpen(false)
                  setImportOpen(true)
                }}
              >
                <PlusIcon data-icon="inline-start" />
                去导入语篇
              </Button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  共 {selectable.length} 篇 · 已选 {selectedCount}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() =>
                      setSelectedKeys(allSelected ? [] : selectable.map((a) => a.articleKey))
                    }
                  >
                    {allSelected ? "取消全选" : "全选"}
                  </Button>
                  {hiddenBuiltinCount > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={restoreBuiltins}
                    >
                      恢复内置 {hiddenBuiltinCount} 篇
                    </Button>
                  ) : null}
                </div>
              </div>

              <ul className="reader-scrollbar flex max-h-64 flex-col gap-1 overflow-y-auto rounded-lg border p-1.5">
                {selectable.map((article) => {
                  const checked = selectedKeys.includes(article.articleKey)
                  return (
                    <li key={article.articleKey}>
                      <button
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleSelection(article.articleKey)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-xs transition-colors hover:bg-muted/60",
                          checked && "bg-primary/5",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/40",
                          )}
                        >
                          {checked ? <CheckIcon className="size-2.5" /> : null}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="truncate font-medium">{article.title}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {article.cefrLevel} · {article.category} ·{" "}
                            {article.source === "builtin"
                              ? "内置"
                              : article.source === "external"
                                ? (article.sourceLabel ?? "外部")
                                : "导入"}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setManagerOpen(false)}>
              关闭
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={selectedCount === 0}
              onClick={() =>
                setDeleteTarget({
                  keys: selectedKeys.filter((key) =>
                    selectable.some((a) => a.articleKey === key),
                  ),
                  title: `将删除选中的 ${selectedCount} 篇语篇（内置语篇可恢复），其余不可恢复。`,
                })
              }
            >
              <Trash2Icon data-icon="inline-start" />
              删除所选 {selectedCount > 0 ? `(${selectedCount})` : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

/** 结构化骨架屏：卡片形态与真实列表一致，带柔和扫光，避免空白块。 */
export function ReadingArticleSkeletons() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="relative flex min-h-36 flex-col gap-3 overflow-hidden rounded-lg border bg-card p-4"
        >
          <div className="reader-skeleton pointer-events-none absolute inset-0 z-10" />
          <div className="flex items-center gap-1.5">
            <span className="h-5 w-9 rounded bg-muted" />
            <span className="h-5 w-12 rounded bg-muted" />
          </div>
          <div className="flex flex-col gap-2">
            <span className="h-4 w-3/4 rounded bg-muted" />
            <span className="h-3 w-full rounded bg-muted/80" />
            <span className="h-3 w-2/3 rounded bg-muted/80" />
          </div>
          <div className="mt-auto flex items-center gap-3">
            <span className="h-3 w-14 rounded bg-muted/70" />
            <span className="h-3 w-10 rounded bg-muted/70" />
            <span className="h-3 w-10 rounded bg-muted/70" />
          </div>
        </div>
      ))}
    </div>
  )
}

function ArticleCard({
  article,
  onOpen,
  onDelete,
}: {
  article: ReadingArticle
  onOpen: () => void
  onDelete?: () => void
}) {
  return (
    <article className="relative flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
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
      {onDelete ? (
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
