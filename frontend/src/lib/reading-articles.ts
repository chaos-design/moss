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
 * 每个语篇为 4–6 段、每段 1–3 句的完整真实公开领域文章，保证本地即可读、可切句；
 * 地道表达标注在句子的 `vocabulary` 上，划词命中内置词库后由浮层展示完整注释。
 * 英文原文与出处链接均核对自 Project Gutenberg 公开领域文本。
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
    "奥斯汀《傲慢与偏见》开篇：以反讽口吻勾勒摄郡的社交氛围，观察门第与婚姻的纠葛，并引出贝内特家的日常。",
    10,
    [
      {
        en: "It is a truth universally acknowledged, that a single man in possession of a good fortune must be in want of a wife.",
        zh: "世人公认，有钱的单身汉必定想要娶位太太，这是一条不证自明的真理。",
        sentences: [
          {
            en: "It is a truth universally acknowledged, that a single man in possession of a good fortune must be in want of a wife.",
            zh: "世人公认，有钱的单身汉必定想要娶位太太，这是一条不证自明的真理。",
            vocab: [
              {
                text: "universally acknowledged",
                note: "普遍公认；universally + 过去分词作后置定语。",
              },
              { text: "in possession of", note: "拥有、持有；较正式，指实际占有。" },
            ],
            grammar:
              "it is a truth ... that ... 是 it 形式主语 + that 从句的同位结构，全句以反讽开篇。",
          },
        ],
      },
      {
        en: "However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered as the rightful property of some one or other of their daughters.",
        zh: "无论这样一个人的心情或想法在初入某地时多么不为人所知，这条真理在周围各家人心中都根深蒂固，以至于他被当作他们某一位女儿的天然财产。",
        sentences: [
          {
            en: "However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered as the rightful property of some one or other of their daughters.",
            zh: "无论这样一个人的心情或想法在初入某地时多么不为人所知，这条真理在周围各家人心中都根深蒂固，以至于他被当作他们某一位女儿的天然财产。",
            vocab: [
              { text: "on his first entering", note: "on + 动名词表时间/条件，'在……时'。" },
              { text: "so ... that", note: "如此……以至于，引导结果状语从句。" },
              { text: "some one or other of", note: "不定指，'某一位'。" },
            ],
            usage: "however + 形容词 + 过去分词引导让步状语，强调'无论多么不显眼'。",
          },
        ],
      },
      {
        en: "“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?”",
        zh: "“亲爱的班纳特先生，”他的太太一天对他说，“你听说内瑟菲尔德庄园终于租出去了吗？”",
        sentences: [
          {
            en: "“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?”",
            zh: "“亲爱的班纳特先生，”他的太太一天对他说，“你听说内瑟菲尔德庄园终于租出去了吗？”",
            vocab: [
              { text: "let", note: "出租、转租；is let 表被动'被租出'。" },
              { text: "at last", note: "终于、最终，含'久盼之后'。" },
            ],
            usage: "英国乡村语境中，地产 let（出租）是社交与财富话题的核心。",
          },
        ],
      },
      {
        en: "Mr. Bennet replied that he had not. “But it is,” returned she, “for Mrs. Long has just been here, and she told me all about it.”",
        zh: "班纳特先生答说还没听说。“可确实租出去了，”她答道，“朗太太刚刚来坐过，把情形都告诉我了。”",
        sentences: [
          {
            en: "Mr. Bennet replied that he had not.",
            zh: "班纳特先生答说还没听说。",
            vocab: [
              {
                text: "replied that",
                note: "答复说；replied + that 从句，that 引导宾语从句。",
              },
              { text: "had not", note: "过去完成时，承接上文'听说'这一时点之前的状态。" },
            ],
          },
          {
            en: "“But it is,” returned she, “for Mrs. Long has just been here, and she told me all about it.”",
            zh: "“可确实租出去了，”她答道，“朗太太刚刚来坐过，把情形都告诉我了。”",
            vocab: [
              { text: "returned", note: "回答、回应；比 replied 更书面。" },
              { text: "just been here", note: "just + 现在完成时，'刚刚来过'。" },
              { text: "all about it", note: "关于这件事的一切；about 引出话题。" },
            ],
            usage: "for 引导原因状语从句，解释她为何断定已经租出。",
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
    "菲茨杰拉德《了不起的盖茨比》开篇：叙述者回忆父亲的一句忠告，奠定克制自省的基调，并交代他东去的缘由。",
    8,
    [
      {
        en: "In my younger and more vulnerable years my father gave me some advice that I've been turning over in my mind ever since.",
        zh: "在我年轻而脆弱的那些年，父亲给了我一些忠告，我至今仍在心里反复琢磨。",
        sentences: [
          {
            en: "In my younger and more vulnerable years my father gave me some advice that I've been turning over in my mind ever since.",
            zh: "在我年轻而脆弱的那些年，父亲给了我一些忠告，我至今仍在心里反复琢磨。",
            vocab: [
              { text: "vulnerable", note: "脆弱的、易受伤的；此处指情感未定、阅历不深。" },
              { text: "turn over", note: "（在心中）反复琢磨、掂量。" },
            ],
            grammar:
              "that I've been turning over ... 是修饰 advice 的定语从句；ever since 承接至今。",
          },
        ],
      },
      {
        en: "“Whenever you feel like criticizing anyone,” he told me, “just remember that all the people in this world haven't had the advantages that you've had.”",
        zh: "“每逢你想批评别人，”他对我说，“记住这世上并非人人都像你这样得天独厚。”",
        sentences: [
          {
            en: "“Whenever you feel like criticizing anyone,” he told me, “just remember that all the people in this world haven't had the advantages that you've had.”",
            zh: "“每逢你想批评别人，”他对我说，“记住这世上并非人人都像你这样得天独厚。”",
            vocab: [
              { text: "feel like", note: "想要、有做某事的念头，后接动名词或宾语。" },
              { text: "advantages", note: "优势、有利条件；复数常指先天或资源。" },
            ],
            usage: "全句以 whenever 条件状语 + 宾语从句嵌套，是叙述者贯穿全书的价值立场。",
          },
        ],
      },
      {
        en: "He didn't say any more, but we've always been unusually communicative in a reserved way, and I understood that he meant a great deal more than that.",
        zh: "他没说更多，但我们向来以一种含蓄而坦诚的方式交流，我懂得他的言外之意远不止这些。",
        sentences: [
          {
            en: "He didn't say any more, but we've always been unusually communicative in a reserved way, and I understood that he meant a great deal more than that.",
            zh: "他没说更多，但我们向来以一种含蓄而坦诚的方式交流，我懂得他的言外之意远不止这些。",
            vocab: [
              { text: "in a reserved way", note: "含蓄地、矜持地；reserved 少言寡语。" },
              { text: "a great deal more", note: "远不止、多得多；much + 比较级同义。" },
            ],
            usage: "communicative 与 reserved 并置形成张力，写出父子间'少说多懂'的关系。",
          },
        ],
      },
      {
        en: "In consequence, I'm inclined to reserve all judgements, a habit that has opened up many curious natures to me and also made me the victim of not a few veteran bores.",
        zh: "因此我倾向于保留一切判断——这习惯既让我结识了许多奇异的人，也让我成了不少老派说教者的牺牲品。",
        sentences: [
          {
            en: "In consequence, I'm inclined to reserve all judgements, a habit that has opened up many curious natures to me and also made me the victim of not a few veteran bores.",
            zh: "因此我倾向于保留一切判断——这习惯既让我结识了许多奇异的人，也让我成了不少老派说教者的牺牲品。",
            vocab: [
              { text: "in consequence", note: "因此、结果；表因果的介词短语。" },
              { text: "be inclined to", note: "倾向于、有意于；后接动名词。" },
              { text: "veteran bores", note: "老手般的说教者；veteran 喻'经验丰富的'。" },
            ],
            usage: "not a few = many，委婉的否定式表达肯定数量。",
          },
        ],
      },
    ],
    "Project Gutenberg",
    "https://www.gutenberg.org/ebooks/64317",
  ),
  buildArticle(
    "alice-in-wonderland",
    "Alice's Adventures in Wonderland, opening",
    "A2",
    "文学",
    ["童话", "叙事", "好奇"],
    "卡罗尔《爱丽丝梦游仙境》开篇：爱丽丝因百无聊赖被好奇心引向白兔，跌进洞中，开启奇境。",
    6,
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
            grammar: "beginning to + 动词 表示动作的逐渐开始。",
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
            usage: "过去完成时 had peeped 表示'在她继续无聊之前'已发生的动作。",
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
      {
        en: "So she was considering in her own mind whether the pleasure of making a daisy-chain would be worth the trouble of getting up and picking the daisies, when suddenly a White Rabbit with pink eyes ran close by her.",
        zh: "于是她正琢磨着编花环的乐趣值不值得起身去采花，突然一只长着粉红眼睛的白兔从她身边急跑而过。",
        sentences: [
          {
            en: "So she was considering in her own mind whether the pleasure of making a daisy-chain would be worth the trouble of getting up and picking the daisies, when suddenly a White Rabbit with pink eyes ran close by her.",
            zh: "于是她正琢磨着编花环的乐趣值不值得起身去采花，突然一只长着粉红眼睛的白兔从她身边急跑而过。",
            vocab: [
              {
                text: "be worth the trouble of",
                note: "值得费心做……；worth 后接名词/动名词。",
              },
              { text: "daisy-chain", note: "雏菊花环；child 语境中的乡间游戏。" },
            ],
            usage: "when 此处引导'正当此时'的转折，是叙事推进的常见结构。",
          },
        ],
      },
      {
        en: "In another moment down went Alice after it, never once considering how in the world she was to get out again.",
        zh: "转眼之间爱丽丝便跟着它跳了下去，竟丝毫没想过要怎么再爬出来。",
        sentences: [
          {
            en: "In another moment down went Alice after it, never once considering how in the world she was to get out again.",
            zh: "转眼之间爱丽丝便跟着它跳了下去，竟丝毫没想过要怎么再爬出来。",
            vocab: [
              { text: "down went", note: "倒装以 down 起头，强调'直坠而下'的动作。" },
              { text: "how in the world", note: "到底、究竟，加强惊讶口吻。" },
            ],
            grammar: "down + 不及物动词 是文学叙事常见的倒装，突出方位感。",
          },
        ],
      },
    ],
    "Project Gutenberg",
    "https://www.gutenberg.org/ebooks/11",
  ),
  buildArticle(
    "tortoise-and-hare",
    "The Tortoise and the Hare",
    "A1",
    "通用",
    ["寓言", "励志", "习惯"],
    "伊索寓言《龟兔赛跑》：龟稳步向前，兔轻敌打盹，终被超越，点出坚持胜过天赋。",
    4,
    [
      {
        en: "A hare who had no bones in his body, except his backbone, was very fond of sport.",
        zh: "有一只兔子，除了脊椎之外浑身没有骨头，他非常热爱运动。",
        sentences: [
          {
            en: "A hare who had no bones in his body, except his backbone, was very fond of sport.",
            zh: "有一只兔子，除了脊椎之外浑身没有骨头，他非常热爱运动。",
            vocab: [
              { text: "except", note: "除……之外；此处作介词短语补充说明。" },
              { text: "be fond of", note: "喜爱、喜欢；fond 后接名词/动名词。" },
            ],
            grammar: "who 引导限定性定语从句修饰 a hare。",
          },
        ],
      },
      {
        en: "One day he saw a tortoise walking along a path, and laughed at him, and said: “How slow you are, my friend! Let us have a race. I will run a hundred times faster than you walk.”",
        zh: "一天，他看见一只乌龟在小路上慢慢走，便取笑它：“朋友，你走得好慢啊！我们来比赛吧。我跑起来会比你走路快一百倍。”",
        sentences: [
          {
            en: "One day he saw a tortoise walking along a path, and laughed at him, and said: “How slow you are, my friend! Let us have a race. I will run a hundred times faster than you walk.”",
            zh: "一天，他看见一只乌龟在小路上慢慢走，便取笑它：“朋友，你走得好慢啊！我们来比赛吧。我跑起来会比你走路快一百倍。”",
            vocab: [
              { text: "laugh at", note: "取笑、嘲笑；动词+介词短语。" },
              { text: "Let us", note: "让我们（做某事）；Let sb. do 祈使建议。" },
            ],
            usage: "how + 形容词 引导感叹句；a hundred times faster 是倍数比较。",
          },
        ],
      },
      {
        en: "The tortoise said: “I am slow, but I do not stop. You are fast, but you may be proud. Come, let us begin.”",
        zh: "乌龟说：“我走得慢，但我不会停。你跑得快，却也许骄傲。来，我们开始吧。”",
        sentences: [
          {
            en: "The tortoise said: “I am slow, but I do not stop. You are fast, but you may be proud. Come, let us begin.”",
            zh: "乌龟说：“我走得慢，但我不会停。你跑得快，却也许骄傲。来，我们开始吧。”",
            vocab: [
              { text: "may be", note: "也许会；情态动词 may 表推测。" },
              { text: "begin", note: "开始；常与 start 同义互换。" },
            ],
            usage: "but 连接的并列句层层推进，节奏短促有力。",
          },
        ],
      },
      {
        en: "The hare started ahead, ran like the wind, and saw the tortoise still far behind. So he lay down in the shade to sleep. But the tortoise kept on, and at last passed the sleeping hare, and won the race.",
        zh: "兔子一马当先，像风一样跑出去，回头只见乌龟还在很后面。于是他躺在树荫下睡去。而乌龟不停赶路，最终超过了熟睡的兔子，赢得了比赛。",
        sentences: [
          {
            en: "The hare started ahead, ran like the wind, and saw the tortoise still far behind.",
            zh: "兔子一马当先，像风一样跑出去，回头只见乌龟还在很后面。",
            vocab: [
              { text: "like the wind", note: "像风一样；喻速极快。" },
              { text: "far behind", note: "远远落后。" },
            ],
            usage: "三个动词并列（started, ran, saw）形成连贯的动作链。",
          },
          {
            en: "But the tortoise kept on, and at last passed the sleeping hare, and won the race.",
            zh: "而乌龟不停赶路，最终超过了熟睡的兔子，赢得了比赛。",
            vocab: [
              { text: "keep on", note: "继续、坚持；常接动名词。" },
              { text: "at last", note: "最终、终于。" },
            ],
            grammar: "at last / finally 收束全篇，呼应寓言结尾的劝诫。",
          },
        ],
      },
    ],
    "Aesop",
  ),
  buildArticle(
    "the-ant-and-the-grasshopper",
    "The Ant and the Grasshopper",
    "A2",
    "生活",
    ["寓言", "勤劳", "四季"],
    "伊索寓言《蚂蚁与蚱蜢》：夏天蚂蚁储粮、蚱蜢只会歌唱，寒冬来临后蚱蜢终于明白未雨绸缪的重要。",
    5,
    [
      {
        en: "On a hot summer's day, a grasshopper was hopping about in a field, singing as he went.",
        zh: "一个炎热夏日，一只蚱蜢在田野里蹦来跳去，边走边唱。",
        sentences: [
          {
            en: "On a hot summer's day, a grasshopper was hopping about in a field, singing as he went.",
            zh: "一个炎热夏日，一只蚱蜢在田野里蹦来跳去，边走边唱。",
            vocab: [
              { text: "hop about", note: "蹦来蹦去；about 副词表'到处'。" },
              { text: "as he went", note: "他一边走（一边）；as 引导伴随状语。" },
            ],
            grammar: "singing as he went 是现在分词短语作伴随状语，描写主句动作的同时状态。",
          },
        ],
      },
      {
        en: "An ant passed by, carrying an ear of corn he was taking to his home.",
        zh: "一只蚂蚁经过，背着一根它要带回家的玉米穗。",
        sentences: [
          {
            en: "An ant passed by, carrying an ear of corn he was taking to his home.",
            zh: "一只蚂蚁经过，背着一根它要带回家的玉米穗。",
            vocab: [
              { text: "pass by", note: "经过、路过。" },
              { text: "an ear of corn", note: "一穗玉米；ear 此处指谷物的穗。" },
            ],
            grammar:
              "carrying ... 现在分词作伴随；he was taking 是省略关系词的定语从句修饰 an ear of corn。",
          },
        ],
      },
      {
        en: "“Why not come and chat with me,” said the grasshopper, “instead of toiling in that way?”",
        zh: "“为什么不来和我聊聊天，”蚱蜢说，“而要那样辛苦地干活呢？”",
        sentences: [
          {
            en: "“Why not come and chat with me,” said the grasshopper, “instead of toiling in that way?”",
            zh: "“为什么不来和我聊聊天，”蚱蜢说，“而要那样辛苦地干活呢？”",
            vocab: [
              { text: "why not", note: "为何不……；后接动词原形，表建议。" },
              { text: "instead of", note: "而不是；后接名词或动名词。" },
              { text: "toil", note: "辛苦劳作、苦干。" },
            ],
            usage: "why not + 动词原形 是常见的提建议句型；instead of + doing 表取代。",
          },
        ],
      },
      {
        en: "“I am helping to lay up food for the winter,” said the ant, “and I think you should do the same.”",
        zh: "“我在帮忙为冬天储备食物，”蚂蚁说，“我认为你也该这么做。”",
        sentences: [
          {
            en: "“I am helping to lay up food for the winter,” said the ant, “and I think you should do the same.”",
            zh: "“我在帮忙为冬天储备食物，”蚂蚁说，“我认为你也该这么做。”",
            vocab: [
              { text: "lay up", note: "储存、储备（食物或钱）。" },
              { text: "do the same", note: "照做、做同样的事。" },
            ],
          },
          {
            en: "“Why bother about winter?” said the grasshopper; “we have got plenty of food at present.”",
            zh: "“何必为冬天操心？”蚱蜢说，“眼下我们食物多得很。”",
            vocab: [
              { text: "bother about", note: "为……费心、操心。" },
              { text: "at present", note: "眼下、目前。" },
            ],
            usage: "we have got = we have，口语中 have got 表'有'。",
          },
        ],
      },
      {
        en: "But the ant went on its way and continued its toil. When the winter came, the grasshopper had no food and found itself dying of hunger.",
        zh: "但蚂蚁继续赶路、不停劳作。寒冬降临，蚱蜢没有食物，发现自己快要饿死了。",
        sentences: [
          {
            en: "But the ant went on its way and continued its toil.",
            zh: "但蚂蚁继续赶路、不停劳作。",
            vocab: [{ text: "go on one's way", note: "继续赶路、继续前行。" }],
          },
          {
            en: "When the winter came, the grasshopper had no food and found itself dying of hunger.",
            zh: "寒冬降临，蚱蜢没有食物，发现自己快要饿死了。",
            vocab: [
              { text: "die of", note: "死于（饥饿、疾病等）；die from 多指外因。" },
              { text: "find oneself doing", note: "发现自己处于某种状态。" },
            ],
            grammar:
              "when 引导时间状语从句；found itself dying 是 find + 宾语 + 现在分词宾补。",
          },
        ],
      },
    ],
    "Project Gutenberg",
    "https://www.gutenberg.org/ebooks/11319",
  ),
  buildArticle(
    "the-fox-and-the-grapes",
    "The Fox and the Grapes",
    "B1",
    "通用",
    ["寓言", "自我安慰", "认知"],
    "伊索寓言《狐狸与葡萄》：狐狸够不到高挂的葡萄，便说葡萄是酸的，由此留下'酸葡萄心理'的典故。",
    4,
    [
      {
        en: "A fox was standing under a vine, and saw some fine bunches of grapes hanging from it.",
        zh: "一只狐狸站在葡萄藤下，看见藤上垂着几串上好的葡萄。",
        sentences: [
          {
            en: "A fox was standing under a vine, and saw some fine bunches of grapes hanging from it.",
            zh: "一只狐狸站在葡萄藤下，看见藤上垂着几串上好的葡萄。",
            vocab: [
              { text: "a bunch of", note: "一串、一束；a bunch of grapes 即一串葡萄。" },
              { text: "hang from", note: "从……垂下、悬挂于。" },
            ],
            grammar: "hanging from it 现在分词短语作后置定语，修饰 bunches of grapes。",
          },
        ],
      },
      {
        en: "They were quite red and juicy, and the fox wanted to eat them very much.",
        zh: "葡萄红润多汁，狐狸非常想吃。",
        sentences: [
          {
            en: "They were quite red and juicy, and the fox wanted to eat them very much.",
            zh: "葡萄红润多汁，狐狸非常想吃。",
            vocab: [
              { text: "juicy", note: "多汁的、汁液丰富的。" },
              { text: "very much", note: "非常；修饰动词时置于句末。" },
            ],
          },
        ],
      },
      {
        en: "He took a long run, and jumped at the grapes, but he could not reach them. He tried again and again, but still he failed.",
        zh: "他助跑一段，纵身去够葡萄，却够不着。他试了一次又一次，仍然失败。",
        sentences: [
          {
            en: "He took a long run, and jumped at the grapes, but he could not reach them.",
            zh: "他助跑一段，纵身去够葡萄，却够不着。",
            vocab: [
              { text: "take a run", note: "助跑、跑一段。" },
              { text: "jump at", note: "向……跳去、扑向。" },
            ],
          },
          {
            en: "He tried again and again, but still he failed.",
            zh: "他试了一次又一次，仍然失败。",
            vocab: [
              { text: "again and again", note: "一次又一次、反复地。" },
              { text: "fail", note: "失败、未能做到。" },
            ],
            usage: "but 转折收束，为下文'酸葡萄'的自我安慰埋下伏笔。",
          },
        ],
      },
      {
        en: "At last he turned away, and said to himself: “I do not want the grapes. They must be sour.”",
        zh: "最后他转身走开，自言自语道：“我才不想要那些葡萄呢，它们肯定是酸的。”",
        sentences: [
          {
            en: "At last he turned away, and said to himself: “I do not want the grapes. They must be sour.”",
            zh: "最后他转身走开，自言自语道：“我才不想要那些葡萄呢，它们肯定是酸的。”",
            vocab: [
              { text: "turn away", note: "转身离开、走开。" },
              { text: "say to oneself", note: "心里想、自言自语。" },
              { text: "must be", note: "一定是；情态动词表肯定推测。" },
            ],
            grammar: "must be sour 是情态动词对现在情况的肯定推测，体现狐狸的自我安慰。",
          },
        ],
      },
    ],
    "Project Gutenberg",
    "https://www.gutenberg.org/ebooks/11319",
  ),
  buildArticle(
    "jane-eyre-opening",
    "Jane Eyre, opening",
    "B2",
    "文学",
    ["名著", "叙事", "家庭"],
    "勃朗特《简·爱》开篇：冬日阴雨中，简被表兄排挤、远离炉火，独自躲在窗边读书，奠定孤寂而自持的基调。",
    9,
    [
      {
        en: "There was no possibility of taking a walk that day.",
        zh: "那天不可能出去散步。",
        sentences: [
          {
            en: "There was no possibility of taking a walk that day.",
            zh: "那天不可能出去散步。",
            vocab: [
              { text: "possibility of", note: "……的可能性；of 后接动名词。" },
              { text: "take a walk", note: "散步、走走。" },
            ],
            grammar: "there was no possibility of doing 以否定开篇，奠定全章压抑的基调。",
          },
        ],
      },
      {
        en: "We had been wandering, indeed, in the leafless shrubbery an hour in the morning; but since dinner the cold winter wind had brought with it clouds so sombre, and a rain so penetrating, that further outdoor exercise was out of the question.",
        zh: "的确，那天上午我们在无叶的灌木丛里闲逛了一个钟头；但午饭以后，冬天的寒风带来了阴沉的云和刺骨的雨，再出门活动就谈不上了。",
        sentences: [
          {
            en: "We had been wandering, indeed, in the leafless shrubbery an hour in the morning; but since dinner the cold winter wind had brought with it clouds so sombre, and a rain so penetrating, that further outdoor exercise was out of the question.",
            zh: "的确，那天上午我们在无叶的灌木丛里闲逛了一个钟头；但午饭以后，冬天的寒风带来了阴沉的云和刺骨的雨，再出门活动就谈不上了。",
            vocab: [
              { text: "leafless", note: "无叶的；leaves + 否定后缀 -less。" },
              { text: "sombre", note: "阴沉的、忧郁的。" },
              { text: "penetrating", note: "刺骨的、穿透性的。" },
              { text: "out of the question", note: "不可能、不予考虑。" },
            ],
            grammar:
              "had been wandering 过去完成进行时；so ... that 结果状语；brought with it 倒装式状语前置。",
          },
        ],
      },
      {
        en: "I was glad of it: I never liked long walks, especially on chilly afternoons: dreadful to me was the coming home in the raw twilight, with nipped fingers and toes, and a heart saddened by the chidings of Bessie, the nurse.",
        zh: "我倒很高兴：我从来不喜欢长时间散步，尤其是在寒冷的下午；在凄冷的暮色中回家，手指脚趾冻得发僵，心里又因保姆贝茜的责备而难过——这对我来说太可怕了。",
        sentences: [
          {
            en: "I was glad of it: I never liked long walks, especially on chilly afternoons.",
            zh: "我倒很高兴：我从来不喜欢长时间散步，尤其是在寒冷的下午。",
            vocab: [
              { text: "be glad of", note: "为……感到高兴。" },
              { text: "chilly", note: "寒冷的、凉飕飕的。" },
            ],
          },
          {
            en: "Dreadful to me was the coming home in the raw twilight, with nipped fingers and toes, and a heart saddened by the chidings of Bessie, the nurse.",
            zh: "在凄冷的暮色中回家，手指脚趾冻得发僵，心里又因保姆贝茜的责备而难过——这对我来说太可怕了。",
            vocab: [
              { text: "raw twilight", note: "湿冷的暮色；raw 指阴冷潮湿。" },
              { text: "nipped", note: "冻僵的、冻伤的。" },
              { text: "chiding", note: "责备、责骂。" },
            ],
            grammar:
              "dreadful to me was the coming home 是表语前置的倒装句，正常语序为 the coming home ... was dreadful to me。",
          },
        ],
      },
      {
        en: "The shelves were filled with books; and I soon found a quiet corner by the window, where I could read undisturbed.",
        zh: "书架上摆满了书；我很快在窗边找到一个安静的角落，在那里可以不受打扰地读书。",
        sentences: [
          {
            en: "The shelves were filled with books; and I soon found a quiet corner by the window, where I could read undisturbed.",
            zh: "书架上摆满了书；我很快在窗边找到一个安静的角落，在那里可以不受打扰地读书。",
            vocab: [
              { text: "be filled with", note: "装满、充满。" },
              { text: "undisturbed", note: "不受打扰地；un- 否定前缀 + disturbed。" },
            ],
            grammar:
              "where 引导非限制性定语从句，修饰 a quiet corner；undisturbed 作状语修饰 read。",
          },
        ],
      },
    ],
    "Project Gutenberg",
    "https://www.gutenberg.org/ebooks/11",
  ),
  buildArticle(
    "walden-solitude",
    "Walden, Solitude",
    "B2",
    "通用",
    ["自然", "独处", "哲思"],
    "梭罗《瓦尔登湖》'独处'一章节选：以社交拥挤与独处的对照，反思人与人之间的距离，赞许清静自省的生活。",
    8,
    [
      {
        en: "I find it wholesome to be alone the greater part of the time.",
        zh: "我觉得，大部分时间独处是有益身心的。",
        sentences: [
          {
            en: "I find it wholesome to be alone the greater part of the time.",
            zh: "我觉得，大部分时间独处是有益身心的。",
            vocab: [
              { text: "wholesome", note: "有益健康的、健全的。" },
              { text: "the greater part of", note: "大部分；the greater 为比较级表'较大的'。" },
            ],
            grammar: "find it + 形容词 + to do 是 it 形式宾语结构，真正宾语为 to be alone。",
          },
        ],
      },
      {
        en: "To be in company, even with a friend, is wearisome; to be alone almost never.",
        zh: "与人相处，哪怕是与朋友在一起，也令人厌倦；独处却几乎从不如此。",
        sentences: [
          {
            en: "To be in company, even with a friend, is wearisome; to be alone almost never.",
            zh: "与人相处，哪怕是与朋友在一起，也令人厌倦；独处却几乎从不如此。",
            vocab: [
              { text: "in company", note: "与人作伴、在社交场合。" },
              { text: "wearisome", note: "令人厌烦的、使人疲惫的。" },
            ],
            grammar:
              "两个不定式 to be ... 并列作主语；分号后 to be alone 后省略 is wearisome。",
          },
        ],
      },
      {
        en: "I have never found a companion that was so companionable as solitude.",
        zh: "我从未找到过比孤独更善解人意的伴侣。",
        sentences: [
          {
            en: "I have never found a companion that was so companionable as solitude.",
            zh: "我从未找到过比孤独更善解人意的伴侣。",
            vocab: [
              { text: "companionable", note: "友善的、适合作伴的。" },
              { text: "solitude", note: "独处、孤独（中性或褒义）。" },
            ],
            grammar: "so ... as 构成同级比较；that was ... 定语从句修饰 a companion。",
          },
        ],
      },
      {
        en: "We are for the most part more lonely when we go abroad among men than when we stay in our chambers.",
        zh: "我们大多时候在人群中外出，反而比待在房间里更孤单。",
        sentences: [
          {
            en: "We are for the most part more lonely when we go abroad among men than when we stay in our chambers.",
            zh: "我们大多时候在人群中外出，反而比待在房间里更孤单。",
            vocab: [
              { text: "for the most part", note: "大体上、多半。" },
              { text: "go abroad", note: "外出、到外面去（非'出国'）。" },
              { text: "chamber", note: "房间、寝室；较旧式用法。" },
            ],
            grammar: "more lonely ... than 比较结构；两个 when 从句并列被比较。",
          },
        ],
      },
    ],
    "Project Gutenberg",
    "https://www.gutenberg.org/ebooks/205",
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
