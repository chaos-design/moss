import type { SceneCategory } from "@/lib/demo-data"
import type { ExpressionImportItem } from "@/lib/expression-library-schema"
import type { IdiomaticExpressionContext } from "@/lib/idiomatic-expressions"

/**
 * 手写真实语料包：表达库导入与演示模式生成的「打底数据」。
 *
 * 设计目标：替换掉 demo 模式返回的「演示数据：…」占位句，让本地/演示环境也
 * 能看到一条表达完整的 12 字段结构（含义、语义推导、来源、例句+译文、用法、
 * 记忆提示、拓展例句、类型、场景、语境）。所有表达均为真实地道英语，例句、
 * 译文与讲解由人工整理，非生成式占位。
 *
 * 归属：与 `expression-library.generated.json`（内置词库）解耦，这里是被用户
 * 「导入」的候选语料，经 `/api/expressions` 落库后即为 `source: "imported"`。
 * 清空导入数据后可再次导入本包，作为可重复使用的真实语料基线。
 */

/** 不含 clientId（由 createImportedExpressionItem 生成），可整体喂给 JSON 导入解析。 */
type SeedInput = Omit<ExpressionImportItem, "clientId">

const seed: SeedInput[] = [
  {
    phrase: "call it a day",
    meaning: "收工；今天就做到这里",
    why: "把当天已完成的工作量算作『完整的一天』，表示本轮可以结束、不再继续。",
    origin: "源自美式英语的工作日表达，约 19 世纪中叶开始流行，指结束当天工作。",
    example: "We've finished the urgent tasks, so let's call it a day.",
    exampleTranslation: "紧急任务都做完了，今天就到此为止吧。",
    sceneCategory: "work" as SceneCategory,
    context: "日常" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "常用于一天工作结束、不再继续；也可用于放弃某项进行到一半的事。",
    memoryTip: "把『day 画上句号』的画面绑到『收工』上，容易记住。",
    examples: [
      {
        text: "I'm exhausted from the hike, so we might as well call it a day.",
        translation: "远足把我累坏了，我们干脆今天就别走了。",
      },
      {
        text: "The meeting dragged on for hours before anyone thought to call it a day.",
        translation: "会议拖了好几个小时，才有人提议结束。",
      },
    ],
  },
  {
    phrase: "hit the road",
    meaning: "动身；启程；上路",
    why: "把『踏上公路』的动作引申为开始一段路程或离开某地。",
    origin: "美国口语，最早与公路旅行相关，后泛指『出发、动身』。",
    example: "The sun is coming up—time to hit the road.",
    exampleTranslation: "天亮了，该出发了。",
    sceneCategory: "transport" as SceneCategory,
    context: "日常" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "口语化，指开始旅行或离开；与 hit the sack（去睡觉）易混，注意语境区分。",
    memoryTip: "road=路，hit 有『开始接触』的语感，合起来即『上路』。",
    examples: [
      {
        text: "We hit the road at dawn to beat the traffic.",
        translation: "我们清晨出发，好避开高峰车流。",
      },
      {
        text: "Pack your bags; we'll hit the road early tomorrow morning.",
        translation: "收拾好东西，明早我们就启程。",
      },
    ],
  },
  {
    phrase: "under the weather",
    meaning: "身体不舒服；有点生病",
    why: "把『天气』作为身体状态的外因，暗示情绪低落、没精神、小恙。",
    origin: "一说源自海员在恶劣天气里身体不适的说法，后泛化为『小病、不适』。",
    example: "I'm feeling a bit under the weather today, so I'll stay home.",
    exampleTranslation: "我今天有点不舒服，就待在家里吧。",
    sceneCategory: "health" as SceneCategory,
    context: "日常" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "委婉表达小恙或疲惫，语气轻；若症状明显则用别的说法。",
    memoryTip: "『天气』压下来人就会蔫，对应精神不佳的画面。",
    examples: [
      {
        text: "She called in sick because she was feeling under the weather.",
        translation: "她因身体不适请了病假。",
      },
      {
        text: "If you're under the weather, just take it easy this weekend.",
        translation: "你要是有点不舒服，这周末就好好休息。",
      },
    ],
  },
  {
    phrase: "a piece of cake",
    meaning: "易如反掌；小菜一碟",
    why: "蛋糕软、易分易吃，用来形容某件事做起来毫不费力。",
    origin: "英语常用喻体『蛋糕』表轻松，20 世纪起广泛使用。",
    example: "The final exam was a piece of cake for her.",
    exampleTranslation: "对她来说，期末考易如反掌。",
    sceneCategory: "learning" as SceneCategory,
    context: "通用" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "形容任务轻松、毫无难度；语气偏褒义/鼓励。",
    memoryTip: "把『蛋糕好拿好切』的画面绑到『简单』上。",
    examples: [
      {
        text: "Assembling the furniture was a piece of cake.",
        translation: "组装这件家具毫不费力。",
      },
      {
        text: "Don't worry, the test will be a piece of cake.",
        translation: "别担心，考试很简单。",
      },
    ],
  },
  {
    phrase: "break the ice",
    meaning: "打破僵局；缓和初次见面的尴尬",
    why: "『冰面』象征人际隔阂，敲开它即让气氛流动起来。",
    origin: "源自船队破冰开路之意，后引申为化解社交拘谨。",
    example: "He told a joke to break the ice at the meeting.",
    exampleTranslation: "他在会上讲个笑话来缓和气氛。",
    sceneCategory: "social" as SceneCategory,
    context: "职场" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "用于初次见面、冷场时主动开启话题；常与 make 连用：make an icebreaker。",
    memoryTip: "冰块=冷场，敲开=破冰开口的画面。",
    examples: [
      {
        text: "The team ran some icebreaker games on the first day.",
        translation: "团队第一天玩了些破冰游戏。",
      },
      {
        text: "A little humor goes a long way to break the ice.",
        translation: "一点幽默就能有效缓解尴尬。",
      },
    ],
  },
  {
    phrase: "keep an eye on",
    meaning: "留意；照看；密切关注",
    why: "用『眼睛盯住』表示持续关注某人或某事的状态。",
    origin: "固定搭配，eye 取『视觉关注』义，搭配 keep 强调持续。",
    example: "Could you keep an eye on my bag while I check out?",
    exampleTranslation: "我结账时，麻烦帮我看一下包好吗？",
    sceneCategory: "social" as SceneCategory,
    context: "通用" as IdiomaticExpressionContext,
    kind: "collocation" as const,
    usage: "后接人或事，强调『随时注意』；也可写成 keep a close eye on。",
    memoryTip: "把『眼皮下的注视』绑到『照看』上。",
    examples: [
      {
        text: "Keep an eye on the weather before we leave.",
        translation: "出发前留意一下天气。",
      },
      {
        text: "The nurse will keep an eye on the patient overnight.",
        translation: "护士整夜都会关注患者的情况。",
      },
    ],
  },
  {
    phrase: "cut corners",
    meaning: "偷工减料；省事走捷径",
    why: "比喻把该走的『角』切掉，省略必要步骤，往往牺牲质量。",
    origin: "原指制造零件时省去边角工序，后泛化为『偷懒省工』。",
    example: "They cut corners on safety checks, which is a bad idea.",
    exampleTranslation: "他们在安全检查上偷工减料，这很糟糕。",
    sceneCategory: "work" as SceneCategory,
    context: "职场" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "含贬义，暗示因省事而留下隐患；后接 on 引出被省略的部分。",
    memoryTip: "『切掉拐角=省略步骤』的画面绑到偷工减料上。",
    examples: [
      {
        text: "If you cut corners on the details, the project will suffer.",
        translation: "细节上偷工减料，项目就会受影响。",
      },
      {
        text: "Cheap labor is not worth it if it means cutting corners.",
        translation: "如果意味着偷工减料，廉价人工并不划算。",
      },
    ],
  },
  {
    phrase: "make ends meet",
    meaning: "收支相抵；勉强维持生计",
    why: "把『支出端』与『收入端』两端拉平，形容钱刚好够用、不宽裕。",
    origin: "财务比喻，两端（income 与 expense）勉强接上。",
    example: "With the new rent, we can barely make ends meet.",
    exampleTranslation: "房租一涨，我们几乎入不敷出。",
    sceneCategory: "housing" as SceneCategory,
    context: "日常" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "形容财务紧张、刚好够用；常见否定/勉强语气。",
    memoryTip: "两端相接=收支刚好打平的画面。",
    examples: [
      {
        text: "Salaries here are too low to make ends meet.",
        translation: "这里的工资太低，不够生活。",
      },
      {
        text: "She lives frugally so the family can make ends meet.",
        translation: "她生活节俭，好让全家收支平衡。",
      },
    ],
  },
  {
    phrase: "in hot water",
    meaning: "陷入麻烦；处境尴尬",
    why: "『热水』象征烫手、难处理，被卷入即表示惹上麻烦。",
    origin: "英语惯用隐喻，hot water 喻棘手处境。",
    example: "He's in hot water after missing the deadline.",
    exampleTranslation: "错过截止日后，他惹上大麻烦了。",
    sceneCategory: "emergency" as SceneCategory,
    context: "职场" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "常搭配 get into / out of hot water，表示陷入或摆脱麻烦。",
    memoryTip: "『烫手=难收拾』的画面绑到惹麻烦上。",
    examples: [
      {
        text: "The company is in hot water over the scandal.",
        translation: "公司因这起丑闻陷入困境。",
      },
      {
        text: "Tell the truth, or you'll be in hot water.",
        translation: "说实话，否则你要惹上麻烦。",
      },
    ],
  },
  {
    phrase: "red tape",
    meaning: "官僚程序；繁文缛节",
    why: "旧时官方文件用红绳（red tape）捆扎，后象征僵化、繁琐的行政手续。",
    origin: "17 世纪档案室用红绳封卷，引申为『死板的行政程序』。",
    example: "The red tape in this department slows everything down.",
    exampleTranslation: "这个部门的一堆繁文缛节拖慢了一切。",
    sceneCategory: "services" as SceneCategory,
    context: "职场" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "多指让人厌烦的官方程序；cut red tape 即『简化手续』。",
    memoryTip: "红绳捆文件=被行政流程束缚的画面。",
    examples: [
      {
        text: "We fought through months of red tape to get the permit.",
        translation: "我们花了好几个月才跨过繁琐手续拿到许可。",
      },
      {
        text: "Too much red tape can discourage small businesses.",
        translation: "过多的繁文缛节会打击小企业的积极性。",
      },
    ],
  },
  {
    phrase: "learn the ropes",
    meaning: "熟悉门道；学会基本操作",
    why: "水手必须熟记船上绳缆（ropes）的用法，后泛指掌握一门工作的套路。",
    origin: "源自航海用语，rope 指船上各类绳索与操作。",
    example: "It takes a while to learn the ropes in a new job.",
    exampleTranslation: "在新岗位上手要一段时间。",
    sceneCategory: "work" as SceneCategory,
    context: "职场" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "指从零熟悉规则/流程；与 show sb the ropes 配套。",
    memoryTip: "把『认绳缆』绑到『入门规矩』上。",
    examples: [
      {
        text: "My mentor showed me the ropes during my first week.",
        translation: "我第一周，师傅带我熟悉了门道。",
      },
      {
        text: "Don't worry, you'll learn the ropes quickly.",
        translation: "别急，你很快就能上手。",
      },
    ],
  },
  {
    phrase: "rule of thumb",
    meaning: "经验法则；粗略的判断标准",
    why: "『拇指量法』是凭拇指宽度做的粗略估计，后泛指凭经验的简易规则。",
    origin: "一说来自工匠用拇指粗细做粗略丈量。",
    example: "A good rule of thumb is to save ten percent of your income.",
    exampleTranslation: "一个实用的经验法则是存下收入的 10%。",
    sceneCategory: "learning" as SceneCategory,
    context: "通用" as IdiomaticExpressionContext,
    kind: "idiom" as const,
    usage: "强调『不是精确公式，而是经验判断』；后接 to/for 说明用途。",
    memoryTip: "拇指一量=粗略标准，对应经验规则。",
    examples: [
      {
        text: "By a rule of thumb, cook pasta for ten minutes.",
        translation: "经验上，意面煮十分钟左右即可。",
      },
      {
        text: "That's a useful rule of thumb, but not a law.",
        translation: "这是个有用的经验法则，但不是铁律。",
      },
    ],
  },
]

/** 按短语（归一化）查找种子条目，供演示生成回退时给出真实字段。 */
export function findSeedExpression(phrase: string): SeedInput | undefined {
  const key = phrase.trim().toLocaleLowerCase()
  return seed.find((item) => item.phrase.trim().toLocaleLowerCase() === key)
}

export const expressionLibrarySeed: readonly SeedInput[] = seed
