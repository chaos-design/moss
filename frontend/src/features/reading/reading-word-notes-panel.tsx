"use client"

import {
  Edit2Icon,
  LoaderCircleIcon,
  PlusIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { requestGeneratedExpressions } from "@/features/expressions/expression-generation-client"
import type { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import { normalizeReadingPhrase } from "@/lib/reading-page"
import type { ReadingProgress, ReadingWordNote } from "@/lib/reading-types"
import { MAX_RELATED_PHRASES } from "@/lib/reading-word-notes"
import { cn } from "@/lib/utils"

type WordNotes = ReturnType<typeof useReadingWordNotes>

const syncLabels: Record<WordNotes["syncState"], string> = {
  local: "仅本机",
  syncing: "同步中",
  synced: "已同步",
  degraded: "未同步",
}

export function ReadingWordNotesPanel({
  progress,
  selectedWord,
  selectedParagraphIndex,
  wordNotes,
}: {
  progress: ReadingProgress
  selectedWord: string
  selectedParagraphIndex: number
  wordNotes: WordNotes
}) {
  const [open, setOpen] = useState(false)
  const [phrase, setPhrase] = useState("")
  const [translation, setTranslation] = useState("")
  const [note, setNote] = useState("")
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)

  const normalizedSelected = normalizeReadingPhrase(selectedWord)
  const currentNote = wordNotes.notes.find(
    (item) => item.normalizedPhrase === normalizedSelected,
  )

  // 换词时重置表单，避免上一个词的草稿串词。
  useEffect(() => {
    setPhrase("")
    setTranslation("")
    setNote("")
    setEditingKey(null)
  }, [selectedWord])

  // AI 生成：以所填词组（或当前词）为种子，生成中文含义/用法备注；
  // 用户已填的词组本身不被覆盖，只补齐含义与备注。失败保留手工填写路径。
  async function generateRelated() {
    const seed = phrase.trim() || selectedWord
    if (!seed || generating) {
      return
    }
    setGenerating(true)
    try {
      const items = await requestGeneratedExpressions([seed])
      const generated = items[0]
      if (generated?.phrase) {
        if (!phrase.trim()) {
          setPhrase(generated.phrase)
        }
        setTranslation(generated.meaning ?? "")
        setNote(generated.why ?? "")
        setEditingKey(null)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "AI 生成失败，可手工填写。")
    } finally {
      setGenerating(false)
    }
  }

  function resetForm() {
    setPhrase("")
    setTranslation("")
    setNote("")
    setEditingKey(null)
  }

  function submit() {
    if (!selectedWord) {
      return
    }
    const trimmed = phrase.trim()
    if (!trimmed) {
      toast.error("请先填写相关词组。")
      return
    }
    if (trimmed.length > 120) {
      toast.error("相关词组不能超过 120 个字符。")
      return
    }

    const target =
      currentNote ??
      wordNotes.ensureNote(selectedWord, {
        paragraphIndex: selectedParagraphIndex,
        sentenceIndex: progress.sentenceIndex,
      })

    const duplicate = target.relatedPhrases.some(
      (item) =>
        normalizeReadingPhrase(item.phrase) === normalizeReadingPhrase(trimmed) &&
        normalizeReadingPhrase(item.phrase) !== editingKey,
    )
    if (duplicate) {
      toast.error("这个词组已经补充过了。")
      return
    }

    if (editingKey) {
      const updated: ReadingWordNote = {
        ...target,
        relatedPhrases: target.relatedPhrases.map((item) =>
          normalizeReadingPhrase(item.phrase) === editingKey
            ? {
                ...item,
                phrase: trimmed,
                ...(translation.trim() ? { translation: translation.trim() } : {}),
                ...(note.trim() ? { note: note.trim() } : {}),
              }
            : item,
        ),
        updatedAt: new Date().toISOString(),
      }
      wordNotes.updateNote(updated)
      toast.success("已更新相关词组。")
    } else {
      const result = wordNotes.addPhrase(target, {
        phrase: trimmed,
        ...(translation.trim() ? { translation: translation.trim() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      })
      if (!result.ok) {
        toast.error(
          result.reason === "limit"
            ? `每个词最多补充 ${MAX_RELATED_PHRASES} 个相关词组。`
            : result.reason === "duplicate"
              ? "这个词组已经补充过了。"
              : "请检查词组内容。",
        )
        return
      }
      toast.success("已补充相关词组。")
    }
    resetForm()
  }

  // 浮窗内容：点击按钮后展开，点浮窗外或按 Esc 自动收起。
  function notesBody() {
    return (
      <>
        {currentNote ? (
          <ul className="flex flex-col gap-2">
            {currentNote.relatedPhrases.map((item) => {
              const key = normalizeReadingPhrase(item.phrase)
              return (
                <li
                  key={key}
                  className="flex items-start justify-between gap-2 rounded-md bg-muted/40 px-2 py-1.5"
                >
                  <div className="min-w-0">
                    <p className="break-words font-serif text-sm">{item.phrase}</p>
                    {item.translation ? (
                      <p className="text-xs text-muted-foreground">{item.translation}</p>
                    ) : null}
                    {item.note ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{item.note}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`编辑 ${item.phrase}`}
                      onClick={() => {
                        setEditingKey(key)
                        setPhrase(item.phrase)
                        setTranslation(item.translation ?? "")
                        setNote(item.note ?? "")
                      }}
                    >
                      <Edit2Icon />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`删除 ${item.phrase}`}
                      onClick={() => {
                        wordNotes.removePhrase(currentNote, item.phrase)
                        if (editingKey === key) {
                          resetForm()
                        }
                      }}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">
            还没有词组笔记。填写下面的表单即可为本词建立一条。
          </p>
        )}

        <div className="grid gap-2">
          <div className="grid gap-1.5">
            <Label htmlFor="reading-related-phrase" className="text-xs">
              词组
            </Label>
            <Input
              id="reading-related-phrase"
              value={phrase}
              maxLength={120}
              placeholder="例如：start a conversation"
              className="placeholder:text-xs"
              onChange={(event) => setPhrase(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="reading-related-translation" className="text-xs">
              中文含义
            </Label>
            <Input
              id="reading-related-translation"
              value={translation}
              maxLength={300}
              placeholder="例如：开启对话"
              className="placeholder:text-xs"
              onChange={(event) => setTranslation(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="reading-related-note" className="text-xs">
              用法备注
            </Label>
            <Textarea
              id="reading-related-note"
              value={note}
              maxLength={300}
              rows={2}
              placeholder="可选：语境或搭配限制"
              className="placeholder:text-xs"
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="xs" onClick={submit} disabled={!selectedWord}>
              <PlusIcon data-icon="inline-start" />
              {editingKey ? "更新词组" : "补充词组"}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={generating || (!phrase.trim() && !selectedWord)}
              onClick={() => void generateRelated()}
            >
              {generating ? (
                <LoaderCircleIcon data-icon="inline-start" className="animate-spin" />
              ) : (
                <SparklesIcon data-icon="inline-start" />
              )}
              AI 生成
            </Button>
            {editingKey ? (
              <Button type="button" size="xs" variant="ghost" onClick={resetForm}>
                取消编辑
              </Button>
            ) : null}
            {currentNote ? (
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                aria-label="删除本词笔记"
                title="删除本词笔记"
                onClick={() => {
                  wordNotes.markDeleted(currentNote)
                  resetForm()
                }}
              >
                <Trash2Icon />
              </Button>
            ) : null}
          </div>
        </div>
      </>
    )
  }

  const count = currentNote?.relatedPhrases.length ?? 0

  // 触发入口：正文阅读区底部居中的圆形 icon 按钮；点击展开贴近按钮的浮窗（非弹窗），
  // 点浮窗外 / 按 Esc 自动收起，浮窗右上角 X 也可关闭。
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label="相关词组"
            title="相关词组"
            className={cn(
              "group relative flex size-12 items-center justify-center rounded-full border shadow-lg transition-all duration-300 ease-out hover:scale-105 active:scale-95",
              open
                ? "border-[var(--reader-accent)] bg-primary text-primary-foreground shadow-primary/40"
                : "border-primary/40 bg-background/85 text-foreground ring-1 ring-inset ring-primary/10 backdrop-blur-md hover:border-primary hover:bg-primary hover:text-primary-foreground hover:shadow-primary/30",
            )}
          />
        }
      >
        <SparklesIcon
          className={cn(
            "size-5 transition-transform duration-300 ease-out",
            open ? "scale-110 rotate-180" : "group-hover:rotate-90",
          )}
          aria-hidden="true"
        />
        {count > 0 ? (
          <span
            className={cn(
              "absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full text-[10px] font-semibold shadow-sm",
              open
                ? "bg-primary-foreground text-primary"
                : "bg-primary text-primary-foreground",
            )}
          >
            {count}
          </span>
        ) : null}
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="center"
        sideOffset={10}
        className="reader-root w-[min(360px,calc(100vw-2rem))] gap-3 rounded-lg p-3 text-[var(--reader-text)]"
        style={{ background: "var(--reader-surface)", borderColor: "var(--reader-border)" }}
      >
        <PopoverHeader>
          <div className="flex items-center gap-2">
            <PopoverTitle className="text-sm font-semibold">相关词组</PopoverTitle>
            <Badge
              variant={wordNotes.syncState === "degraded" ? "outline" : "secondary"}
              className="shrink-0 text-[10px]"
            >
              {syncLabels[wordNotes.syncState]}
            </Badge>
            <button
              type="button"
              aria-label="关闭相关词组浮窗"
              title="关闭"
              onClick={() => setOpen(false)}
              className="ml-auto shrink-0 rounded-md p-1 text-[var(--reader-muted)] transition-colors hover:bg-muted hover:text-[var(--reader-text)]"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <PopoverDescription className="text-xs text-[var(--reader-muted)]">
            围绕「{selectedWord || "当前词"}」补充可迁移的表达，不进入复习队列。
          </PopoverDescription>
        </PopoverHeader>

        <div className="flex flex-col gap-3">{notesBody()}</div>
      </PopoverContent>
    </Popover>
  )
}
