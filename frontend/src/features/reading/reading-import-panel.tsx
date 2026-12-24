"use client"

import {
  BracesIcon,
  CheckIcon,
  FileSpreadsheetIcon,
  FileUpIcon,
  LoaderCircleIcon,
  RotateCcwIcon,
  SparklesIcon,
} from "lucide-react"
import { useMemo, useState } from "react"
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
            {/* 步骤指示：填入信息 → 生成预览 → 确认导入 */}
            <ol className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <StepIndicator index={1} label="填入信息" active />
              <StepIndicator
                index={2}
                label="生成预览"
                active={Boolean(generated)}
                done={Boolean(generated)}
              />
              <StepIndicator
                index={3}
                label="确认导入"
                active={Boolean(generated)}
                done={false}
              />
            </ol>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={aiInput === "url" ? "default" : "outline"}
                size="sm"
                onClick={() => setAiInput("url")}
              >
                粘贴链接
              </Button>
              <Button
                type="button"
                variant={aiInput === "topic" ? "default" : "outline"}
                size="sm"
                onClick={() => setAiInput("topic")}
              >
                输入主题
              </Button>
            </div>

            {aiInput === "url" ? (
              <div className="flex flex-col gap-2">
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
                <p className="text-xs text-muted-foreground">
                  将按链接主题生成语篇，并自动标记为外部来源、保留链接出处。
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <label className="text-xs font-medium" htmlFor="reading-ai-topic">
                  主题
                </label>
                <Input
                  id="reading-ai-topic"
                  placeholder="例如：在咖啡店点单 / 向邻居借东西 / 医院挂号"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium">难度</span>
                <Select
                  value={level}
                  onValueChange={(value) => setLevel(value ?? "auto")}
                  items={levels}
                >
                  <SelectTrigger
                    id="reading-ai-level"
                    className="h-8 w-24"
                    aria-label="选择等级"
                  >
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
              <div className="flex items-center gap-2">
                <span className="font-medium">场景</span>
                <Select
                  value={category}
                  onValueChange={(value) => setCategory(value ?? "auto")}
                  items={categories}
                >
                  <SelectTrigger
                    id="reading-ai-category"
                    className="h-8 w-28"
                    aria-label="选择场景"
                  >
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

            <Button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={busy || (aiInput === "url" ? !aiUrl.trim() : !topic.trim())}
            >
              {busy ? (
                <LoaderCircleIcon data-icon="inline-start" className="animate-spin" />
              ) : (
                <SparklesIcon data-icon="inline-start" />
              )}
              {busy ? "正在生成语篇（约 10–30 秒）" : "生成语篇"}
            </Button>

            {busy ? (
              <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 px-3 py-4 text-xs text-muted-foreground">
                <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
                {aiInput === "url"
                  ? "正在按链接主题生成语篇，生成后会自动展开预览。"
                  : `正在按「${topic.trim()}」生成语篇，难度与场景由 AI 自选，生成后会自动展开预览。`}
              </div>
            ) : null}

            {generated ? (
              <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-serif text-sm font-semibold">{generated.title}</p>
                  <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
                    生成预览
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {generated.cefrLevel} · {generated.category} · {generated.paragraphs.length}{" "}
                  段 · 约 {generated.estimatedMinutes} 分钟读
                </p>
                <blockquote className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-md bg-card px-3 py-2 font-serif text-xs leading-5">
                  {generated.paragraphs
                    .slice(0, 2)
                    .map((paragraph) => paragraph.sentences.map((s) => s.english).join(" "))
                    .join("\n\n")}
                </blockquote>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground">
                    不满意可重新生成或改参数；满意就点「确认导入」。
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      setGenerated(null)
                    }}
                  >
                    <RotateCcwIcon data-icon="inline-start" />
                    重新输入
                  </Button>
                </div>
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
