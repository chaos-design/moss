"use client"

import {
  ArrowLeftIcon,
  BookmarkIcon,
  BookOpenTextIcon,
  CheckIcon,
  LanguagesIcon,
  MinusIcon,
  PlusIcon,
  Settings2Icon,
  XIcon,
} from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import type {
  ReaderAnnotation,
  ReaderPageWidth,
  ReadingPrefs,
} from "@/features/reading/use-reading-prefs"
import type { ReadingView } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

/** 阅读器顶部工具栏：返回 / 切换语篇 / 加入书签 / 书名 / 右侧功能图标与两组设置弹层。 */
export function ReaderToolbar({
  title,
  onBack,
  view,
  onViewChange,
  prefs,
  onPrefsChange,
  articles = [],
  currentArticleKey,
  onSwitchArticle,
}: {
  title: string
  onBack: () => void
  view: ReadingView
  onViewChange: (view: ReadingView) => void
  prefs: ReadingPrefs
  onPrefsChange: (patch: Partial<ReadingPrefs>) => void
  /** 可切换的全部语篇（含当前），供快速切换入口使用。 */
  articles?: Array<{ articleKey: string; title: string; category: string }>
  /** 当前语篇 key，用于高亮。 */
  currentArticleKey?: string
  /** 切换到指定语篇。 */
  onSwitchArticle?: (articleKey: string) => void
}) {
  return (
    <header
      className="relative z-20 flex h-11 shrink-0 items-center gap-2 border-b px-3"
      style={{ borderColor: "var(--reader-border)", background: "var(--reader-surface)" }}
    >
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="返回语篇列表"
          onClick={onBack}
          className="size-7 rounded-md"
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
        </Button>
        {articles.length > 0 && onSwitchArticle ? (
          <ArticleSwitchPopover
            articles={articles}
            currentKey={currentArticleKey}
            onSwitch={onSwitchArticle}
          />
        ) : null}
      </div>

      <h1 className="pointer-events-none absolute left-1/2 hidden max-w-[46%] -translate-x-1/2 truncate font-serif text-sm text-[var(--reader-text)] sm:block sm:max-w-none">
        {title}
      </h1>

      <div className="ml-auto flex items-center gap-0.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={prefs.showTranslation ? "隐藏译文" : "显示译文"}
          aria-pressed={prefs.showTranslation}
          title={prefs.showTranslation ? "隐藏译文" : "显示译文"}
          className={cn(
            "size-7 rounded-md text-xs",
            prefs.showTranslation && "text-[var(--reader-accent)]",
          )}
          onClick={() => onPrefsChange({ showTranslation: !prefs.showTranslation })}
        >
          <LanguagesIcon className="size-3.5" aria-hidden="true" />
        </Button>

        <ReaderSettingsPopover prefs={prefs} onPrefsChange={onPrefsChange} />
        <ReaderStylePopover
          prefs={prefs}
          onPrefsChange={onPrefsChange}
          view={view}
          onViewChange={onViewChange}
        />
      </div>
    </header>
  )
}

/** 快速切换语篇：工具栏入口，搜索 + 列表，点击直接跳转。 */
function ArticleSwitchPopover({
  articles,
  currentKey,
  onSwitch,
}: {
  articles: Array<{ articleKey: string; title: string; category: string }>
  currentKey?: string
  onSwitch: (articleKey: string) => void
}) {
  const [query, setQuery] = useState("")
  const filtered = query
    ? articles.filter(
        (item) =>
          item.title.toLowerCase().includes(query.toLowerCase()) ||
          item.category.includes(query),
      )
    : articles
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="切换语篇"
            title="切换语篇"
            className="size-7 rounded-md"
          />
        }
      >
        <BookOpenTextIcon className="size-4" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="reader-root w-[248px] gap-2 rounded-lg p-2 text-[var(--reader-text)]"
        style={{ background: "var(--reader-surface)", borderColor: "var(--reader-border)" }}
      >
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索语篇标题或分类…"
          className="h-8 w-full rounded-md border px-2.5 text-xs outline-none"
          style={{
            borderColor: "var(--reader-border)",
            background: "var(--reader-surface-2)",
            color: "var(--reader-text)",
          }}
        />
        <div className="reader-scrollbar flex max-h-[300px] flex-col gap-0.5 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-[var(--reader-muted)]">
              没有匹配的语篇
            </p>
          ) : (
            filtered.map((item) => {
              const active = item.articleKey === currentKey
              return (
                <button
                  key={item.articleKey}
                  type="button"
                  onClick={() => onSwitch(item.articleKey)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
                    active
                      ? "bg-[var(--reader-accent-soft)]"
                      : "hover:bg-[var(--reader-surface-2)]",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">
                      {active ? (
                        <CheckIcon className="mr-1 inline size-3 text-[var(--reader-accent)]" />
                      ) : null}
                      {item.title}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-[var(--reader-muted)]">
                      {item.category}
                    </span>
                  </span>
                </button>
              )
            })
          )}
        </div>
        <p className="px-1 text-[10px] text-[var(--reader-muted)]">
          共 {articles.length} 篇 · 点击直接跳转
        </p>
      </PopoverContent>
    </Popover>
  )
}

function PopoverTitle({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs font-medium">{title}</span>
      <PopoverClose />
    </div>
  )
}

function PopoverClose() {
  return (
    <PopoverTrigger
      render={
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="关闭"
          className="size-6"
        />
      }
    >
      <XIcon className="size-3.5" aria-hidden="true" />
    </PopoverTrigger>
  )
}

function ReaderSettingsPopover({
  prefs,
  onPrefsChange,
}: {
  prefs: ReadingPrefs
  onPrefsChange: (patch: Partial<ReadingPrefs>) => void
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="阅读设置"
            className="size-7 rounded-md"
          />
        }
      >
        <Settings2Icon className="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="center"
        alignOffset={-60}
        sideOffset={8}
        className="reader-root reader-scrollbar w-[210px] gap-0 rounded-lg p-3 text-[var(--reader-text)]"
        style={{ background: "var(--reader-surface)", borderColor: "var(--reader-border)" }}
      >
        <PopoverTitle title="设置" />
        <p className="mt-3 text-[10px] font-medium">右侧注释</p>
        <p className="text-[10px] text-[var(--reader-muted)]">选择生词在正文里的标注方式</p>
        <div className="mt-1 flex flex-col gap-0.5">
          <AnnotationOption
            value="highlight"
            current={prefs.annotation}
            label="高亮"
            desc="用颜色突出显示生词"
            onSelect={(value) => onPrefsChange({ annotation: value })}
          />
          <AnnotationOption
            value="opacity"
            current={prefs.annotation}
            label="透明度"
            desc="淡化显示生词，不影响阅读"
            onSelect={(value) => onPrefsChange({ annotation: value })}
          />
          <AnnotationOption
            value="underline"
            current={prefs.annotation}
            label="下划线"
            desc="用颜色下划线显示生词"
            onSelect={(value) => onPrefsChange({ annotation: value })}
          />
        </div>
        <p className="mt-3 text-[10px] font-medium">正文标记</p>
        <div className="mt-1 flex flex-col gap-1.5 text-[10px] text-[var(--reader-muted)]">
          <span className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-5 rounded-sm"
              style={{ background: "var(--reader-highlight)" }}
            />
            地道词组（点击查看）
          </span>
          <span className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-5 rounded-sm"
              style={{
                background: "color-mix(in srgb, var(--reader-green) 22%, transparent)",
              }}
            />
            生词（点击查看释义）
          </span>
          <span className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-5 rounded-sm border"
              style={{
                borderColor: "var(--reader-red)",
                background: "var(--reader-selected)",
              }}
            />
            当前选中
          </span>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function AnnotationOption({
  value,
  current,
  label,
  desc,
  onSelect,
}: {
  value: ReaderAnnotation
  current: ReaderAnnotation
  label: string
  desc: string
  onSelect: (value: ReaderAnnotation) => void
}) {
  const active = value === current
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onSelect(value)}
      className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left"
      style={{ background: active ? "var(--reader-surface-2)" : "transparent" }}
    >
      <span
        className={cn(
          "flex size-3 shrink-0 items-center justify-center rounded-full border",
          active && "border-[var(--reader-accent)]",
        )}
      >
        {active ? <span className="size-1.5 rounded-full bg-[var(--reader-accent)]" /> : null}
      </span>
      <span className="min-w-0">
        <span className="block text-[11px]">{label}</span>
        <span className="block text-[10px] text-[var(--reader-muted)]">{desc}</span>
      </span>
    </button>
  )
}

function ReaderStylePopover({
  prefs,
  onPrefsChange,
  view,
  onViewChange,
}: {
  prefs: ReadingPrefs
  onPrefsChange: (patch: Partial<ReadingPrefs>) => void
  view: ReadingView
  onViewChange: (view: ReadingView) => void
}) {
  const pageWidthLabel: Record<ReaderPageWidth, string> = {
    narrow: "窄",
    medium: "中",
    wide: "宽",
  }
  const widths: ReaderPageWidth[] = ["narrow", "medium", "wide"]

  function stepWidth(delta: number) {
    const index = widths.indexOf(prefs.pageWidth)
    const next = widths[Math.max(0, Math.min(widths.length - 1, index + delta))]
    onPrefsChange({ pageWidth: next })
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="样式设置"
            className="size-7 rounded-md font-serif text-xs"
          />
        }
      >
        Aa
      </PopoverTrigger>
      <PopoverContent
        align="center"
        alignOffset={-60}
        sideOffset={8}
        className="reader-root reader-scrollbar w-[186px] gap-0 rounded-lg p-3 text-[var(--reader-text)]"
        style={{ background: "var(--reader-surface)", borderColor: "var(--reader-border)" }}
      >
        <PopoverTitle title="样式设置" />
        <p className="mt-3 text-[10px] text-[var(--reader-muted)]">阅读模式</p>
        <div
          className="mt-1 grid grid-cols-3 gap-0.5 rounded-md p-0.5"
          style={{ background: "var(--reader-surface-2)" }}
        >
          {(
            [
              ["scroll", "滚动"],
              ["single", "单页"],
              ["paired", "双栏"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onViewChange(mode)}
              className={cn(
                "rounded-sm py-1 text-[11px]",
                view === mode && "bg-[var(--reader-accent)] text-white",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <p className="mt-3 text-[10px] font-medium">字体样式</p>
        <StepRow
          label="字体大小"
          value={String(prefs.fontSize)}
          onMinus={() => onPrefsChange({ fontSize: Math.max(14, prefs.fontSize - 1) })}
          onPlus={() => onPrefsChange({ fontSize: Math.min(32, prefs.fontSize + 1) })}
        />
        <StepRow
          label="行距"
          value={prefs.lineHeight.toFixed(1)}
          onMinus={() =>
            onPrefsChange({ lineHeight: Math.max(1.4, +(prefs.lineHeight - 0.1).toFixed(1)) })
          }
          onPlus={() =>
            onPrefsChange({ lineHeight: Math.min(3, +(prefs.lineHeight + 0.1).toFixed(1)) })
          }
        />
        <StepRow
          label="顶部留白"
          value={`${prefs.topPadding}px`}
          onMinus={() => onPrefsChange({ topPadding: Math.max(0, prefs.topPadding - 4) })}
          onPlus={() => onPrefsChange({ topPadding: Math.min(16, prefs.topPadding + 4) })}
        />
        <div className="flex items-center justify-between py-1.5 text-[11px]">
          <span>粗体</span>
          <Switch
            size="sm"
            checked={prefs.bold}
            onCheckedChange={(checked) => onPrefsChange({ bold: checked })}
            aria-label="粗体"
          />
        </div>
        <StepRow
          label="页宽"
          value={pageWidthLabel[prefs.pageWidth]}
          onMinus={() => stepWidth(-1)}
          onPlus={() => stepWidth(1)}
        />
      </PopoverContent>
    </Popover>
  )
}

function StepRow({
  label,
  value,
  onMinus,
  onPlus,
}: {
  label: string
  value: string
  onMinus: () => void
  onPlus: () => void
}) {
  return (
    <div className="flex items-center justify-between py-1 text-[11px]">
      <span>{label}</span>
      <span className="inline-flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`减小${label}`}
          onClick={onMinus}
          className="size-5"
        >
          <MinusIcon className="size-3" />
        </Button>
        <span className="w-8 text-center font-mono text-[10px] tabular-nums">{value}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`增大${label}`}
          onClick={onPlus}
          className="size-5"
        >
          <PlusIcon className="size-3" />
        </Button>
      </span>
    </div>
  )
}

/** 字体选择保留一个备用图标，避免 tree-shaking 误删。 */
export function ReaderToolbarGlyph() {
  return <BookmarkIcon aria-hidden="true" />
}
