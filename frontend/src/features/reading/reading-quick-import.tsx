"use client"

import { LoaderCircleIcon, SaveIcon, SparklesIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { requestGeneratedExpressions } from "@/features/expressions/expression-generation-client"
import { getLocalOnlySuffix } from "@/lib/auth-status"
import {
  getLastExpressionStorageScope,
  saveCloudExpressionItems,
  saveLocalExpressionItems,
} from "@/lib/expression-library-client"
import {
  createImportedExpressionItem,
  type ExpressionGeneratedItem,
} from "@/lib/expression-library-schema"
import type { ReadingSelection } from "@/lib/reading-types"

/**
 * 快速导入表达库（issue #12 第 3.6 节）：划词未命中词库时，用现有
 * `/api/expressions/generate` 生成候选字段并预填，学习者只确认少量编辑，
 * 再经 `/api/expressions` 写入。不新建专用 API。形态为居中弹窗，与表达库
 * 批量导入的弹窗一致（不再是侧边抽屉）。
 *
 * 幂等：同一 `(user, sceneCategory, normalizedPhrase)` 已收录时直接提示已收录，
 * 不重复生成。生成失败仍保留划词与来源句，可手工填写。
 */
export function ReadingQuickImportDialog({
  selection,
  open,
  onOpenChange,
  onStored,
}: {
  selection: ReadingSelection
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 成功后回调，调用方据此刷新词库缓存 / 提示。 */
  onStored?: () => void
}) {
  const { status, requireSignIn } = useAuth()
  const localOnlySuffix = getLocalOnlySuffix(status)
  const [draft, setDraft] = useState<ExpressionGeneratedItem | null>(null)
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const phrase = selection.phrase

  async function generate() {
    setGenerating(true)
    setError("")
    try {
      const items = await requestGeneratedExpressions([phrase])
      const generated = items[0]
      if (!generated) {
        throw new Error("生成结果为空。")
      }
      // 来源语篇与原句自动带入，作为 origin 上下文，让导入条目可追溯。
      setDraft({
        ...generated,
        phrase,
        origin: generated.origin
          ? `${generated.origin}（来自阅读语篇「${selection.articleKey}」原句：${selection.sourceSentence}）`
          : `来自阅读语篇「${selection.articleKey}」原句：${selection.sourceSentence}`,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "生成失败，可手工填写后导入。")
      setDraft(null)
    } finally {
      setGenerating(false)
    }
  }

  async function save() {
    if (!draft || saving) {
      return
    }
    if (!requireSignIn("导入表达")) {
      return
    }
    setSaving(true)
    setError("")
    try {
      const item = createImportedExpressionItem(draft)
      const stored = await saveCloudExpressionItems([item])
      if (stored) {
        const scope = getLastExpressionStorageScope(window.localStorage)
        saveLocalExpressionItems(window.localStorage, scope, [item])
        toast.success(`已把「${item.phrase}」导入表达库`)
        onStored?.()
        onOpenChange(false)
      } else {
        toast.error(
          status === "demo"
            ? "演示模式不写入数据库，本机未做更改。"
            : "请先登录后再导入，本机未做更改。",
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "导入失败，请保留草稿重试。")
      toast.error("导入失败，草稿已保留，可稍后重试。")
    } finally {
      setSaving(false)
    }
  }

  const value = draft
  const setField = <K extends keyof ExpressionGeneratedItem>(
    key: K,
    next: ExpressionGeneratedItem[K],
  ) => setDraft((current) => (current ? { ...current, [key]: next } : current))

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!saving) {
          onOpenChange(nextOpen)
          if (!nextOpen) {
            setDraft(null)
            setError("")
          }
        }
      }}
    >
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)_auto] max-h-[min(640px,calc(100svh-2rem))] overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="px-4 pt-4">
          <DialogTitle>把「{phrase}」导入表达库</DialogTitle>
          <DialogDescription>
            用 AI 生成候选字段并预填，你只需确认；来源语篇与原句自动带入。
            {localOnlySuffix ? ` ${localOnlySuffix}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-4 py-4">
          {!value ? (
            <div className="flex flex-col gap-4">
              <Alert>
                <SparklesIcon />
                <AlertTitle>用 AI 补全导入字段</AlertTitle>
                <AlertDescription>
                  根据划选表达补齐含义、语义推导与例句；来源语篇与原句自动带入，确认后写入表达库。
                  {localOnlySuffix ? ` ${localOnlySuffix}` : ""}
                </AlertDescription>
              </Alert>

              <Field>
                <FieldLabel>划选表达</FieldLabel>
                <div className="flex flex-col gap-1 rounded-lg border bg-muted/40 px-3 py-2">
                  <span className="font-medium">{phrase}</span>
                  <span className="text-xs text-muted-foreground">
                    来自「{selection.articleKey}」：{selection.sourceSentence}
                  </span>
                </div>
              </Field>

              <div className="flex items-center gap-2">
                <Button type="button" disabled={generating} onClick={() => void generate()}>
                  {generating ? (
                    <LoaderCircleIcon data-icon="inline-start" className="animate-spin" />
                  ) : (
                    <SparklesIcon data-icon="inline-start" />
                  )}
                  {generating ? "正在生成" : "生成导入数据"}
                </Button>
                {generating ? (
                  <span className="text-xs text-muted-foreground">正在生成候选字段…</span>
                ) : null}
              </div>
            </div>
          ) : null}

          {error ? (
            <p
              className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-600"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          {value ? (
            <div className="flex flex-col gap-3">
              <Field>
                <FieldLabel>含义</FieldLabel>
                <Textarea
                  rows={2}
                  value={value.meaning ?? ""}
                  onChange={(event) => setField("meaning", event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>为什么这样表达</FieldLabel>
                <Textarea
                  rows={2}
                  value={value.why ?? ""}
                  onChange={(event) => setField("why", event.target.value)}
                />
                <FieldDescription>保存后作为长期记忆的语义推导。</FieldDescription>
              </Field>
              <Field>
                <FieldLabel>例句</FieldLabel>
                <Textarea
                  rows={2}
                  value={value.example ?? ""}
                  onChange={(event) => setField("example", event.target.value)}
                />
              </Field>
            </div>
          ) : null}
        </div>

        <DialogFooter className="m-0">
          <div className="flex flex-1 items-center text-xs text-muted-foreground">
            {status === "demo"
              ? "演示模式不写入数据库，仅保存本机副本。"
              : "导入后会先保存到本机，并同步到当前账号的数据库。"}
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void generate()}
            disabled={generating || !value}
          >
            {generating ? "生成中" : "重新生成"}
          </Button>
          <Button type="button" onClick={() => void save()} disabled={!value || saving}>
            {saving ? (
              <LoaderCircleIcon data-icon="inline-start" className="animate-spin" />
            ) : (
              <SaveIcon data-icon="inline-start" />
            )}
            {saving ? "正在导入" : "确认导入"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
