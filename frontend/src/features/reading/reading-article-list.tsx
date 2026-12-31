"use client"

import {
  BookOpenTextIcon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  CloudIcon,
  CloudOffIcon,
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
  const [batchMode, setBatchMode] = useState(false)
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

  const hiddenBuiltinCount =
    builtInReadingArticles.length -
    articles.filter((article) => article.source === "builtin").length
  const selectedCount = selectedKeys.filter((key) =>
    filtered.some((a) => a.articleKey === key),
  ).length
  const allSelected = filtered.length > 0 && selectedCount === filtered.length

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
              <Button
                type="button"
                variant="outline"
                className="min-w-28 justify-between gap-2"
              >
                <span className="truncate">
                  等级
                  {levels.length > 0
                    ? ` ${levels.slice(0, 2).join(" ") + (levels.length > 2 ? ` 等${levels.length}项` : "")}`
                    : ""}
                </span>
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
              <Button
                type="button"
                variant="outline"
                className="min-w-28 justify-between gap-2"
              >
                <span className="truncate">
                  场景
                  {categories.length > 0
                    ? ` ${categories.slice(0, 2).join(" ") + (categories.length > 2 ? ` 等${categories.length}项` : "")}`
                    : ""}
                </span>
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
          <span
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
            title={
              cloudAvailable
                ? `云端已连接 · ${articles.length} 篇语篇`
                : `本机模式 · ${articles.length} 篇语篇`
            }
          >
            {cloudAvailable ? (
              <CloudIcon className="size-3.5 text-primary" aria-hidden="true" />
            ) : (
              <CloudOffIcon className="size-3.5" aria-hidden="true" />
            )}
            {articles.length}
          </span>
          <Button
            type="button"
            variant={batchMode ? "default" : "outline"}
            size="sm"
            aria-pressed={batchMode}
            onClick={() => {
              setBatchMode((current) => {
                if (current) {
                  setSelectedKeys([])
                }
                return !current
              })
            }}
          >
            <Trash2Icon data-icon="inline-start" />
            {batchMode ? "完成" : "管理"}
          </Button>
          <Button type="button" size="sm" onClick={() => setImportOpen(true)}>
            <PlusIcon data-icon="inline-start" />
            导入语篇
          </Button>
        </div>
      </section>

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
              const selected = selectedKeys.includes(article.articleKey)
              return (
                <ArticleCard
                  key={article.articleKey}
                  article={article}
                  onOpen={() => router.push(`/workspace/reading/${article.articleKey}`)}
                  batchMode={batchMode}
                  selected={selected}
                  onToggleSelect={
                    batchMode ? () => toggleSelection(article.articleKey) : undefined
                  }
                  onDelete={
                    batchMode
                      ? undefined
                      : () =>
                          setDeleteTarget({
                            keys: [article.articleKey],
                            title:
                              article.source === "builtin"
                                ? `将移除内置语篇「${article.title}」（本机），可随时恢复。`
                                : `将删除「${article.title}」，不可恢复。`,
                          })
                  }
                />
              )
            })}
          </section>
          {batchMode && selectedCount > 0 ? (
            <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-full border bg-background/95 px-4 py-2.5 text-xs shadow-lg backdrop-blur">
                <span className="font-medium">已选 {selectedCount} 篇</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() =>
                    setSelectedKeys(allSelected ? [] : filtered.map((a) => a.articleKey))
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
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() =>
                    setDeleteTarget({
                      keys: selectedKeys.filter((key) =>
                        filtered.some((a) => a.articleKey === key),
                      ),
                      title: `将删除选中的 ${selectedCount} 篇语篇（内置语篇可恢复），其余不可恢复。`,
                    })
                  }
                >
                  <Trash2Icon data-icon="inline-start" />
                  删除
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedKeys([])}
                >
                  <XIcon data-icon="inline-start" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    setBatchMode(false)
                    setSelectedKeys([])
                  }}
                >
                  完成
                </Button>
              </div>
            </div>
          ) : null}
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
  batchMode = false,
  selected = false,
  onToggleSelect,
}: {
  article: ReadingArticle
  onOpen: () => void
  onDelete?: () => void
  /** 批量管理模式：整卡可点选，右上角保留圆形勾选指示。 */
  batchMode?: boolean
  selected?: boolean
  onToggleSelect?: () => void
}) {
  return (
    <article
      className={cn(
        "group relative flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4 transition-colors",
        batchMode && "cursor-pointer",
        selected && "border-primary bg-primary/5",
      )}
    >
      <button
        type="button"
        onClick={batchMode ? onToggleSelect : onOpen}
        className={cn(
          "flex min-w-0 flex-col gap-3 text-left focus-visible:ring-2 focus-visible:ring-ring",
          // 批量模式：伪元素铺满整张卡片，整卡即点击热区（键盘可达，无需额外 Tab 停靠点）。
          batchMode && "after:absolute after:inset-0 after:content-['']",
        )}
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
      {onToggleSelect ? (
        <button
          type="button"
          aria-label={selected ? `取消选择语篇 ${article.title}` : `选择语篇 ${article.title}`}
          aria-pressed={selected}
          onClick={(event) => {
            event.stopPropagation()
            onToggleSelect()
          }}
          className={cn(
            "absolute right-3 top-3 flex size-4.5 items-center justify-center rounded-full border transition-colors",
            selected
              ? "border-primary bg-primary text-primary-foreground"
              : "border-muted-foreground/40 bg-background hover:border-primary",
          )}
        >
          {selected ? <CheckIcon className="size-3" aria-hidden="true" /> : null}
        </button>
      ) : null}
      {batchMode ? null : onDelete ? (
        <button
          type="button"
          aria-label={`删除语篇 ${article.title}`}
          onClick={onDelete}
          className="absolute right-3 top-3 rounded-sm p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Trash2Icon className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </article>
  )
}
