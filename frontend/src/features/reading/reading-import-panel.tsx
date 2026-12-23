"use client"

import {
  BracesIcon,
  FileSpreadsheetIcon,
  FileUpIcon,
  LoaderCircleIcon,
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

type ImportMode = "file" | "json" | "ai"

const levels = ["A1", "A2", "B1", "B2", "C1", "C2"]
const categories = ["生活", "职场", "旅行", "校园", "社交", "健康", "通用"]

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
  const [level, setLevel] = useState("B1")
  const [category, setCategory] = useState("生活")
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
    setLevel("B1")
    setCategory("生活")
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
                  onValueChange={(value) => setLevel(value ?? "B1")}
                  items={levels.map((value) => ({ value, label: value }))}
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
                      {levels.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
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
                  onValueChange={(value) => setCategory(value ?? "生活")}
                  items={categories.map((value) => ({ value, label: value }))}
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
                      {categories.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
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
                  ? `正在按链接主题生成 ${level} 难度语篇，生成后会自动展开预览。`
                  : `正在按「${topic.trim()}」生成 ${level} 难度语篇，生成后会自动展开预览。`}
              </div>
            ) : null}

            {generated ? (
              <div className="flex flex-col gap-2 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{generated.title}</p>
                  <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
                    已生成
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {generated.cefrLevel} · {generated.category} · {generated.paragraphs.length}{" "}
                  段 · 约 {generated.estimatedMinutes} 分钟读
                </p>
                <blockquote className="max-h-28 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/40 px-3 py-2 font-serif text-xs leading-5">
                  {generated.paragraphs
                    .slice(0, 2)
                    .map((paragraph) => paragraph.sentences.map((s) => s.english).join(" "))
                    .join("\n\n")}
                </blockquote>
                <p className="text-[11px] text-muted-foreground">
                  不满意可以换个主题重新生成；满意就直接点下方「确认导入」。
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
