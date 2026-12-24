"use client"

import {
  BracesIcon,
  CheckIcon,
  FileSpreadsheetIcon,
  FileUpIcon,
  LinkIcon,
  LoaderCircleIcon,
  RotateCcwIcon,
  SparklesIcon,
  TypeIcon,
} from "lucide-react"
import { type ComponentType, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { requestGeneratedReadingArticle } from "@/lib/reading-client"
import { parseReadingImport, splitIntoParagraphs } from "@/lib/reading-import"
import type { ReadingArticle } from "@/lib/reading-types"
import { cn } from "@/lib/utils"

type ImportMode = "file" | "json" | "ai"

const levels = [
  { value: "auto", label: "AI 自选" },
  { value: "A1", label: "A1" },
  { value: "A2", label: "A2" },
  { value: "B1", label: "B1" },
  { value: "B2", label: "B2" },
  { value: "C1", label: "C1" },
  { value: "C2", label: "C2" },
]
const categories = [
  { value: "auto", label: "AI 自选" },
  { value: "生活", label: "生活" },
  { value: "职场", label: "职场" },
  { value: "旅行", label: "旅行" },
  { value: "校园", label: "校园" },
  { value: "社交", label: "社交" },
  { value: "健康", label: "健康" },
  { value: "通用", label: "通用" },
]

/**
 * 语篇导入面板：上传文本、JSON/CSV 批量预检、AI 生成三种方式。
 * 所有方式都先预检并展示摘要，确认后才写入；草稿不会被当成已导入。
 */
export function ReadingImportPanel({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImport: (articles: ReadingArticle[]) => Promise<boolean>
}) {
  const [mode, setMode] = useState<ImportMode>("file")
  const [fileArticle, setFileArticle] = useState<ReadingArticle | null>(null)
  const [fileName, setFileName] = useState("")
  const [jsonContent, setJsonContent] = useState("")
  const [topic, setTopic] = useState("")
  const [aiInput, setAiInput] = useState<"url" | "topic">("topic")
  const [aiUrl, setAiUrl] = useState("")
  const [level, setLevel] = useState("auto")
  const [category, setCategory] = useState("auto")
  const [aiStep, setAiStep] = useState<1 | 2 | 3>(1)
  const [generated, setGenerated] = useState<ReadingArticle | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const batchPreview = useMemo(
    () => (jsonContent.trim() ? parseReadingImport(jsonContent, fileName) : null),
    [jsonContent, fileName],
  )

  const pendingArticles: ReadingArticle[] =
    mode === "file"
      ? fileArticle
        ? [fileArticle]
        : []
      : mode === "json"
        ? (batchPreview?.items ?? [])
        : generated
          ? [generated]
          : []

  const effectiveArticles = pendingArticles

  function reset() {
    setMode("file")
    setFileArticle(null)
    setFileName("")
    setJsonContent("")
    setTopic("")
    setAiInput("topic")
    setAiUrl("")
    setLevel("auto")
    setCategory("auto")
    setAiStep(1)
    setGenerated(null)
    setError("")
  }

  async function handleFile(file: File | undefined) {
    setError("")
    setFileArticle(null)
    setFileName("")
    if (!file) {
      return
    }
    if (file.size > 3_000_000) {
      setError("文件不能超过 3 MB。")
      return
    }
    setFileName(file.name)
    const text = await file.text()
    if (file.name.toLowerCase().endsWith(".json")) {
      const result = parseReadingImport(text, file.name)
      if (result.issues.length > 0) {
        setError(result.issues[0].message)
        return
      }
      setFileArticle(result.items[0] ?? null)
      return
    }
    const preview = splitIntoParagraphs(text)
    if (preview.paragraphs.length === 0) {
      setError("文件里没有可解析的正文段落。")
      return
    }
    setFileArticle({
      articleKey: `imported-${Date.now()}`,
      title: file.name.replace(/\.[^.]+$/, ""),
      source: "imported",
      cefrLevel: "B1",
      category: "通用",
      tags: ["文件导入"],
      paragraphs: preview.paragraphs,
      estimatedMinutes: preview.estimatedMinutes,
    })
  }

  async function handleGenerate() {
    if (aiInput === "url") {
      if (!aiUrl.trim()) {
        setError("请先粘贴文章链接。")
        return
      }
    } else if (!topic.trim()) {
      setError("请先输入语篇主题。")
      return
    }
    setBusy(true)
    setError("")
    try {
      const article = await requestGeneratedReadingArticle({
        topic: (aiInput === "url" ? aiUrl.trim() : topic).slice(0, 120),
        cefrLevel: level,
        category,
      })
      setGenerated(
        aiInput === "url"
          ? {
              ...article,
              source: "external" as const,
              sourceUrl: aiUrl.trim(),
              ...(aiUrl.match(/^https?:\/\/[^/]+/)?.[0]
                ? { sourceLabel: new URL(aiUrl.trim()).hostname.replace(/^www\./, "") }
                : {}),
            }
          : article,
      )
      // 生成成功 → 进入预览/确认步（第 3 步展示预览摘要与确认）。
      setAiStep(3)
    } catch (err) {
      setGenerated(null)
      setError(err instanceof Error ? err.message : "语篇生成失败，请稍后重试。")
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirm() {
    if (effectiveArticles.length === 0 || busy) {
      return
    }
    setBusy(true)
    try {
      if (await onImport(effectiveArticles)) {
        onOpenChange(false)
        reset()
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!busy) {
          onOpenChange(nextOpen)
          if (!nextOpen) {
            reset()
          }
        }
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>导入语篇</DialogTitle>
          <DialogDescription>
            上传文本、批量导入结构化数据，或用 AI 生成语篇。
          </DialogDescription>
        </DialogHeader>

        <Tabs value={mode} onValueChange={(value) => setMode(value as ImportMode)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="file">
              <FileUpIcon data-icon="inline-start" />
              上传文件
            </TabsTrigger>
            <TabsTrigger value="json">
              <BracesIcon data-icon="inline-start" />
              JSON / CSV
            </TabsTrigger>
            <TabsTrigger value="ai">
              <SparklesIcon data-icon="inline-start" />
              AI 生成
            </TabsTrigger>
          </TabsList>

          <TabsContent value="file" className="mt-4 flex flex-col gap-3">
            <Input
              type="file"
              accept=".txt,.md,.json,text/plain,application/json"
              aria-label="选择语篇文件"
              disabled={busy}
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            <p className="text-xs text-muted-foreground">
              支持 .txt / .md 正文与 .json 语篇，单文件最大 3 MB。
            </p>
            {fileArticle ? <Preview article={fileArticle} /> : null}
          </TabsContent>

          <TabsContent value="json" className="mt-4 flex flex-col gap-3">
            <Textarea
              rows={8}
              value={jsonContent}
              onChange={(event) => setJsonContent(event.target.value)}
              placeholder='[{ "articleKey": "my-article", "title": "My article", "cefrLevel": "B1", "category": "生活", "tags": [], "paragraphs": [...] }]'
            />
            {batchPreview ? (
              <div className="flex flex-wrap gap-2 text-xs">
                <span>有效 {batchPreview.items.length} 篇</span>
                <span>问题 {batchPreview.issues.length} 条</span>
              </div>
            ) : null}
            {batchPreview?.issues.length ? (
              <div className="max-h-24 overflow-y-auto rounded-lg border border-destructive/40 px-3 py-2 text-xs text-destructive">
                {batchPreview.issues.slice(0, 10).map((issue, index) => (
                  <p key={index}>
                    第 {issue.row} 条：{issue.message}
                  </p>
                ))}
              </div>
            ) : null}
          </TabsContent>

          <TabsContent value="ai" className="mt-4 flex flex-col gap-4">
            {/* 步骤指示：填入信息 → 生成语篇 → 确认导入 */}
            <ol className="flex items-center gap-4 text-[11px] text-muted-foreground">
              <StepIndicator
                index={1}
                label="填入信息"
                active={aiStep === 1}
                done={aiStep > 1}
              />
              <StepIndicator
                index={2}
                label="生成语篇"
                active={aiStep === 2}
                done={aiStep === 3}
              />
              <StepIndicator index={3} label="确认导入" active={aiStep === 3} />
            </ol>

            {aiStep === 1 ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <p className="text-xs font-medium">导入方式</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <AiMethodOption
                      icon={LinkIcon}
                      title="粘贴链接"
                      description="从在线文章生成，自动保留来源出处"
                      active={aiInput === "url"}
                      onClick={() => setAiInput("url")}
                    />
                    <AiMethodOption
                      icon={TypeIcon}
                      title="输入主题"
                      description="AI 按主题写一篇双语阅读语篇"
                      active={aiInput === "topic"}
                      onClick={() => setAiInput("topic")}
                    />
                  </div>
                </div>

                {aiInput === "url" ? (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium" htmlFor="reading-ai-url">
                      文章链接
                    </label>
                    <Input
                      id="reading-ai-url"
                      type="url"
                      placeholder="https://www.bbc.com/..."
                      value={aiUrl}
                      onChange={(event) => setAiUrl(event.target.value)}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium" htmlFor="reading-ai-topic">
                      语篇主题
                    </label>
                    <Input
                      id="reading-ai-topic"
                      placeholder="例如：在咖啡店点单 / 向邻居借东西 / 医院挂号"
                      value={topic}
                      onChange={(event) => setTopic(event.target.value)}
                    />
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <p className="text-xs font-medium">难度与场景</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label
                        className="text-[11px] text-muted-foreground"
                        htmlFor="reading-ai-level"
                      >
                        难度
                      </label>
                      <Select
                        value={level}
                        onValueChange={(value) => setLevel(value ?? "auto")}
                        items={levels}
                      >
                        <SelectTrigger id="reading-ai-level" aria-label="选择等级">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {levels.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        className="text-[11px] text-muted-foreground"
                        htmlFor="reading-ai-category"
                      >
                        场景
                      </label>
                      <Select
                        value={category}
                        onValueChange={(value) => setCategory(value ?? "auto")}
                        items={categories}
                      >
                        <SelectTrigger id="reading-ai-category" aria-label="选择场景">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {categories.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {aiStep === 2 ? (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-muted-foreground">
                  {aiInput === "url"
                    ? `将按链接「${aiUrl.trim()}」生成语篇。`
                    : `将按主题「${topic.trim()}」生成语篇。`}
                  难度与场景：
                  {level === "auto" ? "AI 自选" : level} /{" "}
                  {category === "auto" ? "AI 自选" : category}
                </p>
                {busy ? (
                  <div className="flex flex-col items-center gap-2 rounded-lg border bg-muted/30 px-3 py-8 text-xs text-muted-foreground">
                    <LoaderCircleIcon className="size-5 animate-spin" aria-hidden="true" />
                    正在生成语篇（约 10–30 秒）…
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    点「开始生成」后，语篇会在这里展示预览。
                  </p>
                )}
              </div>
            ) : null}

            {aiStep === 3 && generated ? (
              <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-serif text-sm font-semibold">{generated.title}</p>
                  <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
                    生成完成
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {generated.cefrLevel} · {generated.category} · {generated.paragraphs.length}{" "}
                  段 · 约 {generated.estimatedMinutes} 分钟读
                  {generated.sourceLabel ? ` · 来源 ${generated.sourceLabel}` : ""}
                </p>
                <blockquote className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md bg-card px-3 py-2 font-serif text-xs leading-5">
                  {generated.paragraphs
                    .map((paragraph) => paragraph.sentences.map((s) => s.english).join(" "))
                    .join("\n\n")}
                </blockquote>
                <p className="text-[11px] text-muted-foreground">
                  确认无误后点「确认导入」；不满意可回到第 1 步改参数重新生成。
                </p>
              </div>
            ) : null}
          </TabsContent>
        </Tabs>

        {error ? (
          <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-600">
            {error}
          </p>
        ) : null}

        <DialogFooter className="gap-2">
          {mode === "ai" && aiStep === 1 ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={busy}
              >
                取消
              </Button>
              <Button
                type="button"
                onClick={() => {
                  if (aiInput === "url" && !aiUrl.trim()) {
                    setError("请先粘贴文章链接。")
                    return
                  }
                  if (aiInput === "topic" && !topic.trim()) {
                    setError("请先输入语篇主题。")
                    return
                  }
                  setError("")
                  setAiStep(2)
                }}
              >
                下一步：生成语篇
                <SparklesIcon data-icon="inline-end" />
              </Button>
            </>
          ) : mode === "ai" && aiStep === 2 ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setAiStep(1)}
              >
                <RotateCcwIcon data-icon="inline-start" />
                上一步
              </Button>
              <Button type="button" onClick={() => void handleGenerate()} disabled={busy}>
                {busy ? (
                  <LoaderCircleIcon data-icon="inline-start" className="animate-spin" />
                ) : (
                  <SparklesIcon data-icon="inline-start" />
                )}
                {busy ? "正在生成语篇（约 10–30 秒）" : "开始生成"}
              </Button>
            </>
          ) : mode === "ai" && aiStep === 3 ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setGenerated(null)
                  setAiStep(1)
                }}
              >
                <RotateCcwIcon data-icon="inline-start" />
                重新输入
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setGenerated(null)
                  void handleGenerate()
                }}
              >
                <LoaderCircleIcon
                  data-icon="inline-start"
                  className={busy ? "animate-spin" : "opacity-0"}
                />
                重新生成
              </Button>
              <Button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={effectiveArticles.length === 0 || busy}
              >
                <CheckIcon data-icon="inline-start" />
                确认导入
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={busy}
              >
                取消
              </Button>
              <Button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={effectiveArticles.length === 0 || busy}
              >
                {busy ? (
                  <LoaderCircleIcon data-icon="inline-start" className="animate-spin" />
                ) : (
                  <FileSpreadsheetIcon data-icon="inline-start" />
                )}
                确认导入 {effectiveArticles.length > 0 ? effectiveArticles.length : ""}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Preview({ article }: { article: ReadingArticle }) {
  return (
    <div className="rounded-lg border px-3 py-2 text-xs">
      <p className="font-medium">{article.title}</p>
      <p className="mt-1 text-muted-foreground">
        {article.cefrLevel} · {article.category} · {article.paragraphs.length} 段 · 约{" "}
        {article.estimatedMinutes} 分钟
        {article.sourceLabel ? ` · 来源 ${article.sourceLabel}` : ""}
      </p>
    </div>
  )
}

function AiMethodOption({
  icon: Icon,
  title,
  description,
  active,
  onClick,
}: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>
  title: string
  description: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex flex-col gap-1 rounded-lg border p-3 text-left transition-colors",
        active
          ? "border-primary bg-primary/5"
          : "border-border bg-card hover:border-primary/40",
      )}
    >
      <span className="flex items-center gap-1.5 text-sm font-medium">
        <Icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground")} />
        {title}
      </span>
      <span className="text-[11px] leading-4 text-muted-foreground">{description}</span>
    </button>
  )
}

function StepIndicator({
  index,
  label,
  active,
  done = false,
}: {
  index: number
  label: string
  active: boolean
  done?: boolean
}) {
  return (
    <li className="flex items-center gap-1.5">
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium",
          done
            ? "bg-emerald-500/15 text-emerald-600"
            : active
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground",
        )}
      >
        {done ? <CheckIcon className="size-3" aria-hidden="true" /> : index}
      </span>
      <span className={cn(!active && !done && "text-muted-foreground/70")}>{label}</span>
    </li>
  )
}
