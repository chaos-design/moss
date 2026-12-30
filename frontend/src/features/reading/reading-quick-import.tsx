"use client"

import { LoaderCircleIcon, PlusIcon, SaveIcon, SparklesIcon, XIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { requestGeneratedExpressions } from "@/features/expressions/expression-generation-client"
import type { SceneCategory } from "@/lib/demo-data"
import {
  getLastExpressionStorageScope,
  saveCloudExpressionItems,
  saveLocalExpressionItems,
} from "@/lib/expression-library-client"
import {
  createImportedExpressionItem,
  type ExpressionExample,
  type ExpressionGeneratedItem,
  type ExpressionKind,
  expressionKindLabels,
  expressionSceneCategories,
} from "@/lib/expression-library-schema"
import type { IdiomaticExpressionContext } from "@/lib/idiomatic-expressions"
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
  autoGenerate = false,
}: {
  selection: ReadingSelection
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 成功后回调，调用方据此刷新词库缓存 / 提示。 */
  onStored?: () => void
  /** 打开后自动跑一次 AI 生成（推荐词组入口：点击即生成，人工确认再提交）。 */
  autoGenerate?: boolean
}) {
  const { status, requireSignIn } = useAuth()
  const [draft, setDraft] = useState<ExpressionGeneratedItem | null>(null)
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const phrase = selection.phrase

  // 自动 AI 生成：推荐词组入口打开弹窗即生成完整数据，生成后仍需人工确认再提交。
  useEffect(() => {
    if (autoGenerate && open && !draft) {
      void generate()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGenerate, open, phrase])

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

  const contextOptions: Array<{ label: string; value: IdiomaticExpressionContext }> = [
    { label: "日常", value: "日常" },
    { label: "职场", value: "职场" },
    { label: "通用", value: "通用" },
  ]
  const kindOptions = Object.entries(expressionKindLabels).map(([value, label]) => ({
    label,
    value: value as ExpressionKind,
  }))

  function updateExample(index: number, patch: Partial<ExpressionExample>) {
    if (!value?.examples) {
      return
    }
    const next = value.examples.map((entry, i) =>
      i === index ? { ...entry, ...patch } : entry,
    )
    setField("examples", next)
  }
  function addExample() {
    setField("examples", [...(value?.examples ?? []), { text: "", translation: "" }])
  }
  function removeExample(index: number) {
    if (!value?.examples) {
      return
    }
    setField(
      "examples",
      value.examples.filter((_, i) => i !== index),
    )
  }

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
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)_auto] max-h-[min(820px,calc(100svh-2rem))] overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b px-5 py-3.5">
          <DialogTitle className="text-base">把「{phrase}」导入表达库</DialogTitle>
          <DialogDescription className="text-xs">
            确认字段后作为长期记忆保存；来源语篇与原句已自动带入。
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 py-4">
          {!value ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5 rounded-lg border bg-muted/40 px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">来源句</p>
                <p className="text-sm font-medium">{phrase}</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  来自「{selection.articleKey}」：{selection.sourceSentence}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={generating}
                  onClick={() => void generate()}
                >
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
            <div className="flex flex-col gap-4">
              {/* 分类：三个下拉单行并排，语境与类型一眼可辨 */}
              <section className="flex flex-col gap-2">
                <p className="border-l-2 border-primary pl-2 text-xs font-semibold text-foreground">
                  分类
                </p>
                <FieldGroup className="grid gap-3 sm:grid-cols-3">
                  <Field>
                    <FieldLabel>场景分类</FieldLabel>
                    <Select
                      items={expressionSceneCategories}
                      value={value.sceneCategory}
                      onValueChange={(next) =>
                        next && setField("sceneCategory", next as SceneCategory)
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {expressionSceneCategories.map((category) => (
                            <SelectItem key={category.value} value={category.value}>
                              {category.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel>使用语境</FieldLabel>
                    <Select
                      items={contextOptions}
                      value={value.context}
                      onValueChange={(next) =>
                        next && setField("context", next as IdiomaticExpressionContext)
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {contextOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel>表达类型</FieldLabel>
                    <Select
                      items={kindOptions}
                      value={value.kind}
                      onValueChange={(next) => next && setField("kind", next as ExpressionKind)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {kindOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                </FieldGroup>
              </section>

              {/* 语义：含义与推导并排，推导说明作为注脚 */}
              <section className="flex flex-col gap-2">
                <p className="border-l-2 border-primary pl-2 text-xs font-semibold text-foreground">
                  语义
                </p>
                <FieldGroup className="grid gap-3 sm:grid-cols-2">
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
                </FieldGroup>
              </section>

              {/* 例句：主例句与译文并排 */}
              <section className="flex flex-col gap-2">
                <p className="border-l-2 border-primary pl-2 text-xs font-semibold text-foreground">
                  例句
                </p>
                <FieldGroup className="grid gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>英文例句</FieldLabel>
                    <Textarea
                      rows={2}
                      value={value.example ?? ""}
                      onChange={(event) => setField("example", event.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>例句译文</FieldLabel>
                    <Textarea
                      rows={2}
                      value={value.exampleTranslation ?? ""}
                      placeholder="可选：填写后词库会为例句提供译文展开"
                      onChange={(event) => setField("exampleTranslation", event.target.value)}
                    />
                  </Field>
                </FieldGroup>
              </section>

              {/* 用法与记忆：可选补充并排 */}
              <section className="flex flex-col gap-2">
                <p className="border-l-2 border-primary pl-2 text-xs font-semibold text-foreground">
                  用法与记忆
                </p>
                <FieldGroup className="grid gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>用法</FieldLabel>
                    <Textarea
                      rows={2}
                      value={value.usage ?? ""}
                      placeholder="可选：句法位置、常见搭配与语域"
                      onChange={(event) => setField("usage", event.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>记忆提示</FieldLabel>
                    <Textarea
                      rows={2}
                      value={value.memoryTip ?? ""}
                      placeholder="可选：画面、对比或易错点"
                      onChange={(event) => setField("memoryTip", event.target.value)}
                    />
                  </Field>
                </FieldGroup>
              </section>

              {/* 来源：整行，带自动带入说明 */}
              <section className="flex flex-col gap-2">
                <p className="border-l-2 border-primary pl-2 text-xs font-semibold text-foreground">
                  来源
                </p>
                <Field>
                  <FieldLabel>来源说明</FieldLabel>
                  <Textarea
                    rows={2}
                    value={value.origin ?? ""}
                    onChange={(event) => setField("origin", event.target.value)}
                  />
                  <FieldDescription>
                    来源语篇与原句已自动带入，可继续补充词源。
                  </FieldDescription>
                </Field>
              </section>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-foreground">拓展例句</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={(value.examples?.length ?? 0) >= 4}
                    onClick={addExample}
                  >
                    <PlusIcon data-icon="inline-start" />
                    添加
                  </Button>
                </div>
                {(value.examples ?? []).map((entry, index) => (
                  <div
                    key={index}
                    className="grid min-w-0 gap-2 rounded-lg border bg-muted/30 p-2 sm:grid-cols-[1fr_auto]"
                  >
                    <div className="flex min-w-0 flex-col gap-2">
                      <Input
                        aria-label={`拓展例句 ${index + 1}`}
                        placeholder="英文例句"
                        value={entry.text}
                        onChange={(event) => updateExample(index, { text: event.target.value })}
                      />
                      <Input
                        aria-label={`拓展例句 ${index + 1} 译文`}
                        placeholder="中文译文（可选）"
                        value={entry.translation ?? ""}
                        onChange={(event) =>
                          updateExample(index, { translation: event.target.value })
                        }
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`删除拓展例句 ${index + 1}`}
                      onClick={() => removeExample(index)}
                    >
                      <XIcon />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <DialogFooter className="m-0 border-t px-5 py-3">
          <div className="flex flex-1 items-center text-[11px] text-muted-foreground">
            {status === "demo"
              ? "演示模式不写入数据库，仅保存本机副本。"
              : "导入后会先保存到本机，并同步到当前账号的数据库。"}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void generate()}
            disabled={generating || !value}
          >
            {generating ? "生成中" : "重新生成"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void save()}
            disabled={!value || saving}
          >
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
