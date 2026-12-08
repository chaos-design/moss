"use client"

import { BookOpenCheckIcon, ImportIcon, PlusIcon, XIcon } from "lucide-react"
import { useState } from "react"
import { useLearningMemory } from "@/components/learning-memory-provider"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ReadingExpressionSheet } from "@/features/reading/reading-expression-sheet"
import { ReadingQuickImportSheet } from "@/features/reading/reading-quick-import"
import { expressionSceneCategoryLabels } from "@/lib/expression-library"
import type { ExpressionLibraryItem } from "@/lib/expression-library-schema"
import { createExpressionMemoryItemId } from "@/lib/memory"
import { matchPhraseToLibrary } from "@/lib/reading-selection"
import type { ReadingSelection } from "@/lib/reading-types"

/**
 * 划词浮层（issue #12 第 4.3 / 3.5 节）：选中短语后在原地展开三个并列主操作，
 * 不藏二级菜单，不跳页。命中内置词库 → 详情 Sheet；未命中 → 快速导入入口。
 * 「加入复习」是唯一记学习事件的动作；查看与导航都是被动行为。
 */
export function ReadingSelectionPopover({
  phrase,
  selection,
  category,
}: {
  phrase: string
  selection: ReadingSelection
  /** 阅读场景带入的默认场景分类（导入时作为 sceneCategory 缺省）。 */
  category?: string
}) {
  const { recordExpressionStudy } = useLearningMemory()
  const [open, setOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

  const match = matchPhraseToLibrary(phrase)
  const matchedItem: ExpressionLibraryItem | undefined = match.matched ? match.item : undefined

  const addToReview = (item: ExpressionLibraryItem) => {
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
      setOpen(false)
    }
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <button
              type="button"
              className="rounded-sm bg-primary/10 px-1 font-serif text-sm text-primary outline-none hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`选中 ${phrase}，展开操作`}
            >
              {phrase}
            </button>
          }
        />
        <PopoverContent align="start" className="w-64">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {matchedItem ? "命中内置词库" : "词库未收录"}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setOpen(false)}
              aria-label="关闭"
            >
              <XIcon />
            </Button>
          </div>

          {matchedItem ? (
            <div className="mt-2 flex flex-col gap-2">
              <p className="text-sm font-medium">{matchedItem.phrase}</p>
              <p className="text-xs text-muted-foreground">{matchedItem.meaning}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  <BookOpenCheckIcon data-icon="inline-start" />
                  看详情
                </Button>
                <Button type="button" size="sm" onClick={() => addToReview(matchedItem)}>
                  <PlusIcon data-icon="inline-start" />
                  加入复习
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-2 text-xs text-muted-foreground">
              <p>把「{phrase}」生成并导入个人表达库，之后可加入复习。</p>
              <Button type="button" size="sm" onClick={() => setImportOpen(true)}>
                <ImportIcon data-icon="inline-start" />
                快速导入表达库
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

      <ReadingExpressionSheet
        item={matchedItem ?? buildFallbackItem(phrase)}
        open={open && Boolean(matchedItem)}
        onOpenChange={setOpen}
        sourceSentence={selection.sourceSentence}
        sceneCategory={category}
      />

      <ReadingQuickImportSheet
        selection={selection}
        open={importOpen}
        onOpenChange={setImportOpen}
      />
    </>
  )
}

/** 未命中词库时详情 Sheet 需要兜底条目；这里给一个最小合法结构，字段留空不编造。 */
function buildFallbackItem(phrase: string): ExpressionLibraryItem {
  return {
    id: `fallback:${phrase}`,
    clientId: `fallback:${phrase}`,
    phrase,
    meaning: "",
    why: "",
    origin: "",
    example: "",
    context: "通用",
    kind: "collocation",
    sceneCategory: "social",
    source: "builtin",
  }
}
