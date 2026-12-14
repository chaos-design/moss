"use client"

import {
  ArrowLeftToLineIcon,
  BookmarkIcon,
  CheckIcon,
  LanguagesIcon,
  MinusIcon,
  PlusIcon,
  Settings2Icon,
  XIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import type {
  ReaderAnnotation,
  ReaderPageWidth,
  ReaderTheme,
  ReadingPrefs,
} from "@/features/reading/use-reading-prefs"
import { expressionSceneCategories } from "@/lib/expression-library-schema"
import type { ReadingView } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

/** 阅读器顶部工具栏：返回 / 加入书签 / 书名 / 右侧功能图标与两组设置弹层。 */
export function ReaderToolbar({
  title,
  bookmarked,
  onToggleBookmark,
  onBack,
  view,
  onViewChange,
  prefs,
  onPrefsChange,
}: {
  title: string
  bookmarked: boolean
  onToggleBookmark: () => void
  onBack: () => void
  view: ReadingView
  onViewChange: (view: ReadingView) => void
  prefs: ReadingPrefs
  onPrefsChange: (patch: Partial<ReadingPrefs>) => void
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
          className="rounded-full border"
          style={{ borderColor: "var(--reader-border)" }}
        >
          <ArrowLeftToLineIcon className="size-3.5" aria-hidden="true" />
        </Button>
        <button
          type="button"
          onClick={onToggleBookmark}
          className={cn(
            "ml-1 inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-white transition-opacity hover:opacity-90",
          )}
          style={{ background: "var(--reader-accent)" }}
        >
          {bookmarked ? <CheckIcon className="size-3" /> : <PlusIcon className="size-3" />}
          {bookmarked ? "已加书签" : "加入书签"}
        </button>
      </div>

      <h1 className="pointer-events-none absolute left-1/2 hidden max-w-[42%] -translate-x-1/2 truncate font-serif text-xs text-[var(--reader-muted)] sm:block sm:max-w-none">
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
        className="reader-root reader-scrollbar w-[186px] gap-0 rounded-lg p-3 text-[var(--reader-text)]"
        data-reader-theme={prefs.theme}
        style={{ background: "var(--reader-surface)", borderColor: "var(--reader-border)" }}
      >
        <PopoverTitle title="设置" />
        <p className="mt-3 text-[10px] text-[var(--reader-muted)]">单词高亮提示</p>
        <SettingToggle
          dot="var(--reader-green)"
          label="生词本"
          checked={prefs.vocabBook}
          onCheckedChange={(checked) => onPrefsChange({ vocabBook: checked })}
        />
        <div className="flex items-center justify-between py-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <span className="size-1.5 rounded-full bg-[#e0a23c]" />
            学习词本
          </span>
          <Switch
            size="sm"
            checked={prefs.learningBook}
            onCheckedChange={(checked) => onPrefsChange({ learningBook: checked })}
            aria-label="学习词本"
          />
        </div>
        <CategorySelectRow
          label="学习词本分类"
          value={prefs.learningBookCategory}
          onChange={(next) => onPrefsChange({ learningBookCategory: next })}
        />

        <p className="mt-3 text-[10px] font-medium">右侧注释</p>
        <p className="text-[10px] text-[var(--reader-muted)]">在右侧栏显示注释</p>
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

        <p className="mt-3 text-[10px] text-[var(--reader-muted)]">词组高亮提示</p>
        <CategorySelectRow
          label="词组高亮"
          value={prefs.phraseHighlightCategory}
          onChange={(next) => onPrefsChange({ phraseHighlightCategory: next })}
        />
        <ChevronRow label="快捷键" />
      </PopoverContent>
    </Popover>
  )
}

function SettingToggle({
  dot,
  label,
  checked,
  onCheckedChange,
}: {
  dot: string
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="inline-flex items-center gap-1.5 text-[11px]">
        <span className="size-1.5 rounded-full" style={{ background: dot }} />
        {label}
      </span>
      <Switch
        size="sm"
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={label}
      />
    </div>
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
      onClick={() => onSelect(value)}
      className="flex items-center gap-2 rounded-md px-1.5 py-1 text-left"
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

function ChevronRow({
  label,
  value,
  onClick,
}: {
  label: string
  value?: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between border-t py-1.5 text-[11px] first:border-t-0"
      style={{ borderColor: "var(--reader-border)" }}
    >
      <span className="inline-flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-[#e0a23c]" />
        {label}
      </span>
      <span className="inline-flex items-center gap-0.5 text-[10px] text-[var(--reader-muted)]">
        {value}
        <ChevronRight />
      </span>
    </button>
  )
}

function CategorySelectRow({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (next: string) => void
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px]">
        <span className="size-1.5 rounded-full bg-[#e0a23c]" />
        {label}
      </span>
      <Select value={value} onValueChange={(next) => onChange(String(next ?? "all"))}>
        <SelectTrigger
          className="h-6 w-32 min-w-0 border bg-transparent px-1.5 font-sans text-[10px] text-[var(--reader-text)] sm:w-36"
          style={{ borderColor: "var(--reader-border)" }}
          aria-label={label}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="z-50 w-40" side="bottom" align="end" alignOffset={0}>
          <SelectItem value="all" className="text-xs">
            全部
          </SelectItem>
          {expressionSceneCategories.map((category) => (
            <SelectItem key={category.value} value={category.value} className="text-xs">
              {category.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function ChevronRight() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path d="m4 2 3 3-3 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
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
        data-reader-theme={prefs.theme}
        style={{ background: "var(--reader-surface)", borderColor: "var(--reader-border)" }}
      >
        <PopoverTitle title="样式设置" />
        <p className="mt-3 text-[10px] text-[var(--reader-muted)]">阅读模式</p>
        <div
          className="mt-1 grid grid-cols-2 gap-0.5 rounded-md p-0.5"
          style={{ background: "var(--reader-surface-2)" }}
        >
          {(["paired", "scroll"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onViewChange(mode === "paired" ? "paired" : "scroll")}
              className={cn(
                "rounded-sm py-1 text-[11px]",
                view === mode && "bg-[var(--reader-accent)] text-white",
              )}
            >
              {mode === "paired" ? "双栏" : "滚动"}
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
        <button
          type="button"
          className="flex w-full items-center justify-between py-1.5 text-[11px]"
        >
          字体
          <span className="inline-flex items-center gap-0.5 font-serif text-[var(--reader-muted)]">
            {prefs.fontFamily.split(",")[0]}
            <ChevronRight />
          </span>
        </button>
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

        <p className="mt-3 text-[10px] font-medium">主题</p>
        <div className="mt-1 flex items-center gap-2 pb-1">
          {(["light", "sepia", "dark"] as ReaderTheme[]).map((theme) => (
            <button
              key={theme}
              type="button"
              aria-label={`主题 ${theme}`}
              onClick={() => onPrefsChange({ theme })}
              className={cn(
                "size-4 rounded-full border",
                prefs.theme === theme && "ring-2 ring-[var(--reader-accent)] ring-offset-1",
              )}
              style={{
                background:
                  theme === "light" ? "#fafaf8" : theme === "sepia" ? "#f0e3c8" : "#241a3a",
                borderColor: "var(--reader-border)",
              }}
            />
          ))}
        </div>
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
