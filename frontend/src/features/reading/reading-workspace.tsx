"use client"

import { BookOpenTextIcon, LoaderCircleIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { ReaderToolbar } from "@/features/reading/reader-toolbar"
import { ReadingAnalysisPanel } from "@/features/reading/reading-analysis-panel"
import { ReadingBookView } from "@/features/reading/reading-book-view"
import { ReadingQuickImportDialog } from "@/features/reading/reading-quick-import"
import type { WordCardSpeech } from "@/features/reading/reading-word-card"
import { useReadingArticles } from "@/features/reading/use-reading-articles"
import { useReadingPrefs } from "@/features/reading/use-reading-prefs"
import { useReadingState } from "@/features/reading/use-reading-state"
import { useReadingWordNotes } from "@/features/reading/use-reading-word-notes"
import { useLocalTts } from "@/features/speech/use-local-tts"
import { lookupReaderDictionary } from "@/lib/reader-dictionary"
import { buildReadingSelection } from "@/lib/reading-selection"
import type { ReadingArticle, ReadingPanelTab, ReadingSentence } from "@/lib/reading-types"

const panelTabs: Array<{ value: ReadingPanelTab; label: string }> = [
  { value: "words", label: "单词" },
  { value: "sentences", label: "句子" },
  { value: "stats", label: "统计" },
]

/** 单篇阅读工作区：全屏仿真阅读器，顶部工具栏 + 正文 + 右侧三页签解析。 */
export function ReadingWorkspace({ articleKey }: { articleKey: string }) {
  const router = useRouter()
  const { articles } = useReadingArticles()
  const article: ReadingArticle | undefined = articles.find((a) => a.articleKey === articleKey)
  const { progress, mark, hideTranslation, setView } = useReadingState(articleKey)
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
  const { speak, stop, playbackState } = useLocalTts()

  if (!progress) {
    return (
      <div className="flex min-h-svh items-center justify-center text-muted-foreground">
        <LoaderCircleIcon className="size-5 animate-spin" aria-hidden="true" />
      </div>
    )
  }

  if (!article) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-3">
        <BookOpenTextIcon className="size-8 text-muted-foreground" aria-hidden="true" />
        <p className="font-serif text-lg font-semibold">语篇暂不可用</p>
        <p className="text-sm text-muted-foreground">
          导入语篇只在当前设备可用；登录后随账号同步。
        </p>
        <Button type="button" size="sm" onClick={() => router.push("/workspace/reading")}>
          语篇列表
        </Button>
      </div>
    )
  }

  const sentence = selectedSentence ?? article.paragraphs[0]?.sentences[0] ?? null

  function selectWord(word: string, fromSentence: ReadingSentence, paragraphIndex: number) {
    if (!word) return
    setSelectedWord(word)
    setSelectedSentence(fromSentence)
    setSelectedParagraphIndex(paragraphIndex)
    setPanelTab("words")
    // 本地阅读标记，不写学习事件；学习事件只在「加入复习」时产生。
    mark(`${article?.category ?? "通用"}:${word.toLocaleLowerCase()}`)
  }

  // 词组浮窗能力：快速导入表达库（来源句随导入带入），语音走本机 TTS 通道
  // （朗读例句或词本身；服务不可用则静默降级）。
  const wordCard: WordCardSpeech = {
    onImport: (phrase, sentence, paragraphIndex) => {
      setSelectedWord(phrase)
      setSelectedSentence(sentence)
      setSelectedParagraphIndex(paragraphIndex)
      setCardImport({ phrase, sentence, paragraphIndex })
    },
    speak: (phrase) => {
      const entry = lookupReaderDictionary(phrase)
      const text = entry?.example ?? phrase
      void speak(text).catch(() => undefined)
    },
    stopSpeaking: () => stop(),
    speaking: playbackState === "playing" || playbackState === "loading",
    onAnalyze: (paragraphIndex) => {
      setSelectedParagraphIndex(paragraphIndex)
      setPanelTab("sentences")
      setAnalysisTrigger((token) => token + 1)
    },
  }

  return (
    <div className="reader-root flex h-full min-h-[560px] flex-col overflow-hidden">
      <ReaderToolbar
        title={article.title}
        onBack={() => router.push("/workspace/reading")}
        view={progress.view}
        onViewChange={(view) => {
          setView(view)
          hideTranslation(false)
        }}
        prefs={prefs}
        onPrefsChange={updatePrefs}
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
        <main className="reader-scrollbar relative min-h-[52svh] min-w-0 flex-1 overflow-y-auto lg:min-h-0">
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
            wordCard={wordCard}
            onImportPhrase={(phrase, sentence, paragraphIndex) => {
              wordCard.onImport(phrase, sentence, paragraphIndex)
            }}
          />
        </main>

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
        />
      </div>
    </div>
  )
}
