"use client"

import {
  BookOpenCheckIcon,
  EyeIcon,
  EyeOffIcon,
  MessagesSquareIcon,
  MinusIcon,
  PlusIcon,
  SparklesIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import { ExpressionText } from "@/components/expression-text"
import { useLearningMemory } from "@/components/learning-memory-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { ReadingQuickImportSheet } from "@/features/reading/reading-quick-import"
import { expressionSceneCategoryLabels } from "@/lib/expression-library"
import { createExpressionMemoryItemId } from "@/lib/memory"
import { buildReadingSelection, matchPhraseToLibrary } from "@/lib/reading-selection"
import type { ReadingArticle, ReadingProgress, ReadingSentence } from "@/lib/reading-types"

/** 侧栏解析：随点选展示句子注释、地道表达详情；顶部集中阅读工具（译文 / 字号）；只有加入复习写事件。 */
export function ReadingAnalysisPanel({
  article,
  progress,
  selectedWord,
  sentence,
  fontSize,
  onFontSizeChange,
  onToggleHide,
}: {
  article: ReadingArticle
  progress: ReadingProgress
  selectedWord: string
  sentence: ReadingSentence | null
  fontSize: number
  onFontSizeChange: (updater: (size: number) => number) => void
  onToggleHide: (hide: boolean) => void
}) {
  const router = useRouter()
  const { recordExpressionStudy } = useLearningMemory()
  const [translationOpen, setTranslationOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

  const match = selectedWord ? matchPhraseToLibrary(selectedWord) : null
  const matchedItem = match?.matched ? match.item : null
  const selection = sentence
    ? buildReadingSelection({
        phrase: selectedWord,
        articleKey: article.articleKey,
        paragraphIndex: progress.paragraphIndex,
        sentenceIndex: sentence.index,
        sourceSentence: sentence,
      })
    : null

  function addToReview() {
    if (!matchedItem) {
      return
    }
    const created = recordExpressionStudy({
      itemId: createExpressionMemoryItemId(matchedItem.clientId),
      sceneCategory: matchedItem.sceneCategory,
      sceneTitle: expressionSceneCategoryLabels[matchedItem.sceneCategory],
      label: matchedItem.phrase,
      phrase: matchedItem.phrase,
      explanation: matchedItem.why,
      example: matchedItem.example,
      libraryKind: matchedItem.kind,
    })
    toast[created ? "success" : "info"](
      created ? `已把「${matchedItem.phrase}」加入复习` : `「${matchedItem.phrase}」已在复习中`,
    )
  }

  return (
    <aside className="flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 lg:sticky lg:top-20 lg:max-h-[calc(100svh-7rem)] lg:overflow-y-auto">
      <div>
        <p className="font-mono text-[10px] uppercase text-muted-foreground">Analysis</p>
        <h2 className="mt-1 font-serif text-base font-semibold">逐句解析</h2>
      </div>

      <section className="flex flex-col gap-3 rounded-lg border p-3">
        <p className="text-xs font-medium">阅读工具</p>
        <Field>
          <div className="flex items-center justify-between gap-3">
            <FieldLabel htmlFor="reading-show-translation" className="text-xs">
              显示译文
            </FieldLabel>
            <Switch
              id="reading-show-translation"
              checked={!progress.hideTranslation}
              onCheckedChange={(checked) => onToggleHide(!checked)}
            />
          </div>
          <FieldDescription className="mt-1 text-[11px]">
            关闭后正文只显示英文，先自己读再对照。
          </FieldDescription>
        </Field>
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs">字号</p>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="缩小字号"
              onClick={() => onFontSizeChange((size) => Math.max(16, size - 1))}
            >
              <MinusIcon />
            </Button>
            <span className="w-8 text-center font-mono text-xs tabular-nums">{fontSize}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="放大字号"
              onClick={() => onFontSizeChange((size) => Math.min(26, size + 1))}
            >
              <PlusIcon />
            </Button>
          </div>
        </div>
      </section>

      {sentence ? (
        <div className="flex flex-col gap-3">
          <blockquote className="rounded-r-md border-l-2 border-primary/45 bg-muted/40 px-3 py-2 font-serif text-sm">
            {sentence.english}
          </blockquote>
          {sentence.vocabulary.length > 0 ? (
            <div>
              <p className="text-xs font-medium">词汇 / 短语</p>
              <ul className="mt-1 flex flex-col gap-1">
                {sentence.vocabulary.map((word, index) => (
                  <li key={index} className="text-xs leading-5">
                    <span className="font-medium">{word.text}</span>{" "}
                    <span className="text-muted-foreground">{word.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {sentence.grammarNote ? <InfoRow label="结构">{sentence.grammarNote}</InfoRow> : null}
          {sentence.usageNote ? <InfoRow label="用法">{sentence.usageNote}</InfoRow> : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          点正文中的任意词或高亮词组，这里会显示用法与地道表达注释。
        </p>
      )}

      {selectedWord ? (
        <div className="border-t pt-4">
          <div className="flex items-center gap-2">
            <p className="font-serif text-lg font-semibold">{selectedWord}</p>
            {matchedItem ? (
              <Badge variant="secondary">词库命中</Badge>
            ) : (
              <Badge variant="outline">词库未收录</Badge>
            )}
          </div>

          {matchedItem ? (
            <div className="mt-3 flex flex-col gap-3 text-sm">
              <p className="font-medium">{matchedItem.meaning}</p>
              {matchedItem.why ? <InfoRow label="组合推理">{matchedItem.why}</InfoRow> : null}
              {matchedItem.origin ? <InfoRow label="来源">{matchedItem.origin}</InfoRow> : null}
              {matchedItem.usage ? (
                <InfoRow label="使用场景">{matchedItem.usage}</InfoRow>
              ) : null}
              {matchedItem.memoryTip ? (
                <InfoRow label="记忆提示">{matchedItem.memoryTip}</InfoRow>
              ) : null}
              {matchedItem.example ? (
                <blockquote className="rounded-r-md border-l-2 border-primary/45 bg-muted/40 px-3 py-2 font-serif text-sm">
                  <p>
                    <ExpressionText text={matchedItem.example} phrase={matchedItem.phrase} />
                    {matchedItem.exampleTranslation ? (
                      <button
                        type="button"
                        aria-expanded={translationOpen}
                        className="ml-1 inline-flex items-center gap-0.5 rounded-sm px-1 align-middle font-sans text-[11px] text-muted-foreground hover:text-foreground"
                        onClick={() => setTranslationOpen((current) => !current)}
                      >
                        {translationOpen ? (
                          <EyeOffIcon className="size-3" aria-hidden="true" />
                        ) : (
                          <EyeIcon className="size-3" aria-hidden="true" />
                        )}
                        {translationOpen ? "收起" : "译文"}
                      </button>
                    ) : null}
                  </p>
                  {translationOpen && matchedItem.exampleTranslation ? (
                    <span className="mt-2 block font-sans text-xs text-muted-foreground">
                      {matchedItem.exampleTranslation}
                    </span>
                  ) : null}
                </blockquote>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={addToReview}>
                  <PlusIcon data-icon="inline-start" />
                  加入复习
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => router.push("/workspace/conversation")}
                >
                  <MessagesSquareIcon data-icon="inline-start" />
                  带入会话
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => router.push("/workspace/expressions")}
                >
                  <BookOpenCheckIcon data-icon="inline-start" />
                  去表达库
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              <p className="text-xs text-muted-foreground">
                词库没有收录。可生成候选字段并确认导入个人表达库。
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setImportOpen(true)}
              >
                <SparklesIcon data-icon="inline-start" />
                快速导入表达库
              </Button>
            </div>
          )}
        </div>
      ) : null}

      {selection ? (
        <ReadingQuickImportSheet
          selection={selection}
          open={importOpen}
          onOpenChange={setImportOpen}
        />
      ) : null}
    </aside>
  )
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium">{label}</p>
      <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{children}</p>
    </div>
  )
}
