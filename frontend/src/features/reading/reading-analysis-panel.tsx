"use client"

import {
  BookmarkIcon,
  CheckIcon,
  ChevronRightIcon,
  LibraryIcon,
  LoaderCircleIcon,
  MessageCircleIcon,
  PlusIcon,
  RepeatIcon,
  SaveIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { useLearningMemory } from "@/components/learning-memory-provider"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import {
  ReaderPronunciation,
  type SpeakingState,
} from "@/features/reading/reader-pronunciation"
import { ReadingQuickImportDialog } from "@/features/reading/reading-quick-import"
import type { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import { expressionSceneCategoryLabels } from "@/lib/expression-library"
import type { ExpressionLibraryItem } from "@/lib/expression-library-schema"
import { createExpressionMemoryItemId } from "@/lib/memory"
import { type EnglishAccent, lookupReaderDictionary } from "@/lib/reader-dictionary"
import type { ReadingAnalysisResult } from "@/lib/reading-analysis"
import { getCachedAnalysis, putCachedAnalysis } from "@/lib/reading-analysis-cache"
import { requestReadingAnalysis } from "@/lib/reading-analysis-client"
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
  analysisParagraphIndex,
  analysisTrigger = 0,
  onSpeakWord,
  speaking = null,
  topPadding = 0,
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
  /** 浮窗/正文触发分析时指定的段落序号。 */
  analysisParagraphIndex?: number
  /** 递增即触发指定段落的整段 AI 分析。 */
  analysisTrigger?: number
  /** 按口音朗读词条；未接线时隐藏发音控件。 */
  onSpeakWord?: (phrase: string, accent: EnglishAccent) => void
  /** 正在朗读的词+口音；状态只跟随该词，其他词条不变。 */
  speaking?: SpeakingState
  /** 内容区顶部留白（px）：吸顶控制栏与下方内容之间的间距。 */
  topPadding?: number
}) {
  const router = useRouter()
  const { recordExpressionStudy } = useLearningMemory()
  const [importOpen, setImportOpen] = useState(false)
  // 快速导入弹窗针对哪一行词：空串表示沿用当前正文选中词。
  const [importPhrase, setImportPhrase] = useState("")
  // 加入词组入口（推荐/拖选/重点表达）：弹窗打开即自动 AI 生成，人工确认后提交。
  const [importAutoGenerate, setImportAutoGenerate] = useState(false)
  // 词表行级展开：各行独立，可同时展开，不互斥。键为归一化词。
  const [expandedWords, setExpandedWords] = useState<Set<string>>(new Set())
  const [analysisParagraph, setAnalysisParagraph] = useState(analysisParagraphIndex ?? 0)
  const [analysis, setAnalysis] = useState<ReadingAnalysisResult | null>(null)
  const [analysisBusy, setAnalysisBusy] = useState(false)
  const [analysisError, setAnalysisError] = useState("")
  // 分析区拖选英文后浮出的快捷加词组目标；只在 mouseup 时更新，不订阅全局 selectionchange。
  const [pendingSelection, setPendingSelection] = useState<{
    text: string
    sentenceIndex: number
  } | null>(null)
  // 本会话内通过快速导入成功写入的词组（归一化）：导入后句子区按钮即刻切已收藏态，
  // 不必等云端词库同步回来。
  const [importedPhrases, setImportedPhrases] = useState<Set<string>>(() => new Set())
  const articleRef = useRef(article)
  articleRef.current = article

  async function runParagraphAnalysis(index: number, force = false) {
    const paragraph = articleRef.current.paragraphs[index]
    if (!paragraph || analysisBusy) {
      return
    }
    setAnalysisBusy(true)
    setAnalysisError("")
    // 非强制：缓存命中直接展示，不请求 AI；「重新分析」（force）跳过缓存强制重算。
    if (!force) {
      const cached = await getCachedAnalysis(articleRef.current.articleKey, index)
      if (cached) {
        setAnalysis(cached as ReadingAnalysisResult)
        setAnalysisBusy(false)
        return
      }
    }
    try {
      const result = await requestReadingAnalysis({
        english: paragraph.english,
        chinese: paragraph.chinese,
        sentences: paragraph.sentences.map((item) => ({
          english: item.english,
          chinese: item.chinese,
          grammarNote: item.grammarNote,
          usageNote: item.usageNote,
        })),
      })
      setAnalysis(result)
      await putCachedAnalysis(articleRef.current.articleKey, index, result)
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : "段落分析失败，请稍后重试。")
    } finally {
      setAnalysisBusy(false)
    }
  }

  // 正文点选词时自动展开对应词表行（不收起其他已展开行）。
  useEffect(() => {
    if (!selectedWord) {
      return
    }
    const key = normalizeReadingPhrase(selectedWord)
    setExpandedWords((current) => (current.has(key) ? current : new Set([...current, key])))
  }, [selectedWord])

  // 换语篇时清空旧段落分析，避免串篇。
  useEffect(() => {
    setAnalysis(null)
    setAnalysisError("")
    setAnalysisParagraph(0)
  }, [article.articleKey])

  // 词组浮窗 / 正文显式触发时自动拉取对应段落分析。
  useEffect(() => {
    if (analysisTrigger <= 0 || analysisParagraphIndex === undefined) {
      return
    }
    setAnalysisParagraph(analysisParagraphIndex)
    void runParagraphAnalysis(analysisParagraphIndex)
    // 仅响应显式触发，避免 article 引用变化导致重复请求。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisTrigger])

  // 默认展示缓存：换语篇 / 切段落时直接读 IndexedDB 展示（命中秒开），
  // 不点「重新分析」就不会重新请求 AI，旧缓存一直保留。
  useEffect(() => {
    void runParagraphAnalysis(analysisParagraph)
    // 仅跟随段落选择变化；runParagraphAnalysis 内部已按 articleKey 取缓存，
    // 换语篇会被换语篇 effect 重置 analysisParagraph 后再命中此处。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisParagraph, article.articleKey])

  const selection = sentence
    ? buildReadingSelection({
        phrase: importPhrase || selectedWord,
        articleKey: article.articleKey,
        paragraphIndex: selectedParagraphIndex,
        sentenceIndex: sentence.index,
        sourceSentence: sentence,
      })
    : null
  const stats = useMemo(
    () => getReadingStats(article, progress, wordNotes.notes),
    [article, progress, wordNotes.notes],
  )
  const totalSentences = useMemo(
    () => article.paragraphs.reduce((sum, paragraph) => sum + paragraph.sentences.length, 0),
    [article.paragraphs],
  )
  const readRatio = totalSentences > 0 ? progress.readSentences.length / totalSentences : 0
  const percent = Math.round(readRatio * 100)
  const totalMinutes = article.estimatedMinutes
  const remainingMinutes = Math.max(0, Math.round(totalMinutes * (1 - readRatio)))
  const totalTime = formatDuration(totalMinutes)
  const remainingTime = formatDuration(remainingMinutes)
  const pageWords = useMemo(
    () => collectPageWords(article, progress, wordNotes.notes),
    [article, progress, wordNotes.notes],
  )
  const learningCount = stats.markedExpressions
  const newCount = wordNotes.notes.length
  const unmarkedCount = Math.max(0, stats.uniqueVocabulary - learningCount - newCount)

  function addPhraseQuickly(text: string) {
    const phrase = text.trim()
    if (!phrase) return
    // 统一走导入弹窗：自动 AI 生成完整数据，人工确认后再写入词组收藏。
    setImportPhrase(phrase)
    setImportAutoGenerate(true)
    setImportOpen(true)
    setPendingSelection(null)
  }

  /** 词组是否已收藏：词表备注命中，或本会话内刚通过快速导入写入。 */
  function isSaved(text: string) {
    const key = normalizeReadingPhrase(text)
    return (
      wordNotes.notes.some((note) => note.normalizedPhrase === key) || importedPhrases.has(key)
    )
  }

  function handleSentenceSelection(
    event: React.MouseEvent<HTMLElement>,
    sentenceIndex: number,
  ) {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed) {
      return
    }
    const raw = selection.toString().replace(/\s+/g, " ").trim()
    const text = raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "").trim()
    // 只接受英文词/短语；纯中文或过长的整段内容不进入快捷加词组。
    if (text.length < 2 || text.length > 80 || !/[A-Za-z]/.test(text)) {
      return
    }
    if (selection.anchorNode && !event.currentTarget.contains(selection.anchorNode)) {
      return
    }
    setPendingSelection({ text, sentenceIndex })
  }

  function addToReview(phrase: string) {
    const match = phrase ? matchPhraseToLibrary(phrase) : null
    const matchedItem = match?.matched ? match.item : null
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
    <aside className="flex max-h-[45svh] min-h-0 w-full shrink-0 flex-col border-l border-[var(--reader-border)] bg-[var(--reader-surface)] lg:max-h-none lg:w-[288px]">
      {/* 表头（tab 栏 + 整段 AI 分析控制栏）固定不滚，滚动发生在下方内容区。 */}
      <div className="flex shrink-0 flex-col bg-[var(--reader-surface)]">
        <div
          role="tablist"
          aria-label="解析分区"
          className="flex h-10 shrink-0 items-center justify-center gap-1 border-b border-[var(--reader-border)] px-3"
        >
          {panelTabs.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={activeTab === value}
              onClick={() => onTabChange(value)}
              className={cn(
                "relative h-full flex-1 rounded-none text-xs transition-colors",
                activeTab === value
                  ? "font-medium text-[var(--reader-accent)] after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[var(--reader-accent)]"
                  : "text-[var(--reader-muted)] hover:text-[var(--reader-text)]",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {activeTab === "sentences" ? (
          <>
            <div className="flex items-center gap-1.5 border-b border-[var(--reader-border)] bg-[var(--reader-surface)] px-3.5 py-2">
              <p className="shrink-0 text-xs font-semibold text-[var(--reader-text)]">
                整段 AI 分析
              </p>
              <Select
                value={String(analysisParagraph)}
                onValueChange={(value) => setAnalysisParagraph(Number(value ?? 0))}
                items={article.paragraphs.map((_, index) => ({
                  value: String(index),
                  label: `第 ${index + 1} 段`,
                }))}
              >
                <SelectTrigger className="h-7 w-[76px] text-[11px]" aria-label="选择分析段落">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {article.paragraphs.map((paragraph) => (
                      <SelectItem key={paragraph.index} value={String(paragraph.index)}>
                        第 {paragraph.index + 1} 段
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <button
                type="button"
                className="ml-auto inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                style={{ background: "var(--reader-accent)" }}
                disabled={analysisBusy}
                onClick={() => void runParagraphAnalysis(analysisParagraph, true)}
              >
                {analysisBusy ? (
                  <LoaderCircleIcon className="size-3 animate-spin" aria-hidden="true" />
                ) : (
                  <SparklesIcon className="size-3" aria-hidden="true" />
                )}
                {analysisBusy ? "分析中…" : analysis ? "重新生成" : "AI 分析"}
              </button>
            </div>
            {analysisError ? (
              <p className="mx-3 mb-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1.5 text-xs leading-5 text-amber-600">
                {analysisError}
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => onTabChange(value as ReadingPanelTab)}
        className="reader-scrollbar flex min-h-0 flex-1 flex-col gap-0 overflow-y-auto"
      >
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
                const rowKey = item.normalized || item.phrase
                const expanded = expandedWords.has(rowKey)
                const entry = item.phrase ? lookupReaderDictionary(item.phrase) : undefined
                const rowMatched = item.phrase ? matchPhraseToLibrary(item.phrase) : null
                const rowItem = rowMatched?.matched ? rowMatched.item : null
                function toggleRow() {
                  setExpandedWords((current) => {
                    const next = new Set(current)
                    if (next.has(rowKey)) {
                      next.delete(rowKey)
                    } else {
                      next.add(rowKey)
                    }
                    return next
                  })
                }
                return (
                  <div key={rowKey} className="min-w-0">
                    <div
                      className={cn(
                        "flex w-full items-center gap-1.5 rounded-md px-1.5 py-1.5",
                        expanded && "bg-[var(--reader-surface-2)]",
                      )}
                    >
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => {
                          toggleRow()
                          onSelectWord?.(item.phrase)
                        }}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                      >
                        <span
                          className={cn(
                            "size-1.5 shrink-0 rounded-full transition-colors",
                            expanded
                              ? "bg-[var(--reader-accent)]"
                              : "bg-[var(--reader-border)]",
                          )}
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-medium">
                          {item.phrase}
                        </span>
                      </button>
                      <ChevronRightIcon
                        className={cn(
                          "size-3.5 shrink-0 text-[var(--reader-muted)] transition-transform duration-200",
                          expanded && "-rotate-90",
                        )}
                      />
                    </div>

                    <div
                      className={cn(
                        "grid transition-[grid-template-rows] duration-200 ease-out",
                        expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                      )}
                    >
                      <div
                        className="overflow-hidden"
                        aria-hidden={!expanded}
                        inert={!expanded || undefined}
                      >
                        <div className="flex flex-col gap-2 px-2 pb-2.5 pt-1">
                          {onSpeakWord ? (
                            <ReaderPronunciation
                              phrase={item.phrase}
                              entry={entry}
                              onSpeak={onSpeakWord}
                              speaking={speaking}
                              compact
                            />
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
                            matchedItem={rowItem}
                            onAddToReview={() => addToReview(item.phrase)}
                            onImport={() => {
                              setImportPhrase(item.phrase)
                              setImportOpen(true)
                            }}
                            onGoConversation={() => {
                              const params = new URLSearchParams()
                              params.set("custom", "1")
                              params.set("topic", article.title)
                              params.set("phrase", item.phrase)
                              if (item.meaning) {
                                params.set("meaning", item.meaning)
                              }
                              router.push(`/workspace/conversation?${params.toString()}`)
                            }}
                            onGoExpressions={() => router.push("/workspace/expressions")}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
          </div>
        </TabsContent>

        <TabsContent
          value="sentences"
          className="flex flex-col gap-2 p-3.5"
          style={topPadding ? { paddingTop: `${14 + topPadding}px` } : undefined}
        >
          {analysis ? (
            <div className="flex flex-col gap-2 text-xs leading-5">
              {analysis.recommendations.length > 0 ? (
                <section
                  className="flex flex-col gap-2 rounded-md border border-[var(--reader-border)] border-l-2 border-l-[var(--reader-accent)] bg-[var(--reader-surface-2)] p-2.5"
                  aria-label="推荐掌握"
                >
                  <div className="flex items-center gap-1.5">
                    <SparklesIcon
                      className="size-3.5 text-[var(--reader-accent)]"
                      aria-hidden="true"
                    />
                    <p className="text-xs font-semibold text-[var(--reader-text)]">推荐掌握</p>
                    <span className="ml-auto rounded-full bg-[var(--reader-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--reader-accent)]">
                      {analysis.recommendations.length} 项
                    </span>
                  </div>
                  <ul className="flex flex-col gap-2">
                    {analysis.recommendations.map((item, index) => {
                      const saved = isSaved(item.text)
                      return (
                        <li key={index} className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1.5">
                            <mark className="w-fit min-w-0 rounded-sm bg-[var(--reader-highlight-strong)] px-1 font-serif text-xs font-semibold text-[var(--reader-text)]">
                              {item.text}
                            </mark>
                            <button
                              type="button"
                              title={saved ? "已在词组中" : "加入词组"}
                              aria-label={
                                saved ? `${item.text} 已在词组中` : `把 ${item.text} 加入词组`
                              }
                              aria-pressed={saved}
                              disabled={saved}
                              onClick={() => {
                                // 不直接添加：打开导入弹窗，弹窗内 AI 生成完整数据，人工确认后提交。
                                setImportPhrase(item.text)
                                setImportAutoGenerate(true)
                                setImportOpen(true)
                              }}
                              className="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[var(--reader-accent)] transition-colors hover:bg-[var(--reader-surface)] disabled:opacity-60"
                            >
                              {saved ? (
                                <CheckIcon className="size-3.5" aria-hidden="true" />
                              ) : (
                                <PlusIcon className="size-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                          {item.reason ? (
                            <span className="text-xs leading-5 text-[var(--reader-muted)]">
                              {item.reason}
                            </span>
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ) : null}

              <ParagraphAnalysisBlock label="段落主旨" text={analysis.overview} />
              <ParagraphAnalysisBlock label="语篇结构" text={analysis.structure} />

              {analysis.grammarFocus.length > 0 ? (
                <section className="flex flex-col gap-1.5">
                  <p className="text-xs font-bold text-[var(--reader-text)]">语法重点</p>
                  <ul className="flex flex-col gap-1.5">
                    {analysis.grammarFocus.map((item, index) => (
                      <li
                        key={index}
                        className="rounded-md border border-[var(--reader-border)] border-l-2 border-l-[var(--reader-accent)] bg-[var(--reader-surface-2)] px-2.5 py-2 text-xs leading-5 text-[var(--reader-text)]"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <div className="flex flex-col gap-2">
                <p className="border-b border-[var(--reader-border)] pb-1.5 pt-1 text-xs font-semibold text-[var(--reader-text)]">
                  逐句句法拆解
                  <span className="ml-1.5 font-normal text-[var(--reader-muted)]">
                    拖选英文可快速加入词组
                  </span>
                </p>
                {analysis.sentences.map((item, index) => (
                  <fieldset
                    key={`${item.index}-${index}`}
                    aria-label={`第 ${index + 1} 句句法拆解`}
                    onMouseUp={(event) => handleSentenceSelection(event, index)}
                    className="flex min-w-0 flex-col gap-1.5 rounded-md border border-[var(--reader-border)] bg-[var(--reader-surface-2)] p-2.5"
                  >
                    {pendingSelection?.sentenceIndex === index ? (
                      <div className="flex items-center gap-1.5 rounded-md border border-[var(--reader-border)] bg-[var(--reader-surface)] px-2 py-1.5 text-xs">
                        <span className="min-w-0 flex-1 truncate font-medium text-[var(--reader-text)]">
                          {pendingSelection.text}
                        </span>
                        <button
                          type="button"
                          title="加入词组"
                          aria-label={`把 ${pendingSelection.text} 加入词组`}
                          onClick={() => {
                            addPhraseQuickly(pendingSelection.text)
                            setPendingSelection(null)
                            window.getSelection()?.removeAllRanges()
                          }}
                          className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[var(--reader-accent)] transition-colors hover:bg-[var(--reader-surface-2)]"
                        >
                          <PlusIcon className="size-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          title="取消"
                          aria-label="取消选中"
                          onClick={() => {
                            setPendingSelection(null)
                            window.getSelection()?.removeAllRanges()
                          }}
                          className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[var(--reader-muted)] transition-colors hover:bg-[var(--reader-surface-2)]"
                        >
                          <XIcon className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : null}
                    <p className="font-serif text-[13px] leading-6 text-[var(--reader-text)]">
                      <span className="mr-1 inline-flex size-4 items-center justify-center rounded-sm bg-[var(--reader-accent-soft)] align-middle font-mono text-[10px] font-semibold text-[var(--reader-accent)]">
                        {index + 1}
                      </span>
                      {highlightExpressions(
                        item.english,
                        item.keyExpressions.map((entry) => entry.text),
                      )}
                    </p>
                    {item.translation ? (
                      <p className="text-[13px] leading-6 text-[var(--reader-muted)]" lang="zh">
                        {item.translation}
                      </p>
                    ) : null}
                    {item.structure ? (
                      <InfoRow label="句子骨架">{item.structure}</InfoRow>
                    ) : null}
                    {item.grammar ? <InfoRow label="句法与时态">{item.grammar}</InfoRow> : null}
                    {item.keyExpressions.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        <p className="text-[11px] font-semibold text-[var(--reader-text)]">
                          重点表达
                        </p>
                        <ul className="flex flex-col gap-1">
                          {item.keyExpressions.map((entry, keyIndex) => {
                            const saved = isSaved(entry.text)
                            return (
                              <li
                                key={keyIndex}
                                className="flex items-center gap-1 text-[13px] leading-6"
                              >
                                <div className="min-w-0 flex-1">
                                  <mark className="rounded-sm bg-[var(--reader-highlight)] px-1 font-medium text-[var(--reader-text)]">
                                    {entry.text}
                                  </mark>
                                  {entry.note ? (
                                    <span className="text-[var(--reader-muted)]">
                                      ：{entry.note}
                                    </span>
                                  ) : null}
                                </div>
                                <button
                                  type="button"
                                  title={saved ? "已在词组中" : "加入词组"}
                                  aria-label={
                                    saved
                                      ? `${entry.text} 已在词组中`
                                      : `把 ${entry.text} 加入词组`
                                  }
                                  aria-pressed={saved}
                                  disabled={saved}
                                  onClick={() => addPhraseQuickly(entry.text)}
                                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-[var(--reader-accent)] transition-colors hover:bg-[var(--reader-surface)] disabled:opacity-50"
                                >
                                  {saved ? (
                                    <CheckIcon className="size-3.5" aria-hidden="true" />
                                  ) : (
                                    <PlusIcon className="size-3.5" aria-hidden="true" />
                                  )}
                                </button>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    ) : null}
                  </fieldset>
                ))}
              </div>
            </div>
          ) : null}

          {sentence ? (
            <div className="relative z-0 flex flex-col gap-2 pt-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--reader-muted)]">
                当前句
              </p>
              <blockquote className="font-serif text-xs leading-5 text-[var(--reader-text)]">
                {sentence.english}
              </blockquote>
              {showTranslation && sentence.chinese ? (
                <p className="text-xs leading-5 text-[var(--reader-muted)]" lang="zh">
                  {sentence.chinese}
                </p>
              ) : null}
              {sentence.vocabulary.length > 0 ? (
                <div className="flex flex-col gap-1">
                  <p className="text-[11px] font-semibold text-[var(--reader-text)]">
                    词汇 / 短语
                  </p>
                  <ul className="flex flex-col gap-1">
                    {sentence.vocabulary.map((word, index) => (
                      <li key={index} className="text-xs leading-5">
                        <span className="font-medium text-[var(--reader-text)]">
                          {word.text}
                        </span>{" "}
                        <span className="text-[var(--reader-muted)]">{word.note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {sentence.grammarNote ? (
                <InfoRow label="句法结构">{sentence.grammarNote}</InfoRow>
              ) : null}
              {sentence.usageNote ? <InfoRow label="用法">{sentence.usageNote}</InfoRow> : null}
            </div>
          ) : (
            <p className="text-xs text-[var(--reader-muted)]">当前语篇暂无可解析的句子。</p>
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
          autoGenerate={importAutoGenerate}
          onStored={() => {
            const key = normalizeReadingPhrase(selection.phrase)
            setImportedPhrases((current) => {
              const next = new Set(current)
              next.add(key)
              return next
            })
          }}
          onOpenChange={(nextOpen) => {
            setImportOpen(nextOpen)
            if (!nextOpen) {
              setImportAutoGenerate(false)
              setImportPhrase("")
            }
          }}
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
      <div className="flex items-center gap-1 whitespace-nowrap">
        {matchedItem ? (
          <button
            type="button"
            title="加入间隔复习"
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-white"
            style={{ background: "var(--reader-accent)" }}
            onClick={onAddToReview}
          >
            <RepeatIcon className="size-3.5" aria-hidden="true" />
            加入复习
          </button>
        ) : (
          <button
            type="button"
            title="快速导入表达库"
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px]"
            style={{
              borderColor: "var(--reader-accent)",
              color: "var(--reader-accent)",
              background: "var(--reader-accent-soft)",
            }}
            onClick={onImport}
          >
            <SaveIcon className="size-3.5" aria-hidden="true" />
            导入词库
          </button>
        )}
        <button
          type="button"
          title="带入 AI 会话练习"
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[11px] text-[var(--reader-muted)] transition-colors hover:text-[var(--reader-text)]"
          onClick={onGoConversation}
        >
          <MessageCircleIcon className="size-3.5" aria-hidden="true" />
          会话
        </button>
        <button
          type="button"
          title="打开表达库"
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[11px] text-[var(--reader-muted)] transition-colors hover:text-[var(--reader-text)]"
          onClick={onGoExpressions}
        >
          <LibraryIcon className="size-3.5" aria-hidden="true" />
          词库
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

function ParagraphAnalysisBlock({ label, text }: { label: string; text: string }) {
  if (!text) return null
  return (
    <div className="flex flex-col gap-0.5 border-l-2 border-[var(--reader-border)] pl-2.5">
      <p className="text-xs font-bold text-[var(--reader-text)]">{label}</p>
      <p className="text-xs leading-5 text-[var(--reader-muted)]">{text}</p>
    </div>
  )
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-[11px] font-semibold text-[var(--reader-text)]">{label}</p>
      <p className="text-xs leading-5 text-[var(--reader-muted)]">{children}</p>
    </div>
  )
}

/** 在英文原句中高亮 AI 给出的重点表达，长词优先，避免重叠嵌套。 */
function highlightExpressions(text: string, phrases: readonly string[]): React.ReactNode {
  const candidates = phrases
    .map((phrase) => phrase.trim())
    .filter((phrase) => phrase.length > 0)
    .sort((a, b) => b.length - a.length)
  if (candidates.length === 0) {
    return text
  }
  const lower = text.toLocaleLowerCase()
  const ranges: Array<{ start: number; end: number }> = []
  for (const phrase of candidates) {
    const needle = phrase.toLocaleLowerCase()
    let from = 0
    while (from < lower.length) {
      const start = lower.indexOf(needle, from)
      if (start < 0) break
      const end = start + needle.length
      if (!ranges.some((range) => start < range.end && end > range.start)) {
        ranges.push({ start, end })
      }
      from = start + 1
    }
  }
  if (ranges.length === 0) {
    return text
  }
  ranges.sort((a, b) => a.start - b.start)
  const nodes: React.ReactNode[] = []
  let cursor = 0
  ranges.forEach((range, index) => {
    if (range.start > cursor) {
      nodes.push(text.slice(cursor, range.start))
    }
    nodes.push(
      <mark
        key={`${range.start}-${index}`}
        className="rounded-sm bg-[var(--reader-highlight)] px-0.5 text-[var(--reader-text)]"
      >
        {text.slice(range.start, range.end)}
      </mark>,
    )
    cursor = range.end
  })
  if (cursor < text.length) {
    nodes.push(text.slice(cursor))
  }
  return nodes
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
