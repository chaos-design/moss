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
    paragraphs: paragraphs.map((input, index) => buildParagraph(index, input)),
  }
}

export const readingArticles: readonly ReadingArticle[] = [
  buildArticle(
    "market-morning",
    "A morning at the market",
    "A2",
    "生活",
    ["菜市场", "礼貌请求", "价格表达"],
    "从一次清晨买菜出发，学会礼貌请求、询问价格与讨价还价的地道说法。",
    6,
    [
      {
        en: "I woke up early and walked to the corner market.",
        zh: "我一早就醒了，步行到街角的菜市场。",
        sentences: [
          {
            en: "I woke up early",
            zh: "我一早就醒了",
            vocab: [{ text: "woke up", note: "wake up 的过去式，表示醒来。" }],
          },
          {
            en: "and walked to the corner market.",
            zh: "步行到街角的菜市场。",
            vocab: [{ text: "corner", note: "指街角、拐角处，常用于小店名。" }],
          },
        ],
      },
      {
        en: 'The vendor smiled and asked, "Would you like it fresh or on the house?"',
        zh: "摊主笑着问：你想要新鲜的还是店里备好的？",
        sentences: [
          {
            en: 'The vendor smiled and asked, "Would you like it fresh or on the house?"',
            zh: "摊主笑着问：你想要新鲜的还是店里备好的？",
            vocab: [
              { text: "vendor", note: "街头摊贩、小贩，比 seller 更强调流动摊位。" },
              { text: "on the house", note: "由店家免费提供；用于礼貌二选一问句。" },
            ],
            grammar: "would you like A or B? 是礼貌的二选一问句，or 连接并列选项。",
          },
        ],
      },
      {
        en: "I picked up a bunch of basil and asked how much it cost.",
        zh: "我拿起一把罗勒，问它多少钱。",
        sentences: [
          {
            en: "I picked up a bunch of basil and asked how much it cost.",
            zh: "我拿起一把罗勒，问它多少钱。",
            vocab: [{ text: "a bunch of", note: "一丛、一束，用于成束的物品。" }],
          },
        ],
      },
      {
        en: "We agreed on a price, and I paid by tapping my phone.",
        zh: "我们谈好了价格，我用手机碰一碰付了钱。",
        sentences: [
          {
            en: "We agreed on a price, and I paid by tapping my phone.",
            zh: "我们谈好了价格，我用手机碰一碰付了钱。",
            vocab: [{ text: "agree on", note: "就某事达成一致，后接宾语。" }],
          },
        ],
      },
    ],
  ),
  buildArticle(
    "remote-work",
    "Remote work, done well",
    "B2",
    "职场",
    ["远程协作", "异步沟通", "责任确认"],
    "关于远程协作中保持清晰异步沟通与责任确认的实用表达。",
    8,
    [
      {
        en: "Good remote work starts with a clear handoff.",
        zh: "好的远程协作始于清晰的交接。",
        sentences: [
          {
            en: "Good remote work starts with a clear handoff.",
            zh: "好的远程协作始于清晰的交接。",
            vocab: [{ text: "handoff", note: "把任务交接给下一个人，强调上下文完整。" }],
          },
        ],
      },
      {
        en: "When you circle back, keep it short and to the point.",
        zh: "当你回头跟进时，保持简短、切中要点。",
        sentences: [
          {
            en: "When you circle back, keep it short and to the point.",
            zh: "当你回头跟进时，保持简短、切中要点。",
            vocab: [
              { text: "circle back", note: "回头再谈、稍后跟进，职场高频表达。" },
              { text: "to the point", note: "切中要点，不啰嗦。" },
            ],
            grammar: "keep it + 形容词 结构；to the point 作补语。",
          },
        ],
      },
      {
        en: "If the plan falls apart, name the blocker early.",
        zh: "如果计划泡汤，尽早点出阻碍。",
        sentences: [
          {
            en: "If the plan falls apart, name the blocker early.",
            zh: "如果计划泡汤，尽早点出阻碍。",
            vocab: [{ text: "fall apart", note: "分崩离析、失败；常用于计划或关系。" }],
          },
        ],
      },
      {
        en: "Everyone should own one thing so nothing slips through the cracks.",
        zh: "每个人都该负责一件事，这样才不会漏掉任何事。",
        sentences: [
          {
            en: "Everyone should own one thing so nothing slips through the cracks.",
            zh: "每个人都该负责一件事，这样才不会漏掉任何事。",
            vocab: [{ text: "slip through the cracks", note: "从缝隙中漏掉、被忽略。" }],
          },
        ],
      },
    ],
  ),
  buildArticle(
    "rainy-day",
    "A rainy day, unplanned",
    "A1",
    "日常",
    ["天气", "临时决定", "轻松口语"],
    "一次突如其来的雨天如何改变出门计划，用最基础的口语表达。",
    4,
    [
      {
        en: "It started to rain before I left the house.",
        zh: "我出门前就下起雨来了。",
        sentences: [
          {
            en: "It started to rain before I left the house.",
            zh: "我出门前就下起雨来了。",
            vocab: [{ text: "start to + 动词", note: "开始做某事；与 begin to 同义。" }],
          },
        ],
      },
      {
        en: "I grabbed an umbrella and changed my plan.",
        zh: "我拿了把伞，临时改了计划。",
        sentences: [
          {
            en: "I grabbed an umbrella and changed my plan.",
            zh: "我拿了把伞，临时改了计划。",
            vocab: [{ text: "grab", note: "随手拿、抓起，语体轻松。" }],
          },
        ],
      },
      {
        en: "We ended up staying in and having a quiet morning.",
        zh: "结果我们待在家里，过了个安静的上午。",
        sentences: [
          {
            en: "We ended up staying in and having a quiet morning.",
            zh: "结果我们待在家里，过了个安静的上午。",
            vocab: [{ text: "end up", note: "最后变得、结果是；后接动名词。" }],
          },
        ],
      },
    ],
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
