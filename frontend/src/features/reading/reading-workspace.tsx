"use client"

import { ArrowRightIcon, BookOpenTextIcon, LoaderCircleIcon, RotateCwIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { ReaderToolbar } from "@/features/reading/reader-toolbar"
import { ReadingAnalysisPanel } from "@/features/reading/reading-analysis-panel"
import { ReadingBookView } from "@/features/reading/reading-book-view"
import { ReadingQuickImportDialog } from "@/features/reading/reading-quick-import"
import type { WordCardSpeech } from "@/features/reading/reading-word-card"
import { ReadingWordNotesPanel } from "@/features/reading/reading-word-notes-panel"
import { useReadingArticles } from "@/features/reading/use-reading-articles"
import { useReadingPrefs } from "@/features/reading/use-reading-prefs"
import { useReadingState } from "@/features/reading/use-reading-state"
import { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import { useLocalTts } from "@/features/speech/use-local-tts"
import type { EnglishAccent } from "@/lib/reader-dictionary"
import { getPageSize } from "@/lib/reading-page"
import { buildReadingSelection } from "@/lib/reading-selection"
import type { ReadingArticle, ReadingPanelTab, ReadingSentence } from "@/lib/reading-types"
import { resolveAccentVoice } from "@/lib/tts-config"
import { cn } from "@/lib/utils"

const panelTabs: Array<{ value: ReadingPanelTab; label: string }> = [
  { value: "words", label: "单词" },
  { value: "sentences", label: "句子" },
  { value: "stats", label: "统计" },
]

/** 单篇阅读工作区：全屏仿真阅读器，顶部工具栏 + 正文 + 右侧三页签解析。 */
export function ReadingWorkspace({ articleKey }: { articleKey: string }) {
  const router = useRouter()
  const { articles, loading: articlesLoading, reload: reloadArticles } = useReadingArticles()
  const article: ReadingArticle | undefined = articles.find((a) => a.articleKey === articleKey)
  const { progress, mark, setView, goto } = useReadingState(articleKey)
  const { prefs, updatePrefs, setPanelTab } = useReadingPrefs()
  const wordNotes = useReadingWordNotes(articleKey)
  const [selectedWord, setSelectedWord] = useState("")
  const [selectedSentence, setSelectedSentence] = useState<ReadingSentence | null>(null)
  const [selectedParagraphIndex, setSelectedParagraphIndex] = useState(0)
  const [analysisTrigger, setAnalysisTrigger] = useState(0)
  // 词组浮窗的快速导入：独立于面板的 importPhrase，来源句/段落随导入带入。
  const [cardImport, setCardImport] = useState<{
    phrase: string
    sentence: ReadingSentence
    paragraphIndex: number
  } | null>(null)
  const { speak, speakWithVoice, stop, config } = useLocalTts()
  const [speaking, setSpeaking] = useState<{ phrase: string; accent: EnglishAccent } | null>(
    null,
  )

  function speakWord(phrase: string, accent: EnglishAccent) {
    // 朗读的是词/词组本身，不读例句；状态只跟随该词+口音，其他词条不变。
    const voice = resolveAccentVoice(accent, config)
    const task = voice
      ? speakWithVoice(phrase, { engine: config.engine, voice })
      : speak(phrase)
    setSpeaking({ phrase, accent })
    void task.catch(() => undefined).finally(() => setSpeaking(null))
  }

  const selectWord = useCallback(
    (word: string, fromSentence: ReadingSentence, paragraphIndex: number) => {
      if (!word) return
      setSelectedWord(word)
      setSelectedSentence(fromSentence)
      setSelectedParagraphIndex(paragraphIndex)
      setPanelTab("words")
      // 本地阅读标记，不写学习事件；学习事件只在「加入复习」时产生。
      mark(`${article?.category ?? "通用"}:${word.toLocaleLowerCase()}`)
    },
    [article?.category, mark, setPanelTab],
  )

  // 词组浮窗能力：快速导入表达库（来源句随导入带入），语音走本机 TTS 通道
  // （朗读词本身；服务不可用则静默降级）。
  // 必须放在所有早返回之前，保证 hooks 调用顺序恒定。
  const wordCard = useMemo<WordCardSpeech>(
    () => ({
      onImport: (phrase, sentence, paragraphIndex) => {
        setSelectedWord(phrase)
        setSelectedSentence(sentence)
        setSelectedParagraphIndex(paragraphIndex)
        setCardImport({ phrase, sentence, paragraphIndex })
      },
      speak: speakWord,
      stopSpeaking: () => {
        stop()
        setSpeaking(null)
      },
      speaking,
      onAnalyze: (paragraphIndex) => {
        setSelectedParagraphIndex(paragraphIndex)
        setPanelTab("sentences")
        setAnalysisTrigger((token) => token + 1)
      },
    }),
    // speakWord 依赖本机 TTS config，只在引擎配置变化时重建。
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [speakWord, stop, speaking, setPanelTab],
  )

  // 随机推荐：语篇缺失时在正文区挑 3 篇兜底，每次渲染重新洗牌。
  const recommended = useMemo(() => {
    const pool = articles.filter((item) => item.articleKey !== articleKey)
    const picked: typeof pool = []
    const available = [...pool]
    while (available.length > 0 && picked.length < 3) {
      const index = Math.floor(Math.random() * available.length)
      picked.push(available.splice(index, 1)[0])
    }
    return picked
  }, [articles, articleKey])

  if (articlesLoading || !progress) {
    return <ReaderLoadingView />
  }

  if (!article) {
    // 局部空态：保留顶部工具栏（含退回列表入口），正文区给随机推荐兜底，不做全屏页。
    return (
      <div className="reader-root flex h-full min-h-[560px] flex-col overflow-hidden">
        <ReaderToolbar
          title={articleKey}
          onBack={() => router.push("/workspace/reading")}
          view={progress?.view ?? "scroll"}
          onViewChange={() => undefined}
          prefs={prefs}
          onPrefsChange={updatePrefs}
        />
        <main className="reader-scrollbar min-h-[52svh] flex-1 overflow-y-auto px-6">
          <div className="mx-auto flex max-w-2xl flex-col gap-6 py-8">
            <div className="flex flex-col items-center gap-3 text-center">
              <BookOpenTextIcon className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-serif text-lg font-semibold">语篇加载失败</p>
              <p className="max-w-sm text-sm leading-6 text-muted-foreground">
                未能载入该语篇，可能是本机缓存已清理或云端同步尚未完成。可重试加载，或返回语篇列表重新打开。
              </p>
              <div className="mt-1 flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => reloadArticles()}
                >
                  <RotateCwIcon data-icon="inline-start" />
                  重新加载
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => router.push("/workspace/reading")}
                >
                  返回列表
                </Button>
              </div>
            </div>

            {recommended.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold text-muted-foreground">随便读一篇</p>
                <ul className="flex flex-col gap-2">
                  {recommended.map((item) => (
                    <li key={item.articleKey}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-secondary"
                        onClick={() => router.push(`/workspace/reading/${item.articleKey}`)}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">
                            {item.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {item.category} · {item.cefrLevel}
                          </span>
                        </span>
                        <ArrowRightIcon
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </main>
      </div>
    )
  }

  const sentence = selectedSentence ?? article.paragraphs[0]?.sentences[0] ?? null

  return (
    <div className="reader-root flex h-[calc(100svh-4rem)] min-h-[560px] flex-col overflow-hidden">
      <ReaderToolbar
        title={article.title}
        onBack={() => router.push("/workspace/reading")}
        view={progress.view}
        onViewChange={(view) => {
          setView(view)
        }}
        prefs={prefs}
        onPrefsChange={updatePrefs}
        articles={articles.map((item) => ({
          articleKey: item.articleKey,
          title: item.title,
          category: item.category,
        }))}
        currentArticleKey={article.articleKey}
        onSwitchArticle={(nextKey) => router.push(`/workspace/reading/${nextKey}`)}
      />

      {cardImport ? (
        <ReadingQuickImportDialog
          selection={buildReadingSelection({
            phrase: cardImport.phrase,
            articleKey: article.articleKey,
            paragraphIndex: cardImport.paragraphIndex,
            sentenceIndex: cardImport.sentence.index,
            sourceSentence: cardImport.sentence,
          })}
          open
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setCardImport(null)
            }
          }}
        />
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative min-h-[52svh] min-w-0 flex-1 lg:min-h-0">
          <main className="reader-scrollbar h-full overflow-y-auto">
            <ReadingBookView
              article={article}
              progress={progress}
              onSelectWord={selectWord}
              selectedWord={selectedWord}
              fontSize={prefs.fontSize}
              lineHeight={prefs.lineHeight}
              fontFamily={prefs.fontFamily}
              bold={prefs.bold}
              annotation={prefs.annotation}
              phraseHighlight={prefs.phraseHighlight}
              showTranslation={prefs.showTranslation}
              pairedLayout={prefs.pairedLayout}
              pageWidth={prefs.pageWidth}
              onPageChange={(delta) => {
                const total = article.paragraphs.length
                if (total <= 0 || !progress) return
                const step = getPageSize(progress.view, total)
                const next = Math.min(
                  Math.max(0, progress.paragraphIndex + delta * step),
                  total - 1,
                )
                goto(next, 0)
              }}
              wordCard={wordCard}
              onImportPhrase={(phrase, sentence, paragraphIndex) => {
                wordCard.onImport(phrase, sentence, paragraphIndex)
              }}
            />
          </main>
          {/* 相关词组：固定在 main 底部居中的吸底覆盖层（absolute 定位到不滚动的外层），
              不受滚动与内容长短影响；仅单页/双栏上移错开吸底翻页器（‹ 1/2 ›），滚动模式贴底。
              点击展开浮窗，点浮窗外收起。 */}
          <div
            className={cn(
              "pointer-events-none absolute left-0 right-0 z-10 flex justify-center",
              progress.view === "scroll" ? "bottom-4" : "bottom-16",
            )}
          >
            <div className="pointer-events-auto">
              <ReadingWordNotesPanel
                progress={progress}
                selectedWord={selectedWord}
                selectedParagraphIndex={selectedParagraphIndex}
                wordNotes={wordNotes}
              />
            </div>
          </div>
        </div>

        <ReadingAnalysisPanel
          article={article}
          progress={progress}
          selectedWord={selectedWord}
          sentence={sentence}
          selectedParagraphIndex={selectedParagraphIndex}
          activeTab={prefs.panelTab}
          onTabChange={(tab: ReadingPanelTab) => setPanelTab(tab)}
          onSelectWord={(word) => setSelectedWord(word)}
          wordNotes={wordNotes}
          panelTabs={panelTabs}
          showTranslation={prefs.showTranslation}
          analysisParagraphIndex={selectedParagraphIndex}
          analysisTrigger={analysisTrigger}
          onSpeakWord={speakWord}
          speaking={speaking}
          topPadding={prefs.topPadding}
        />
      </div>
    </div>
  )
}

/** 语篇载入骨架：先给确定性的加载反馈，再判定是否真的失败。 */
function ReaderLoadingView() {
  return (
    <div className="flex h-full min-h-svh flex-col overflow-hidden">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
          正在加载语篇…
        </div>
        <div className="flex items-center gap-2">
          <span className="h-6 w-16 rounded bg-muted" />
          <span className="h-6 w-20 rounded bg-muted" />
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex-1 px-6 py-10 sm:px-12">
          <div className="reader-skeleton pointer-events-none absolute inset-0 z-10" />
          <div className="mx-auto flex max-w-2xl flex-col gap-4">
            <span className="h-7 w-2/3 rounded bg-muted" />
            <span className="h-3 w-32 rounded bg-muted/70" />
            <div className="mt-4 flex flex-col gap-3">
              {[100, 92, 96, 84, 94, 70].map((width, index) => (
                <span
                  key={index}
                  className="h-3.5 rounded bg-muted/80"
                  style={{ width: `${width}%` }}
                />
              ))}
            </div>
            <div className="mt-6 flex flex-col gap-3">
              {[96, 88, 92, 64].map((width, index) => (
                <span
                  key={index}
                  className="h-3.5 rounded bg-muted/70"
                  style={{ width: `${width}%` }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="hidden w-[288px] shrink-0 border-l p-3.5 lg:block">
          <div className="relative flex flex-col gap-3">
            <div className="reader-skeleton pointer-events-none absolute inset-0 z-10" />
            <span className="h-8 w-full rounded bg-muted" />
            {[0, 1, 2, 3, 4].map((item) => (
              <span key={item} className="h-7 w-full rounded bg-muted/70" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
