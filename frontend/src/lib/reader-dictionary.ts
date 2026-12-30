/**
 * 阅读器划词词典（静态词条，仅用于阅读时的即时释义展示）。
 *
 * 这里只是本机演示词库：词条的中文释义与例句来自参考稿，不写学习记忆、
 * 不进入向量库，也不做网络请求。词库命中后由浮层 / 侧栏渲染，未命中时
 * 回退到语篇自带的 vocabulary.note。词形归一后小写匹配。
 */

export type DictionarySense = {
  pos: string
  meaning: string
}

export type DictionaryEntry = {
  phrase: string
  /** 兼作默认（美音）音标，保留兼容旧调用方。 */
  phonetic: string
  phoneticUs?: string
  phoneticUk?: string
  senses: DictionarySense[]
  example?: string
  exampleTranslation?: string
  related?: string
  level: string
  tags: string[]
}

export type EnglishAccent = "us" | "uk"

const entries: DictionaryEntry[] = [
  {
    phrase: "immortal",
    phonetic: "/ɪˈmɔːrt(ə)l/",
    phoneticUs: "/ɪˈmɔːrt(ə)l/",
    phoneticUk: "/ɪˈmɔːt(ə)l/",
    senses: [
      { pos: "adj.", meaning: "长久的，永恒的，不朽的，流芳百世的" },
      { pos: "n.", meaning: "不朽的人物，名垂千古的人物，神，永生不灭者" },
    ],
    example: "She became immortal through her heroic deed.",
    exampleTranslation: "她因英勇事迹而名垂千古。",
    level: "B2",
    tags: ["生词本", "快速访问"],
  },
  {
    phrase: "fire off",
    phonetic: "/ˈfaɪər ɒf/",
    phoneticUs: "/ˈfaɪər ɔːf/",
    phoneticUk: "/ˈfaɪə ɒf/",
    senses: [{ pos: "v.", meaning: "开（枪、炮）；连续发射；开火，发射；匆忙发出" }],
    example: "Like to fire off a gun at something?",
    exampleTranslation: "想朝什么东西开一枪吗？",
    related: "fired  firing  射击",
    level: "B2",
    tags: ["生词本", "快速访问"],
  },
  {
    phrase: "luminous",
    phonetic: "/ˈluːmɪnəs/",
    phoneticUs: "/ˈluːmɪnəs/",
    phoneticUk: "/ˈluːmɪnəs/",
    senses: [{ pos: "adj.", meaning: "明亮的，发光的，夜光的，（文学）美好的" }],
    example: "Her face was luminous with joy as the cake was brought out.",
    exampleTranslation: "蛋糕端上桌时，她满面笑容，容光焕发。",
    level: "B2",
    tags: ["生词本", "快速访问"],
  },
  {
    phrase: "straightforward",
    phonetic: "/ˌstreɪtˈfɔːwəd/",
    phoneticUs: "/ˌstreɪtˈfɔːrwərd/",
    phoneticUk: "/ˌstreɪtˈfɔːwəd/",
    senses: [
      { pos: "adv.", meaning: "坦率地" },
      { pos: "adj.", meaning: "简单的，易懂的，不复杂的；老实的，坦率的，直接的" },
    ],
    example:
      "The instructions are straightforward: just mix the ingredients and bake for ten minutes.",
    exampleTranslation: "这些说明很直白：只需混合所有材料，烤十分钟即可。",
    level: "B2",
    tags: ["生词本", "快速访问"],
  },
  {
    phrase: "universally acknowledged",
    phonetic: "/ˌjuːnɪˈvɜːsəli əkˈnɒlɪdʒd/",
    phoneticUs: "/ˌjuːnɪˈvɜːrsəli əkˈnɑːlɪdʒd/",
    phoneticUk: "/ˌjuːnɪˈvɜːsəli əkˈnɒlɪdʒd/",
    senses: [{ pos: "adj.", meaning: "普遍公认的，举世公认的" }],
    example: "It is a truth universally acknowledged.",
    exampleTranslation: "这是一条举世公认的真理。",
    level: "B2",
    tags: ["生词本"],
  },
  {
    phrase: "in possession of",
    phonetic: "/ɪn pəˈzeʃn ɒv/",
    phoneticUs: "/ɪn pəˈzeʃn əv/",
    phoneticUk: "/ɪn pəˈzeʃn ɒv/",
    senses: [{ pos: "prep.", meaning: "拥有，持有（某物）；占据" }],
    example: "Only a person in possession of a valid ticket may enter the VIP lounge.",
    exampleTranslation: "只有持有有效票的人才能进入贵宾休息室。",
    level: "B2",
    tags: ["生词本"],
  },
  {
    phrase: "vulnerable",
    phonetic: "/ˈvʌlnərəbl/",
    phoneticUs: "/ˈvʌlnərəbl/",
    phoneticUk: "/ˈvʌlnərəbl/",
    senses: [{ pos: "adj.", meaning: "脆弱的，易受伤害的，易受攻击的" }],
    example: "The fragile bridge is vulnerable to heavy traffic.",
    exampleTranslation: "这座脆弱的桥梁容易受到重型车流的损害。",
    level: "B2",
    tags: ["生词本", "快速访问"],
  },
  {
    phrase: "turn over",
    phonetic: "/tɜːrn ˈoʊvər/",
    phoneticUs: "/tɜːrn ˈoʊvər/",
    phoneticUk: "/tɜːn ˈəʊvə/",
    senses: [
      { pos: "v.", meaning: "翻阅；移交；翻身；（在心里）反复琢磨；翻转" },
      { pos: "n.", meaning: "营业额" },
    ],
    example: "She turned over the idea until she found a workable plan.",
    exampleTranslation: "她反复琢磨这个想法，直到找到一个可行的方案。",
    level: "B2",
    tags: ["生词本"],
  },
  {
    phrase: "feel like",
    phonetic: "/fiːl laɪk/",
    phoneticUs: "/fiːl laɪk/",
    phoneticUk: "/fiːl laɪk/",
    senses: [{ pos: "v.", meaning: "想要，有……的念头；感觉像；摸起来像" }],
    example: "I feel like going for a walk after lunch.",
    exampleTranslation: "午饭后我想去散个步。",
    level: "A2",
    tags: ["生词本"],
  },
  {
    phrase: "advantages",
    phonetic: "/ədˈvɑːntɪdʒɪz/",
    phoneticUs: "/ədˈvæntɪdʒɪz/",
    phoneticUk: "/ədˈvɑːntɪdʒɪz/",
    senses: [{ pos: "n.", meaning: "优势，有利条件，益处；优点；有利因素" }],
    example: "Living near the office has its advantages: you save time on the commute.",
    exampleTranslation: "住在办公室附近有好处：通勤省时。",
    level: "B1",
    tags: ["生词本"],
  },
  {
    phrase: "at once",
    phonetic: "/ət wʌns/",
    phoneticUs: "/ət wʌns/",
    phoneticUk: "/ət wʌns/",
    senses: [{ pos: "adv.", meaning: "立刻，马上；同时" }],
    example: "The fire alarm sounded, and everyone left the building at once.",
    exampleTranslation: "火警响了，大家立刻离开了大楼。",
    level: "A2",
    tags: ["生词本"],
  },
  {
    phrase: "saw",
    phonetic: "/sɔː/",
    phoneticUs: "/sɔː/",
    phoneticUk: "/sɔː/",
    senses: [
      { pos: "n.", meaning: "锯；格言，谚语" },
      { pos: "v.", meaning: "锯开；see 的过去式" },
    ],
    example: "I saw a familiar face at the airport last week.",
    exampleTranslation: "上周我在机场看到了一张熟悉的面孔。",
    level: "A2",
    tags: ["生词本"],
  },
  {
    phrase: "carry-on",
    phonetic: "/ˈkæri ɒn/",
    phoneticUs: "/ˈkæri ɑːn/",
    phoneticUk: "/ˈkæri ɒn/",
    senses: [
      { pos: "n.", meaning: "随身行李，手提行李（可带上客舱的行李）" },
      { pos: "v.", meaning: "随身携带；（飞机）手提上机" },
    ],
    example: "Your carry-on bag must not exceed 7 kg.",
    exampleTranslation: "你的随身行李不能超过 7 公斤。",
    level: "B2",
    tags: ["生词本"],
  },
  {
    phrase: "boarding pass",
    phonetic: "/ˈbɔːrdɪŋ pæs/",
    phoneticUs: "/ˈbɔːrdɪŋ pæs/",
    phoneticUk: "/ˈbɔːdɪŋ pɑːs/",
    senses: [{ pos: "n.", meaning: "登机牌" }],
    example: "Please show your boarding pass at the gate.",
    exampleTranslation: "请在登机口出示登机牌。",
    level: "B1",
    tags: ["生词本"],
  },
  {
    phrase: "check in",
    phonetic: "/tʃek ɪn/",
    phoneticUs: "/tʃek ɪn/",
    phoneticUk: "/tʃek ɪn/",
    senses: [{ pos: "v.", meaning: "（在机场/酒店）办理值机；登记入住" }],
    example: "You can check in online before you arrive.",
    exampleTranslation: "你抵达前可以在线值机。",
    level: "A2",
    tags: ["生词本"],
  },
  {
    phrase: "baggage",
    phonetic: "/ˈbæɡɪdʒ/",
    phoneticUs: "/ˈbæɡɪdʒ/",
    phoneticUk: "/ˈbæɡɪdʒ/",
    senses: [{ pos: "n.", meaning: "行李，皮箱" }],
    example: "Please collect your baggage from the carousel after the flight.",
    exampleTranslation: "下飞机后请到行李转盘提取行李。",
    level: "B1",
    tags: ["生词本"],
  },
  {
    phrase: "luggage",
    phonetic: "/ˈlʌɡɪdʒ/",
    phoneticUs: "/ˈlʌɡɪdʒ/",
    phoneticUk: "/ˈlʌɡɪdʒ/",
    senses: [{ pos: "n.", meaning: "行李（不可数）" }],
    example: "She packed her luggage the night before the trip.",
    exampleTranslation: "她在旅行前一晚收拾好了行李。",
    level: "A2",
    tags: ["生词本"],
  },
  {
    phrase: "terminal",
    phonetic: "/ˈtɜːrmənl/",
    phoneticUs: "/ˈtɜːrmənl/",
    phoneticUk: "/ˈtɜːmɪnl/",
    senses: [
      { pos: "n.", meaning: "终点（站）；终端；航站楼" },
      { pos: "adj.", meaning: "末端的；终端的；晚期的（疾病）" },
      { pos: "adv.", meaning: "极度地；晚期地" },
    ],
    example: "Our flights arrive at different terminals, so meet me at Terminal 3.",
    exampleTranslation: "我们的航班到达不同航站楼，请在 3 号航站楼会合。",
    related: "terminate  结束  terminus  终点",
    level: "B2",
    tags: ["生词本"],
  },
]

function normalize(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[’']/g, "'")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}

const index = new Map(entries.map((entry) => [normalize(entry.phrase), entry]))

/** 词库命中返回完整词条；未命中返回 undefined，由调用方回退语篇注释。 */
export function lookupReaderDictionary(phrase: string): DictionaryEntry | undefined {
  return index.get(normalize(phrase))
}

/** 按口音取音标；缺少分口音音标时回退到词条默认音标。 */
export function getDictionaryPhonetic(
  entry: DictionaryEntry | undefined,
  accent: EnglishAccent,
): string {
  if (!entry) {
    return ""
  }
  return (accent === "uk" ? entry.phoneticUk : entry.phoneticUs) ?? entry.phonetic
}
