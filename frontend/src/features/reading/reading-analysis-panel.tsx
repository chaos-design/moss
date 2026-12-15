"use client"

import {
  BookmarkIcon,
  ChevronRightIcon,
  HeartIcon,
  type SparklesIcon,
  Volume2Icon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import { useLearningMemory } from "@/components/learning-memory-provider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ReaderMascot } from "@/features/reading/reader-mascot"
import { ReadingQuickImportDialog } from "@/features/reading/reading-quick-import"
import { ReadingWordNotesPanel } from "@/features/reading/reading-word-notes-panel"
import type { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import { expressionSceneCategoryLabels } from "@/lib/expression-library"
import type { ExpressionLibraryItem } from "@/lib/expression-library-schema"
import { createExpressionMemoryItemId } from "@/lib/memory"
import { lookupReaderDictionary } from "@/lib/reader-dictionary"
import { getReadingStats, normalizeReadingPhrase } from "@/lib/reading-page"
import { buildReadingSelection, matchPhraseToLibrary } from "@/lib/reading-selection"
import type {
  ReadingArticle,
  ReadingPanelTab,
  ReadingProgress,
  ReadingSentence,
} from "@/lib/reading-types"
import { cn } from "@/lib/utils"

type PanelTabs = Array<{
  value: ReadingPanelTab
  label: string
  icon?: typeof SparklesIcon
}>

/** 侧栏解析：单词 / 句子 / 统计三页签；词条为紧凑卡片，只有加入复习写学习事件。 */
export function ReadingAnalysisPanel({
  article,
  progress,
  selectedWord,
  sentence,
  selectedParagraphIndex,
  activeTab,
  onTabChange,
  onSelectWord,
  wordNotes,
  panelTabs,
  showTranslation = true,
}: {
  article: ReadingArticle
  progress: ReadingProgress
  selectedWord: string
  sentence: ReadingSentence | null
  selectedParagraphIndex: number
  activeTab: ReadingPanelTab
  onTabChange: (tab: ReadingPanelTab) => void
  onSelectWord?: (word: string) => void
  wordNotes: ReturnType<typeof useReadingWordNotes>
  panelTabs: PanelTabs
  /** 显示译文：控制右侧句子区是否展示当前句中文翻译。默认开启。 */
  showTranslation?: boolean
}) {
  const router = useRouter()
  const { recordExpressionStudy } = useLearningMemory()
  const [importOpen, setImportOpen] = useState(false)

  const match = selectedWord ? matchPhraseToLibrary(selectedWord) : null
  const matchedItem = match?.matched ? match.item : null
  const selection = sentence
    ? buildReadingSelection({
        phrase: selectedWord,
        articleKey: article.articleKey,
        paragraphIndex: selectedParagraphIndex,
        sentenceIndex: sentence.index,
        sourceSentence: sentence,
      })
    : null
  const stats = getReadingStats(article, progress, wordNotes.notes)
  const totalSentences = article.paragraphs.reduce(
    (sum, paragraph) => sum + paragraph.sentences.length,
    0,
  )
  const readRatio = totalSentences > 0 ? progress.readSentences.length / totalSentences : 0
  const percent = Math.round(readRatio * 100)
  const totalMinutes = article.estimatedMinutes
  const remainingMinutes = Math.max(0, Math.round(totalMinutes * (1 - readRatio)))
  const totalTime = formatDuration(totalMinutes)
  const remainingTime = formatDuration(remainingMinutes)
  const pageWords = collectPageWords(article, progress, wordNotes.notes)
  const starredWords = new Set(
    wordNotes.notes.filter((note) => note.starred).map((note) => note.normalizedPhrase),
  )
  const learningCount = stats.markedExpressions
  const newCount = wordNotes.notes.length
  const unmarkedCount = Math.max(0, stats.uniqueVocabulary - learningCount - newCount)

  function toggleStarForWord(phrase: string) {
    const normalized = normalizeReadingPhrase(phrase)
    const existing = wordNotes.notes.find((note) => note.normalizedPhrase === normalized)
    const target =
      existing ??
      wordNotes.ensureNote(phrase, {
        paragraphIndex: selectedParagraphIndex,
        sentenceIndex: progress.sentenceIndex,
      })
    wordNotes.toggleStar(target, !target.starred)
  }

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
    <aside className="reader-scrollbar flex max-h-[45svh] min-h-0 w-full shrink-0 flex-col overflow-y-auto border-l border-[var(--reader-border)] bg-[var(--reader-surface)] lg:max-h-none lg:w-[288px]">
      <Tabs
        value={activeTab}
        onValueChange={(value) => onTabChange(value as ReadingPanelTab)}
        className="flex min-h-full gap-0"
      >
        <TabsList
          variant="line"
          className="sticky top-0 z-10 grid h-10 w-full shrink-0 grid-cols-3 rounded-none border-b border-[var(--reader-border)] bg-[var(--reader-surface)] p-0"
          aria-label="解析分区"
        >
          {panelTabs.map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-full rounded-none text-xs font-normal text-[var(--reader-muted)] hover:!text-[var(--reader-text)] data-[active]:text-[var(--reader-accent)] data-[active]:hover:!text-[var(--reader-accent)]"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="words" className="flex flex-col gap-4 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--reader-muted)]">
            <span>
              本页生词{" "}
              <strong className="font-mono text-[var(--reader-text)]">
                {pageWords.length}
              </strong>
            </span>
            <span>
              全书总计{" "}
              <strong className="font-mono text-[var(--reader-text)]">
                {stats.uniqueVocabulary}
              </strong>
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            {(pageWords.length > 0
              ? pageWords
              : [
                  {
                    phrase: selectedWord,
                    normalized: normalizeReadingPhrase(selectedWord),
                    count: 0,
                    sentence: null,
                  },
                ]
            )
              .slice(0, 12)
              .map((item) => {
                const active = selectedWord.toLowerCase() === item.phrase.toLowerCase()
                const isStar = starredWords.has(item.normalized)
                return (
                  <div key={item.normalized || item.phrase} className="min-w-0">
                    <div
                      className={cn(
                        "flex w-full items-center gap-1.5 rounded-md px-1.5 py-1.5",
                        active && "bg-[var(--reader-surface-2)]",
                      )}
                    >
                      <button
                        type="button"
                        aria-expanded={active}
                        onClick={() => onSelectWord?.(item.phrase)}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                      >
                        <span className="size-1.5 shrink-0 rounded-full bg-[var(--reader-accent)]" />
                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate font-medium",
                            active ? "text-[13px]" : "text-xs",
                          )}
                        >
                          {item.phrase}
                        </span>
                        {item.count > 0 ? (
                          <span className="rounded-full bg-[var(--reader-surface)] px-1.5 font-mono text-[10px] text-[var(--reader-muted)]">
                            ×{item.count}
                          </span>
                        ) : null}
                      </button>
                      <button
                        type="button"
                        aria-label={isStar ? `取消收藏 ${item.phrase}` : `收藏 ${item.phrase}`}
                        aria-pressed={isStar}
                        className="rounded p-0.5 hover:bg-[var(--reader-surface)]"
                        onClick={() => toggleStarForWord(item.phrase)}
                      >
                        <HeartIcon
                          className={cn(
                            "size-3.5",
                            isStar
                              ? "fill-[var(--reader-red)] text-[var(--reader-red)]"
                              : "text-[var(--reader-muted)]",
                          )}
                        />
                      </button>
                      <ChevronRightIcon
                        className={cn(
                          "size-3.5 shrink-0 text-[var(--reader-muted)] transition-transform",
                          active && "-rotate-90",
                        )}
                      />
                    </div>

                    {active ? (
                      <div className="flex flex-col gap-2 px-2 pb-2.5 pt-1">
                        {item.phonetic ? (
                          <div className="flex items-center gap-1.5 text-[11px] text-[var(--reader-muted)]">
                            <span className="rounded-sm bg-[var(--reader-surface-2)] px-1 font-sans text-[10px]">
                              us
                            </span>
                            <span className="font-mono text-[11px]">/{item.phonetic}/</span>
                            <Volume2Icon className="size-3" />
                          </div>
                        ) : null}
                        {item.meaning ? (
                          <p className="text-[11px] leading-5 text-[var(--reader-text)]">
                            {item.meaning}
                          </p>
                        ) : (
                          <p className="text-[11px] text-[var(--reader-muted)]">
                            点选正文词组后展示释义与用法。
                          </p>
                        )}
                        <WordDetailActions
                          matchedItem={matchedItem}
                          onAddToReview={addToReview}
                          onImport={() => setImportOpen(true)}
                          onGoConversation={() => router.push("/workspace/conversation")}
                          onGoExpressions={() => router.push("/workspace/expressions")}
                        />
                      </div>
                    ) : null}
                  </div>
                )
              })}
          </div>

          <ReadingWordNotesPanel
            progress={progress}
            selectedWord={selectedWord}
            selectedParagraphIndex={selectedParagraphIndex}
            wordNotes={wordNotes}
          />
        </TabsContent>

        <TabsContent value="sentences" className="flex flex-col gap-3 p-3.5">
          <section className="flex flex-col items-center gap-2 py-6 text-center">
            <ReaderMascot />
            <p className="text-[11px] text-[var(--reader-muted)]">本书还没有收藏的句子</p>
          </section>
          {sentence ? (
            <div className="flex flex-col gap-2 border-t border-[var(--reader-border)] pt-3">
              <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--reader-muted)]">
                当前句
              </p>
              <blockquote className="font-serif text-xs leading-5">
                {sentence.english}
              </blockquote>
              {showTranslation && sentence.chinese ? (
                <p className="text-[11px] leading-4 text-[var(--reader-muted)]" lang="zh">
                  {sentence.chinese}
                </p>
              ) : null}
              {sentence.vocabulary.length > 0 ? (
                <div>
                  <p className="text-[11px] font-medium">词汇 / 短语</p>
                  <ul className="mt-1 flex flex-col gap-1">
                    {sentence.vocabulary.map((word, index) => (
                      <li key={index} className="text-[11px] leading-4">
                        <span className="font-medium">{word.text}</span>{" "}
                        <span className="text-[var(--reader-muted)]">{word.note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {sentence.grammarNote ? (
                <InfoRow label="结构">{sentence.grammarNote}</InfoRow>
              ) : null}
              {sentence.usageNote ? <InfoRow label="用法">{sentence.usageNote}</InfoRow> : null}
            </div>
          ) : (
            <p className="text-[11px] text-[var(--reader-muted)]">当前语篇暂无可解析的句子。</p>
          )}
        </TabsContent>

        <TabsContent value="stats" className="flex flex-col gap-3 p-3.5">
          <div className="flex items-center gap-3">
            <div className="relative size-14 shrink-0">
              <svg viewBox="0 0 56 56" className="size-14 -rotate-90" aria-hidden="true">
                <circle
                  cx="28"
                  cy="28"
                  r="24"
                  fill="none"
                  stroke="var(--reader-surface-2)"
                  strokeWidth="5"
                />
                <circle
                  cx="28"
                  cy="28"
                  r="24"
                  fill="none"
                  stroke="var(--reader-accent)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={`${(percent / 100) * 151} 151`}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center font-mono text-xs tabular-nums">
                {percent}%
              </span>
            </div>
            <div className="flex flex-col gap-1 text-[11px]">
              <div className="flex items-center gap-1.5 text-[var(--reader-muted)]">
                <span className="size-1.5 rounded-full bg-[var(--reader-accent)]" />
                剩余约{" "}
                <strong className="font-mono text-[var(--reader-text)]">{remainingTime}</strong>
              </div>
              <div className="flex items-center gap-1.5 text-[var(--reader-muted)]">
                <span className="size-1.5 rounded-full bg-[var(--reader-border)]" />
                全书约{" "}
                <strong className="font-mono text-[var(--reader-text)]">{totalTime}</strong>
              </div>
            </div>
          </div>

          <StatRow label="近期进度" value="开始读起的页计" />

          <div className="flex flex-col gap-2 rounded-lg border border-[var(--reader-border)] bg-[var(--reader-surface)] p-3">
            <p className="text-[11px] font-medium">词汇</p>
            <p className="font-mono text-2xl tabular-nums">
              {formatNumber(stats.uniqueVocabulary)}
            </p>
            <p className="text-[10px] text-[var(--reader-muted)]">不重复词汇</p>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-[var(--reader-surface-2)]">
              <div
                className="h-full rounded-full bg-[var(--reader-accent)]"
                style={{ width: "36%" }}
              />
            </div>
            <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-[10px] text-[var(--reader-muted)]">
              <LegendDot color="var(--reader-wavy)" label="学习中" value={learningCount} />
              <LegendDot color="var(--reader-green)" label="生词" value={newCount} />
              <LegendDot color="var(--reader-border)" label="未标注" value={unmarkedCount} />
            </div>
          </div>

          <StatRow label="本页已读段落" value={stats.pageParagraphs} />
          <StatRow label="总句数" value={formatNumber(totalSentences)} />
          <StatRow label="收藏句子" value={0} />
          <StatRow label="书签" value={progress.bookmarks.length} icon />
          <p className="text-[10px] leading-4 text-[var(--reader-faint)]">
            统计只反映本机与云端合并后的阅读状态，不记学习事件。
          </p>
        </TabsContent>
      </Tabs>

      {selection ? (
        <ReadingQuickImportDialog
          selection={selection}
          open={importOpen}
          onOpenChange={setImportOpen}
        />
      ) : null}
    </aside>
  )
}

/** 选中词条展开区内的出口动作：加入复习 / 快速导入 / 带入会话 / 去表达库。 */
function WordDetailActions({
  matchedItem,
  onAddToReview,
  onImport,
  onGoConversation,
  onGoExpressions,
}: {
  matchedItem: ExpressionLibraryItem | null
  onAddToReview: () => void
  onImport: () => void
  onGoConversation: () => void
  onGoExpressions: () => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {matchedItem ? (
        <>
          {matchedItem.why ? <InfoRow label="组合推理">{matchedItem.why}</InfoRow> : null}
          {matchedItem.usage ? <InfoRow label="使用场景">{matchedItem.usage}</InfoRow> : null}
          {matchedItem.memoryTip ? (
            <InfoRow label="记忆提示">{matchedItem.memoryTip}</InfoRow>
          ) : null}
        </>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {matchedItem ? (
          <button
            type="button"
            className="inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-medium text-white"
            style={{ background: "var(--reader-accent)" }}
            onClick={onAddToReview}
          >
            加入复习
          </button>
        ) : (
          <button
            type="button"
            className="inline-flex h-7 items-center rounded-md border px-2.5 text-[11px]"
            style={{
              borderColor: "var(--reader-accent)",
              color: "var(--reader-accent)",
              background: "var(--reader-accent-soft)",
            }}
            onClick={onImport}
          >
            快速导入表达库
          </button>
        )}
        <button
          type="button"
          className="inline-flex h-7 items-center rounded-md px-2.5 text-[11px] text-[var(--reader-muted)] transition-colors hover:text-[var(--reader-text)]"
          onClick={onGoConversation}
        >
          带入会话
        </button>
        <button
          type="button"
          className="inline-flex h-7 items-center rounded-md px-2.5 text-[11px] text-[var(--reader-muted)] transition-colors hover:text-[var(--reader-text)]"
          onClick={onGoExpressions}
        >
          去表达库
        </button>
      </div>
    </div>
  )
}

function LegendDot({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="size-1.5 rounded-full" style={{ background: color }} />
      <span className="font-mono text-[var(--reader-text)]">{formatNumber(value)}</span>
      {label}
    </span>
  )
}

function StatRow({
  label,
  value,
  icon = false,
}: {
  label: string
  value: string | number
  icon?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-[var(--reader-border)] pb-2 text-[11px]">
      <span className="text-[var(--reader-muted)]">{label}</span>
      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
        {icon ? <BookmarkIcon className="size-3 text-[var(--reader-muted)]" /> : null}
        {value}
      </span>
    </div>
  )
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-medium text-[var(--reader-text)]">{label}</p>
      <p className="mt-0.5 text-[var(--reader-muted)]">{children}</p>
    </div>
  )
}

function formatNumber(value: number) {
  return value.toLocaleString("en-US")
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `${hours}时${String(rest).padStart(2, "0")}分`
}

function collectPageWords(
  article: ReadingArticle,
  progress: ReadingProgress,
  notes: readonly { normalizedPhrase: string }[],
): Array<{
  phrase: string
  normalized: string
  count: number
  phonetic?: string
  meaning?: string
  sentence: ReadingSentence | null
}> {
  const indexes = getPageIndexes(progress, article.paragraphs.length)
  const collected = new Map<
    string,
    {
      phrase: string
      normalized: string
      count: number
      phonetic?: string
      meaning?: string
      sentence: ReadingSentence | null
    }
  >()
  for (const index of indexes) {
    const paragraph = article.paragraphs[index]
    if (!paragraph) continue
    for (const sentence of paragraph.sentences) {
      for (const item of sentence.vocabulary) {
        const normalized = normalizeReadingPhrase(item.text)
        if (!normalized) continue
        const entry = lookupReaderDictionary(item.text)
        const existing = collected.get(normalized)
        if (existing) {
          existing.count += 1
          continue
        }
        collected.set(normalized, {
          phrase: item.text,
          normalized,
          count: 1,
          phonetic: entry?.phonetic,
          meaning:
            entry?.senses.map((sense) => `${sense.pos} ${sense.meaning}`).join("；") ??
            item.note,
          sentence,
        })
      }
    }
  }
  for (const note of notes) {
    if (collected.has(note.normalizedPhrase)) {
      const current = collected.get(note.normalizedPhrase)
      if (current) current.count += 1
    }
  }
  return [...collected.values()].sort((a, b) => b.count - a.count)
}

function getPageIndexes(progress: ReadingProgress, total: number): number[] {
  if (total <= 0) return []
  const size = progress.view === "single" ? 1 : progress.view === "paired" ? 2 : total
  if (progress.view === "scroll") return Array.from({ length: total }, (_, index) => index)
  const page = Math.floor(progress.paragraphIndex / size)
  const start = page * size
  return Array.from({ length: size }, (_, offset) => start + offset).filter(
    (index) => index < total,
  )
}

/** 供设置面板复用的下拉箭头图标导出。 */
export function ReaderChevron() {
  return <ChevronRightIcon aria-hidden="true" />
}
