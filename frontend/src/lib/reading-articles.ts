import type {
  ReadingArticle,
  ReadingCefrLevel,
  ReadingParagraph,
  ReadingSentence,
} from "@/lib/reading-types"

/**
 * 内置阅读语篇。内容归属 `reading-articles.ts`（与 AGENTS.md 对 `demo-data.ts` /
 * `conversation-scenes.ts` 的分工一致：语篇身份、等级与段落/句子都在这里）。
 *
 * 每个语篇只覆盖 2–6 段、每段 2–4 句，保证本地即可读、可切句；地道表达标注在
 * 句子的 `vocabulary` 上，划词命中内置词库后由浮层展示完整注释。
 */

type SentenceInput = {
  en: string
  zh: string
  vocab?: { text: string; note: string }[]
  grammar?: string
  usage?: string
}

type ParagraphInput = { en: string; zh: string; sentences: SentenceInput[] }

function buildParagraph(index: number, input: ParagraphInput): ReadingParagraph {
  return {
    index,
    english: input.sentences.map((s) => s.en).join(" "),
    chinese: input.sentences.map((s) => s.zh).join(" "),
    sentences: input.sentences.map((s, i) => ({
      index: i,
      english: s.en,
      chinese: s.zh,
      vocabulary: s.vocab ?? [],
      ...(s.grammar ? { grammarNote: s.grammar } : {}),
      ...(s.usage ? { usageNote: s.usage } : {}),
    })),
  }
}

function buildArticle(
  articleKey: string,
  title: string,
  cefrLevel: ReadingCefrLevel,
  category: string,
  tags: string[],
  summary: string,
  estimatedMinutes: number,
  paragraphs: ParagraphInput[],
  sourceLabel?: string,
  sourceUrl?: string,
): ReadingArticle {
  return {
    articleKey,
    title,
    source: "builtin",
    cefrLevel,
    category,
    tags,
    summary,
    estimatedMinutes,
    ...(sourceLabel ? { sourceLabel } : {}),
    ...(sourceUrl ? { sourceUrl } : {}),
    paragraphs: paragraphs.map((input, index) => buildParagraph(index, input)),
  }
}

export const readingArticles: readonly ReadingArticle[] = [
  buildArticle(
    "pride-and-prejudice",
    "Pride and Prejudice, opening",
    "B2",
    "文学",
    ["名著", "叙事", "社会观察"],
    "奥斯汀《傲慢与偏见》开篇：以反讽口吻勾勒摄郡的社交氛围，观察门第与婚姻的纠葛。",
    6,
    [
      {
        en: "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.",
        zh: "世人公认，有钱的单身汉必定想要娶位太太，这是一条不证自明的真理。",
        sentences: [
          {
            en: "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.",
            zh: "世人公认，有钱的单身汉必定想要娶位太太，这是一条不证自明的真理。",
            vocab: [
              {
                text: "universally acknowledged",
                note: "普遍公认；universally + 过去分词作后置定语。",
              },
              { text: "in possession of", note: "拥有、持有；较正式，指实际占有。" },
            ],
            grammar: "it is a truth ... that ... 是 it 形式主语 + that 从句的同位结构。",
          },
        ],
      },
      {
        en: "However little known the feelings or views of such a man may be to his neighbours, it is a truth in which his family alone are deeply convinced.",
        zh: "这样一个人的心情或想法，邻居们知之甚少，却唯有他的家人深信不疑。",
        sentences: [
          {
            en: "However little known the feelings or views of such a man may be to his neighbours, it is a truth in which his family alone are deeply convinced.",
            zh: "这样一个人的心情或想法，邻居们知之甚少，却唯有他的家人深信不疑。",
            vocab: [
              { text: "however little", note: "无论多么少；however + 形容词引导让步状语。" },
              { text: "deeply convinced", note: "深信；adverb + 过去分词作表语。" },
            ],
          },
        ],
      },
    ],
    "Project Gutenberg",
    "https://www.gutenberg.org/ebooks/1342",
  ),
  buildArticle(
    "great-gatsby",
    "The Great Gatsby, opening",
    "B2",
    "文学",
    ["名著", "叙述者", "自省"],
    "菲茨杰拉德《了不起的盖茨比》开篇：叙述者回忆父亲的一句忠告，奠定克制自省的基调。",
    5,
    [
      {
        en: "In my younger and more vulnerable years my father gave me some advice that I've been turning over in my mind ever since.",
        zh: "在我年轻而脆弱的那些年，父亲给了我一些忠告，我至今仍在心里反复琢磨。",
        sentences: [
          {
            en: "In my younger and more vulnerable years my father gave me some advice that I've been turning over in my mind ever since.",
            zh: "在我年轻而脆弱的那些年，父亲给了我一些忠告，我至今仍在心里反复琢磨。",
            vocab: [
              { text: "vulnerable", note: "脆弱的、易受伤的；此处指情感未定。" },
              { text: "turn over", note: "（在心中）反复琢磨、掂量。" },
            ],
            grammar: "that I've been turning over ... 是修饰 advice 的定语从句。",
          },
        ],
      },
      {
        en: "Whenever you feel like criticizing anyone, he told me, just remember that not everyone in this world has had the advantages that you have had.",
        zh: "他告诉我：每当你想批评别人，请记住这世上并非人人都像你这样得天独厚。",
        sentences: [
          {
            en: "Whenever you feel like criticizing anyone, he told me, just remember that not everyone in this world has had the advantages that you have had.",
            zh: "他告诉我：每当你想批评别人，请记住这世上并非人人都像你这样得天独厚。",
            vocab: [
              { text: "feel like", note: "想要、有做某事的念头，后接动名词。" },
              { text: "advantages", note: "优势、有利条件；复数常指先天或资源。" },
            ],
          },
        ],
      },
    ],
    "Project Gutenberg",
    "https://www.gutenberg.org/ebooks/442",
  ),
  buildArticle(
    "alice-in-wonderland",
    "Alice's Adventures in Wonderland, opening",
    "A2",
    "文学",
    ["童话", "叙事", "好奇"],
    "卡罗尔《爱丽丝梦游仙境》开篇：爱丽丝因百无聊赖翻看书，被好奇心引向奇境。",
    5,
    [
      {
        en: "Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do.",
        zh: "爱丽丝坐在岸边姐姐身旁，无所事事，渐渐有些不耐烦了。",
        sentences: [
          {
            en: "Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do.",
            zh: "爱丽丝坐在岸边姐姐身旁，无所事事，渐渐有些不耐烦了。",
            vocab: [
              { text: "tired of", note: "对……感到厌烦；of 接动名词。" },
              { text: "on the bank", note: "在岸上；bank 指河、湖岸。" },
            ],
          },
        ],
      },
      {
        en: "Once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it.",
        zh: "她一两次偷偷翻看姐姐在读的书，可那书里没有插图，也没有对话。",
        sentences: [
          {
            en: "Once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it.",
            zh: "她一两次偷偷翻看姐姐在读的书，可那书里没有插图，也没有对话。",
            vocab: [
              { text: "peep", note: "偷看、瞥一眼，含好奇而轻快的语感。" },
              { text: "once or twice", note: "一两次；不定量频度副词。" },
            ],
          },
        ],
      },
      {
        en: "And what is the use of a book, thought Alice, without pictures or conversations?",
        zh: "“没有插图也没有对话的书有什么用呢？”爱丽丝心想。",
        sentences: [
          {
            en: "And what is the use of a book, thought Alice, without pictures or conversations?",
            zh: "“没有插图也没有对话的书有什么用呢？”爱丽丝心想。",
            vocab: [{ text: "what is the use of", note: "……有什么用；固定反问。" }],
          },
        ],
      },
    ],
    "Project Gutenberg",
    "https://www.gutenberg.org/ebooks/1112",
  ),
]

export const builtInReadingArticles = readingArticles

export function getReadingArticle(articleKey: string): ReadingArticle | undefined {
  return readingArticles.find((article) => article.articleKey === articleKey)
}

export function listReadingArticles() {
  return readingArticles
}

export function filterReadingArticles({
  query = "",
  level,
  category,
}: {
  query?: string
  level?: ReadingCefrLevel
  category?: string
}) {
  const q = query.trim().toLocaleLowerCase()
  return readingArticles.filter((article) => {
    if (level && article.cefrLevel !== level) {
      return false
    }
    if (category && article.category !== category) {
      return false
    }
    if (q) {
      const haystack = [article.title, article.category, ...article.tags, article.summary ?? ""]
        .join(" ")
        .toLocaleLowerCase()
      if (!haystack.includes(q)) {
        return false
      }
    }
    return true
  })
}

/** 把语篇展开成全部句子（跨段落），用于精读推进与进度统计。 */
export function flattenSentences(
  article: ReadingArticle,
): Array<ReadingSentence & { paragraphIndex: number }> {
  const rows: Array<ReadingSentence & { paragraphIndex: number }> = []
  for (const paragraph of article.paragraphs) {
    for (const sentence of paragraph.sentences) {
      rows.push({ ...sentence, paragraphIndex: paragraph.index })
    }
  }
  return rows
}
