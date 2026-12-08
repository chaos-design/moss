"use client"

import {
  BookOpenCheckIcon,
  EyeIcon,
  EyeOffIcon,
  MessagesSquareIcon,
  PlusIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import { ExpressionText } from "@/components/expression-text"
import { useLearningMemory } from "@/components/learning-memory-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { SceneCategory } from "@/lib/demo-data"
import { expressionKindLabels, expressionSceneCategoryLabels } from "@/lib/expression-library"
import type { ExpressionLibraryItem } from "@/lib/expression-library-schema"
import { createExpressionMemoryItemId } from "@/lib/memory"

/**
 * 地道表达详情 Sheet（issue #12 第 3.5 节）：命中内置词库后原地展示完整注释，
 * 不跳页。注释结构完整可见、不折叠；例句目标表达词级高亮，译文开关紧跟句末。
 * 「加入复习」才复用现有表达学习写入路径；导航与查看是被动行为，不记事件。
 */
export function ReadingExpressionSheet({
  item,
  open,
  onOpenChange,
  sourceSentence,
  sceneCategory,
}: {
  item: ExpressionLibraryItem
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 划词来源句，仅用于展示上下文。 */
  sourceSentence?: string
  /** 从阅读场景带入的场景分类说明，仅用于展示来源上下文。 */
  sceneCategory?: string
}) {
  const router = useRouter()
  const { recordExpressionStudy } = useLearningMemory()
  const [translationOpen, setTranslationOpen] = useState(false)
  const category: SceneCategory = item.sceneCategory

  const addToReview = () => {
    const created = recordExpressionStudy({
      itemId: createExpressionMemoryItemId(item.clientId),
      sceneCategory: item.sceneCategory,
      sceneTitle: expressionSceneCategoryLabels[item.sceneCategory],
      label: item.phrase,
      phrase: item.phrase,
      explanation: item.why,
      example: item.example,
      libraryKind: item.kind,
    })
    if (created) {
      toast.success(`已把「${item.phrase}」加入复习`)
    } else {
      toast.info(`「${item.phrase}」已在复习中`)
    }
  }

  const toConversation = () => {
    router.push("/workspace/conversation")
  }

  const toLibrary = () => {
    router.push("/workspace/expressions")
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-md overflow-y-auto">
        <SheetHeader>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">{expressionKindLabels[item.kind]}</Badge>
            <Badge variant="outline">{expressionSceneCategoryLabels[category]}</Badge>
            {item.source === "imported" ? <Badge>外部导入</Badge> : null}
          </div>
          <SheetTitle className="font-serif text-xl">{item.phrase}</SheetTitle>
          <SheetDescription>{item.meaning}</SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-4 text-sm">
          {item.why ? <FieldBlock label="组合推理">{item.why}</FieldBlock> : null}
          {item.origin ? <FieldBlock label="来源说明">{item.origin}</FieldBlock> : null}
          {item.usage ? <FieldBlock label="使用场景">{item.usage}</FieldBlock> : null}
          {item.memoryTip ? <FieldBlock label="记忆提示">{item.memoryTip}</FieldBlock> : null}

          {item.example ? (
            <div>
              <p className="text-xs font-medium text-foreground">完整例句</p>
              <blockquote className="mt-1 rounded-r-md border-l-2 border-primary/45 bg-muted/40 px-3 py-2 font-serif text-sm">
                <p className="min-w-0">
                  <ExpressionText text={item.example} phrase={item.phrase} />
                  {item.exampleTranslation ? (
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
                {translationOpen && item.exampleTranslation ? (
                  <span className="mt-2 block font-sans text-xs leading-5 text-muted-foreground">
                    {item.exampleTranslation}
                  </span>
                ) : null}
              </blockquote>
            </div>
          ) : null}

          {sourceSentence ? (
            <div className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
              <p className="mb-1 font-medium text-foreground">
                来自本段{sceneCategory ? ` · ${sceneCategory}` : ""}
              </p>
              {sourceSentence}
            </div>
          ) : null}
        </div>

        <SheetFooter className="flex-wrap gap-2">
          <Button type="button" size="sm" onClick={addToReview}>
            <PlusIcon data-icon="inline-start" />
            加入复习
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={toConversation}>
            <MessagesSquareIcon data-icon="inline-start" />
            带入会话
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={toLibrary}>
            <BookOpenCheckIcon data-icon="inline-start" />
            去表达库
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

function FieldBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium text-foreground">{label}</p>
      <p className="mt-1 text-muted-foreground">{children}</p>
    </div>
  )
}
