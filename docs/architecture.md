# Moss 系统架构

> 状态：当前实现基线
> 适用范围：Web 应用、学习记忆、Supabase、AI、ASR 与 TTS

## 1. 架构目标

Moss 是本地优先、记忆驱动的英语学习工作区。架构优先保证：

- 学习交互先在本机完成，云端故障不丢失当前操作。
- 每次模型请求只使用当前任务需要的最少上下文。
- 用户数据、模型配置和原始音频具有清晰且互不混淆的所有权。
- Web、AI、数据库、ASR 和 TTS 可独立部署、观测和降级。
- 领域规则保持纯函数化，UI 与外部服务只负责交互和适配。

## 2. 系统上下文

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#E8F3F1","primaryTextColor":"#123F35","primaryBorderColor":"#258A72","lineColor":"#686860","secondaryColor":"#FFF3E8","tertiaryColor":"#EEF2FF"}}}%%
flowchart LR
    Learner[学习者] -->|HTTPS| Moss[Moss Web 应用]
    Moss -->|Auth, RPC, Realtime| Supabase[(Supabase)]
    Moss -->|HTTPS, 服务端调用| AI[AI Provider]
    Moss -->|loopback, HTTP API 接入| ElevenLabs[ElevenLabs Adapter :5583]
    ElevenLabs -->|HTTPS| ElevenLabsApi[ElevenLabs API]
    Moss -->|loopback, HTTP API 接入| FishAudio[Fish Audio Adapter :5584]
    FishAudio -->|HTTPS| FishAudioApi[Fish Audio API]
    Learner -->|PCM over WebSocket| ASR[本地 ASR 服务]
    Learner -->|HTTP audio/wav| TTS[本地 TTS 网关]
    TTS --> Kokoro[Kokoro]
    TTS --> Audio8[Audio8 Sidecar]
    TTS --> CosyVoice[CosyVoice Sidecar]
```

浏览器只直接访问 Next.js、Supabase 公共接口以及明确配置的本机语音服务。AI 密钥不会
进入学习记忆；TTS sidecar 不对浏览器暴露；原始麦克风音频不持久化。

## 3. 容器与职责

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#E8F3F1","primaryTextColor":"#123F35","primaryBorderColor":"#258A72","lineColor":"#686860","secondaryColor":"#FFF3E8","tertiaryColor":"#EEF2FF"}}}%%
flowchart TB
    subgraph Browser[浏览器]
        Pages[App Router 页面]
        Workspaces[Feature Workspaces]
        Provider[LearningMemoryProvider]
        Local[(版本化 localStorage)]
        Speech[ASR/TTS 浏览器适配器]
        Pages --> Workspaces
        Workspaces --> Provider
        Provider --> Local
        Workspaces --> Speech
    end

    subgraph Next[Next.js 服务]
        Proxy[认证 Proxy]
        Routes[API Route Handlers]
        Domain[领域与解析逻辑]
        MemoryFacade[服务端记忆门面]
        Limits[限流与错误归一化]
        Proxy --> Routes
        Routes --> Limits
        Routes --> Domain
        Routes --> MemoryFacade
    end

    subgraph Data[数据平台]
        Auth[Supabase Auth]
        Database[(PostgreSQL + RLS)]
        Vector[(pgvector)]
        Realtime[Realtime]
    end

    subgraph Voice[本地语音平面]
        ASR[ASR :5580]
        Gateway[TTS Gateway :5578]
        Audio8[Audio8 :5582]
        CosyVoice[CosyVoice :5581]
        ElevenLabs[ElevenLabs Adapter :5583]
        FishAudio[Fish Audio Adapter :5584]
        Gateway --> Audio8
        Gateway --> CosyVoice
    end

    Browser -->|同源 HTTP| Next
    Proxy --> Auth
    Provider -->|快照 RPC| Database
    Provider <-->|变更通知| Realtime
    MemoryFacade --> Database
    MemoryFacade --> Vector
    Routes -->|推理| AI[AI Provider]
    Routes -->|语音转发| VoiceAPI[OpenAI 兼容语音接口]
    Routes -->|可选语音转发| ElevenLabs
    ElevenLabs -->|HTTPS| ElevenLabsApi[ElevenLabs API]
    Routes -->|可选语音转发| FishAudio
    FishAudio -->|HTTPS| FishAudioApi[Fish Audio API]
    Speech -->|WebSocket| ASR
    Speech -->|HTTP| Gateway
    Speech -->|浏览器引擎| WebSpeech[系统 SpeechRecognition / speechSynthesis]
```

| 容器 | 负责 | 不负责 |
| --- | --- | --- |
| App Router | 路由、布局、metadata、HTTP 边界 | 学习算法、持久化细节 |
| Feature Workspaces | 页面工作流与交互状态 | 跨功能基础设施 |
| Learning Memory | 记忆领域模型、合并、调度、本地优先写入 | 模型配置、原始音频 |
| API Route Handlers | 校验、认证、限流、错误映射、用例编排 | UI 状态、直接拼 SQL |
| Memory Server Facade | RAG 召回、Prompt 组装、长期记忆写入 | HTTP 响应 |
| Supabase | 身份、RLS 数据、向量检索、跨设备事件 | 浏览器模型密钥 |
| Speech Gateway Facade | 校验语音端点、构造上游请求、归一化错误 | 学习状态、音频保存 |
| ASR | PCM 分段和中英识别 | 对话推理、音频保存 |
| TTS Gateway | 统一合成协议、缓存、引擎路由 | 学习状态 |
| ElevenLabs Adapter | OpenAI 兼容语音契约到 ElevenLabs 的翻译、密钥隔离 | 默认启动、学习状态、音频保存 |
| Fish Audio Adapter | OpenAI 兼容语音契约到 Fish Audio 的翻译、密钥隔离 | 默认启动、学习状态、音频保存 |

## 4. 代码依赖方向

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#E8F3F1","primaryTextColor":"#123F35","primaryBorderColor":"#258A72","lineColor":"#686860","secondaryColor":"#FFF3E8","tertiaryColor":"#EEF2FF"}}}%%
flowchart LR
    App[app] --> Features[features]
    App --> Shared[components]
    App --> Server[lib/server]
    Features --> Shared
    Features --> Domain[lib domain]
    Shared --> UI[components/ui]
    Shared --> Domain
    Server --> Domain
    Domain --> Adapters[lib adapters]
```

约束：

1. `components/ui` 不导入业务 feature。
2. `lib` 的领域算法不依赖 React、DOM 或路由。
3. 浏览器模块不得导入 `node:*` 或服务端密钥。
4. Route Handler 通过门面调用记忆能力，不直接访问 embedding 或向量表。
5. 跨路由基础设施放在 `frontend/src/lib/server/`，并保持无 React 依赖。
6. Python sidecar 通过协议隔离，前端不依赖具体模型 SDK。
7. 浏览器永远不直接请求第三方语音服务：`/api/speech/*` 负责端点校验、限流与转发，浏览器只
   持有同源路径。语音接入配置属于设备级偏好，不进入学习记忆、日志或 Supabase。
8. 任何进入界面的错误文案都必须先经过 `frontend/src/lib/user-error.ts`。Route Handler 的
   `error.message` 经过服务端审校，可直接信任；浏览器 `fetch` 失败、非 JSON 响应体、
   Supabase SDK 与媒体元素错误都是技术输出，必须归一化后才能进入 toast、对话记录或本机存储。
   归一化规则见 [`api.md`](api.md#客户端错误文案)。
9. `app/error.tsx` 与 `app/global-error.tsx` 是渲染期最后一道边界。`global-error.tsx` 替换根布局，
   因此不得依赖应用外壳：只用内联样式，不导入共享组件或主题变量。

### 4.1 对话前端边界

```mermaid
flowchart LR
    View[conversation-workspace] --> Facade[use-voice-conversation]
    Facade --> Machine[conversation-machine]
    Facade --> Transport[conversation-transport]
    Facade --> Sessions[use-conversation-sessions]
    Facade --> Voice[use-voice-call-runtime]
    Transport --> Api[Conversation API]
    Sessions --> Local[(localStorage)]
    Sessions --> Sync[Conversation sync API]
    Sync --> Database[(Supabase conversations)]
    Voice --> ASR[ASR adapter]
    Voice --> TTS[TTS adapter]
```

- `conversation-workspace` 只渲染状态并转发用户操作。
- `use-voice-conversation` 是稳定 facade，编排一次对话回合，不拥有传输或持久化细节。
- `conversation-machine` 定义纯状态和事件转换，可在没有 React/DOM 的环境中测试。
- `conversation-transport` 构造最小请求、处理模型配置信封轮换并归一化失败。
- `use-conversation-sessions` 负责本地优先的保存、恢复、完成、切换和删除；登录后按稳定客户端
  ID 幂等同步，云端失败不阻塞当前对话。浏览器保留全部有效本地会话；云端读取按固定页大小
  分批进行，并由同步层自动读取到末页。
- `use-voice-call-runtime` 独占麦克风、ASR、TTS、静默提醒和媒体资源释放。

## 5. 核心数据流

### 5.1 对话与记忆

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#E8F3F1","primaryTextColor":"#123F35","primaryBorderColor":"#258A72","lineColor":"#686860","secondaryColor":"#FFF3E8","tertiaryColor":"#EEF2FF"}}}%%
sequenceDiagram
    actor U as 学习者
    participant UI as Conversation Workspace
    participant API as Conversation API
    participant MEM as Memory Facade
    participant DB as Supabase
    participant LLM as AI Provider

    U->>UI: 提交文字或 ASR final
    UI->>UI: 构造短期记忆与本地候选记忆
    UI->>API: 场景、最近消息、最小记忆上下文
    API->>API: 校验、认证、限流
    API->>MEM: 解析并召回长期记忆
    MEM->>DB: 可选 embedding RPC
    DB-->>MEM: 当前用户相关记忆
    API->>LLM: 稳定 Prompt + 运行时上下文
    LLM-->>API: 结构化回复
    API->>API: 解析、Markdown/Emoji 清理
    API-->>UI: 英文主回复 + 中文辅助反馈
    UI->>UI: 立即更新本地学习记忆
    UI->>DB: 登录后同步结构化快照
    API->>MEM: 异步价值记忆写入
```

RAG 或向量写入失败不会推翻已成功生成的对话。客户端提交的记忆与数据库召回内容都视为
不可信数据，只能用于创造找回机会，不能覆盖系统规则。

### 5.2 语音

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#E8F3F1","primaryTextColor":"#123F35","primaryBorderColor":"#258A72","lineColor":"#686860","secondaryColor":"#FFF3E8","tertiaryColor":"#EEF2FF"}}}%%
flowchart LR
    Mic[麦克风] --> DSP[浏览器滤波、门控、16 kHz PCM]
    DSP --> Router{ASR 接入}
    Router --> MossASR[Moss ASR WebSocket]
    Router --> FunASR[FunASR 2-pass WebSocket]
    Router --> SpeechAPI[POST /api/speech/asr]
    Router --> WebSpeech[浏览器 SpeechRecognition]
    MossASR --> Final[中英 final 文本]
    FunASR --> Final
    WebSpeech --> Final
    SpeechAPI --> Final
    Final --> Conversation[对话用例]
    Conversation --> Reply[英文回复]
    Reply --> Player[TtsClientPlayer]
    Player --> Gateway[TTS Gateway]
    Player --> SpeechTTS[POST /api/speech/tts]
    Gateway --> Engine{引擎路由}
    Engine --> Kokoro
    Engine --> Audio8
    Engine --> CosyVoice
    SpeechTTS --> External[OpenAI 兼容语音接口]
    Gateway -. 不可达 .-> BrowserVoice[系统 speechSynthesis]
    SpeechTTS -. 不可达 .-> BrowserVoice
```

语音模式拥有麦克风；文字与语音输入互斥。用户再次开口会取消旧推理和播报。结束通话、
权限拒绝或组件卸载时必须释放所有媒体轨道。

接入方式由 `moss:speech-config:v1` 决定，`use-asr-session` 是唯一入口：本机流式服务仍是默认，
连接失败时在当前会话内回退到浏览器引擎；`api` 接入由同源 `/api/speech/*` 代理转发，浏览器
不直接持有第三方调用路径。

## 6. 数据所有权

| 数据 | 主副本 | 同步/传输 | 保留规则 |
| --- | --- | --- | --- |
| 内置场景与表达内容 | `demo-data.ts`、`conversation-scenes.ts`、`idiomatic-expressions.ts`、`expression-library.generated.json`、`shadowing-dialogues.ts` | 随 Web 构建发布，不写入用户快照 | 场景 ID 稳定；内置词库 1170 条（270 审校 + 900 场景补充）按 10 类场景归档；词源有争议时明确标注 |
| 用户导入表达 | 云端 `expression_library_items` 表为准，本机 `moss:expression-library:v1:<userId>` 为离线缓存 | 先经 `/api/expressions` 分批写入并确认 `stored`，成功后才更新本机；失败/未登录/演示模式报错且不改本机 | RLS 用户隔离；同一用户、场景和规范化表达幂等更新；译文、用法、记忆提示随行持久化，拓展例句以原生数组写入 jsonb 列 |
| 学习记忆快照 | `moss:learning-memory:v1:<userId>` | Supabase 快照与 Realtime | 本地优先，按身份隔离 |
| 学习进度与问题分析 | 学习记忆中的 `sceneProgress`、`items` 和 `events` | 随学习记忆快照同步 | 事件按 ID 合并并完整保留；地图、场景库和分析页只派生真实记录，空数据展示空状态 |
| 表达学习记忆 | 学习记忆中的 `items` 与 `expression`/`review` 事件 | 随学习记忆快照同步，并经 `/api/memory-documents` 写向量记忆 | `sceneId` 使用词库分类而非场景 ID，因此不写入 `sceneProgress`，不影响场景完成度；词库学习完成一条（含闪卡/填空/听写）与艾宾浩斯循环都经 `recordExpressionStudy`/`rateReview` 写入这里，`expressionStudy.progress` 只保留词库内的轻量状态，不再需要手动「加入长期记忆」才能进复习队列；随机抽样不落盘 |
| 地道表达学习组织 | 学习记忆快照的 `expressionStudy`（收藏、分组、逐条进度、筛选位置） | 随学习记忆快照经 `sync_learning_memory` 跨设备同步；不写入向量记忆 | 按表达身份（`sceneCategory:规范化短语`）记账；收藏/分组用「按 key LWW + 墓碑」合并，取消收藏能跨设备传播；进度 `reviews` 取两侧最大值，避免重试重复计数；推荐分组只由词库和进度派生，加入后写成普通分组 |
| 回想尝试 | 学习记忆中的 `recall` 事件 | 仅随学习记忆快照同步，不写向量记忆 | 记录线索到揭示答案的实际时长；刻意不判定成败，也不改写强度与间隔，因此不计入薄弱点 |
| 对话回合身份 | 学习记忆事件中的 `conversation.turnId` | 随学习记忆快照同步 | 回合以学习者消息 ID 为主键：重试改写同一回合而不是追加新回合，删除回合按事件记录的增量精确回滚，因此重试不会被计成两次练习 |
| 学习提醒与句子列表 | 学习记忆中的 `items` | 不单独同步，按 `nextReviewAt`、类型和来源派生 | 展示完整本地记录；不创建通知或句子副本 |
| 在线阅读语篇与进度 | 内置语篇随构建发布；用户导入语篇以云端 `reading_user_articles` 为准（`source` 可为 `imported` 或外部来源 `external`，附 `source_label`/`source_url`），本机 `moss:reading-articles:v1` 为离线缓存；阅读进度以云端 `reading_progress` 与本机 `moss:reading-state:v1:<userId>` 双写，`view` 为 `scroll`/`single`/`paired` | 先经 `/api/reading/articles` 与 `/api/reading/progress` 写入并确认，失败保留本机与草稿；进度云同步失败不回滚 | RLS 用户隔离；语篇按 `user_id + client_id` 幂等，进度按 `user_id + article_key` 幂等；页码由段落索引派生，切视图保留位置；点词/翻页/导航不记学习事件，只有「加入复习」经表达学习写入记忆快照 |
| 阅读相关词组 | 云端 `reading_word_notes` 表为准（含 `starred` 收藏标记），本机 `moss:reading-word-notes:v1:<userId>` 为离线缓存 | 本地优先，再经 `/api/reading/word-notes` 同步；失败保留本机并标记未同步 | 按 `user_id + article_key + normalized_phrase` 幂等；删除写 `deleted_at` 墓碑；相关词组按 LWW 整数组合并；不进入 `expression_library_items`、学习记忆或向量库 |
| 阅读整段 AI 句法分析 | 仅本次请求的段落文本与句法备注；结果只在「句子」页签内存展示 | 经 `/api/reading/analyze` 推理，不落盘、不进入学习记忆 | 模型配置仅以加密信封进入同源推理 API；演示模式返回基于原句备注的结构化降级分析；点按分析不记学习事件 |
| 阅读设备偏好 | 浏览器 `moss:reading-prefs:v1` | 不同步 | 字号右侧页签与双页栏宽为设备级偏好，不进入 Supabase、学习事件或日志 |
| 匿名学习记忆 | `moss:learning-memory:v1` | 不同步 | 登录迁移后删除匿名键 |
| 对话历史 | `moss:conversation-history:v1` | 当前不上传 | 本地会话恢复 |
| 对话交互偏好 | `moss:conversation-prefs:v1` | 不同步；仅导师模式枚举随推理请求发送 | 导师模式、布局、快捷键、续接与合并/判句时限 |
| 对话上次场景 | `moss:conversation-scene:v1` | 不同步 | 无 `?scene=` 进入对话页时恢复上次场景（回退到最近会话的场景，再回退默认场景）；切换场景时写回；失效 ID 走既有回退链 |
| 模型配置集合与当前启用项 | `moss:model-config:v1` | 仅当前启用配置以加密信封进入同源推理 API | 禁止写入数据库和日志 |
| ASR/TTS 偏好 | 版本化 localStorage key | 不同步 | 设备级偏好 |
| 语音接入配置 | `moss:speech-config:v1` | 不同步；`api` 接入的地址、模型与密钥仅随请求进入同源 `/api/speech/*` | 设备级接入方式，禁止写入学习记忆、日志或 Supabase；本机接口预设的地址与模型来自构建期内联的 `NEXT_PUBLIC_*_LOCAL_API_*`，不含密钥 |
| 本机服务引擎/音色映射 | `moss:speech-local-config:v1` | 不同步；仅由设置页读写，切换服务时同步当前生效值到 `moss:asr-config:v1`、`moss:tts-config:v2` | 按服务 ID 分别保存识别引擎与音色，切换本机服务不沿用其他服务的取值；只存枚举与音色标识，不含密钥 |
| ElevenLabs 请求内容 | 仅本机适配器进程内存 | 发送到 ElevenLabs API | 不落盘；文本、录音与保留策略由上游账户决定 |
| Fish Audio 请求内容 | 仅本机适配器进程内存 | 发送到 Fish Audio API | 不落盘；文本、录音与保留策略由上游账户决定 |
| 跟读评分 | 学习记忆事件 | Supabase 快照与 `shadowing_attempts` | 保存声学分数，不保存录音 |
| 长期向量记忆 | Supabase `learning_memory_documents` | 对话、复习、跟读、表达学习经服务端写入；旧快照由管理员 CLI 幂等回填；RPC 召回 | RLS 用户隔离；`source_type` 是本地 `LearningActivityType` 的真子集，回想尝试无可检索内容故不入库 |
| 账户删除审计 | Supabase `account_deletion_audits` | 仅 server-only 管理员客户端写入 | 只保留 HMAC 用户指纹和聚合计数，不保留邮箱或学习内容 |
| API 限流计数 | Supabase `rate_limit_buckets` | 认证 API 通过 `check_rate_limit` 原子更新 | 不直接暴露或导出，账户删除时级联清理并检查残留 |
| 原始麦克风音频 | 内存与临时 Object URL | ASR WebSocket 或当前页面回放 | 不持久化 |

## 7. 安全与资源边界

- `/workspace/**` 在非演示模式下由 `proxy.ts` 刷新并验证 Supabase session；登录页的服务端
  已登录态判定复用同一 `hasUsableSession()`。正常情况用联网的 `getUser()` 严格校验。
  cookie 降级只用于导航 UX，而且生产构建默认失败关闭——网络不可达时不读未验签 cookie，
  避免伪造会话穿过页面守卫；开发环境，或显式设置
  `MOSS_ALLOW_UNVERIFIED_SESSION_FALLBACK=true` 的受限网络自托管部署，才在确认是网络故障时
  读取本地 cookie，避免把已登录用户 307 弹回 `/login` 造成跳转空转。无会话（400）和凭证
  无效（401）在任何环境下都按未登录处理。
  `getSession()` 在服务端不验签、cookie 里的 user 对象客户端可控，因此该降级**只用于导航
  UX**，绝不返回给 `resolveSessionUser()`：API 授权、限流键、语音回环鉴权与账户操作一律
  只认联网验签通过的 `getUser()` 结果，网络不可达时失败关闭。
- 用户表和向量表启用 RLS；RPC 使用 `auth.uid()`，调用者不能指定其他用户。
- 账户导出使用当前用户 session 与 RLS；账户删除的 Admin API 仅在邮箱二次确认后调用，
  删除后必须逐表验证残留。service-role key 和审计 HMAC 密钥只存在服务端。
- 浏览器可保存多个模型配置，但仅当前启用项使用 RSA-OAEP + AES-256-GCM 信封传输；
  服务端只在当前请求内解密。推理配置由 `resolveProviderConfig` 单点解析：显式浏览器 BYOK
  信封优先（用的是学习者自己的密钥），未携带时才回退服务端 `AI_*` 环境变量；鉴权与限流按
  实际使用的来源判定。
- 推理 URL 只允许公网 HTTPS，开发环境额外允许 loopback；生产环境的浏览器自带模型主机
  受显式白名单约束，且 Provider 请求不跟随重定向。
- `/api/speech/asr` 与 `/api/speech/tts` 沿用同一端点策略，生产环境额外受
  `AI_ALLOWED_BROWSER_SPEECH_HOSTS` 白名单约束；回环主机 `localhost`、`127.0.0.1`、
  `::1` 内置允许但仅限规则表语音端口（5578/5580/5583/5584），且生产构建要求已登录会话
  （无认证服务的自托管可用 `MOSS_ALLOW_ANONYMOUS_LOOPBACK_SPEECH=true` 显式开启匿名），
  用于本机 local 接口（应用与语音服务同机的自托管场景），非回环私网仍拒绝。
  限流键跟随请求者（用户 ID），不取请求体 endpoint。匿名请求不信任客户端传入的
  `x-forwarded-for` / `x-real-ip`：生产环境默认所有匿名请求共用一个桶，只有部署方显式设置
  `MOSS_TRUST_PROXY_HEADERS=true`（前面是可信反代、会覆写这两个头）时才按来源 IP 分桶。
  浏览器传入的语音密钥只在当次转发中使用，不落盘、不记录、不返回客户端。上游请求
  30 秒超时且不跟随重定向。
- 语音链路的端口、本地模型、音色别名、格式映射、长度/超时限制与测试合成默认值统一由
  `frontend/src/lib/speech-rules.json` 提供，前端规则封装与本机适配器启动脚本共用；
  规则归纳与消费方见 `docs/speech-rules.md`。`/api/speech/tts/test` 与本机适配器
  `/v1/audio/speech/test` 只回传诊断，不回传音频本体。
- 认证 API 通过 Supabase `check_rate_limit` 按 `auth.uid()` 和固定 bucket 执行跨实例原子
  限流；额度与窗口由数据库决定，底层表不授予应用用户权限。RPC 不可用时，公共服务端
  模型请求拒绝继续；演示模式与真正使用加密 BYOK 配置的推理请求（即服务端 `AI_*` 未配置时）
  使用容量有界的进程内限流。
- Provider 原始错误只用于服务端诊断，不返回客户端。
- ASR/TTS 默认绑定 loopback，并限制 Origin、连接数、消息大小或文本长度。

## 8. 可用性与降级

| 依赖故障 | 产品行为 |
| --- | --- |
| Supabase 未配置 | 显式 demo 模式本地运行；正常模式拒绝受保护功能 |
| 快照同步失败 | 保留本地写入，展示离线或同步错误状态 |
| embedding/RPC 失败 | 使用客户端候选记忆继续对话 |
| AI provider 失败 | 返回稳定错误码，不保存失败回合为长期记忆 |
| ASR 不可用或授权拒绝 | 会话内自动回退浏览器语音识别；浏览器不支持时保持文字模式 |
| TTS 网关或 API 不可达 | 回退浏览器 `speechSynthesis` |
| 可选 TTS sidecar 缺失 | 其他已安装引擎继续工作 |
| 可选 ElevenLabs 适配器缺失或未配置密钥 | 保持当前接入方式失败并提示；不影响 `5578`/`5580` 与浏览器语音 |
| 可选 Fish Audio 适配器缺失或未配置密钥 | 保持当前接入方式失败并提示；不影响 `5578`/`5580` 与浏览器语音 |

## 9. 部署拓扑

```mermaid
%%{init: {"theme":"base","themeVariables":{"primaryColor":"#E8F3F1","primaryTextColor":"#123F35","primaryBorderColor":"#258A72","lineColor":"#686860","secondaryColor":"#FFF3E8","tertiaryColor":"#EEF2FF"}}}%%
flowchart TB
    Internet --> Edge[HTTPS / WSS Reverse Proxy]
    Edge --> Next[Next.js :5577]
    Edge --> ASR[ASR :5580]
    Browser[Browser] --> Edge
    Next --> Supabase[(Supabase)]
    Next --> AI[AI Provider]

    subgraph TrustedHost[受信任语音主机]
        TTS[TTS Gateway :5578]
        Audio8[Audio8 :5582]
        CosyVoice[CosyVoice :5581]
        TTS --> Audio8
        TTS --> CosyVoice
    end

    Browser -. 本地部署 .-> TTS
```

生产环境不应直接公开 TTS sidecar。ASR 若跨主机暴露，必须使用 WSS、精确 Origin 白名单和
API Key。完整配置与发布顺序见 [部署指南](deployment.md)。

## 10. 架构验证

- 单元与组件测试：`pnpm test`
- 静态检查：`pnpm lint && pnpm typecheck`
- 全量门禁：`pnpm check`
- 生产构建：`pnpm build`
- 数据库：运行 `pnpm db:test`，并在隔离 Supabase 项目分别执行 `platform.sql` 和
  `update.sql`，验证 RLS、RPC 和 Realtime
- 视觉：桌面与 `390px` 截图，并检查 `scrollWidth`
- 真实语音：在目标设备验证模型加载、首包延迟、打断和资源释放

专题设计：

- [详细产品与交互设计](detailed-design.md)
- [学习记忆与 RAG](memory-rag-design.md)
- [双语对话与反馈](bilingual-conversation-design.md)
- [API 契约](api.md)
- [部署指南](deployment.md)
