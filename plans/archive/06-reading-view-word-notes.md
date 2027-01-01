---
title: 阅读版面与词组笔记重构
priority: P1
created: 2026-12-11 15:38:38
updated: 2026-12-11 16:48:16
---

# 阅读版面与词组笔记重构

## 参考图

![阅读器双页版面与设置面板](../../docs/images/reading/reader-layout-settings.png)

图 1：双页正文、设置浮层、右侧分析区。作为版面层级与工具入口的参考，不复制截图中的全文翻译、词典搜索、护眼主题等未纳入能力。

![阅读器单词面板与词组高亮](../../docs/images/reading/reader-word-panel.png)

图 2：正文词/词组高亮、点词浮层、右侧词条卡片与本页/全书统计。作为右侧“单词 / 句子 / 统计”分区和词组补充入口的视觉参考。

两张图只定义信息层级与交互位置；具体文案、颜色、图标和数据来源遵循 Moss 现有 UI 规则与学习记忆契约。

## 背景与现状差距

| 项 | 当前代码 | 本轮目标 |
| --- | --- | --- |
| 视图 | `ReadingView` 已声明 `scroll / single / paired`，但阅读页只渲染连续滚动，且无切换控件 | 三种视图均可交互，默认连续滚动 |
| 页码 | 无页码与翻页控件 | 页码由段落索引派生，固定在正文流外 |
| 右侧面板 | 单一“逐句解析”区，含译文开关与字号 | 单词 / 句子 / 统计三页签，工具区保持稳定 |
| 词组沉淀 | 点词只查内置词库或生成表达导入 | 可围绕当前词补充相关词组，独立落库 |
| 数据 | `reading_user_articles`、`reading_progress` 已入库 | 新增 `reading_word_notes`，并让 view 随进度同步 |
| 学习事件 | 点词只改本地阅读状态；加入复习写记忆 | 保持边界；词组编辑不写事件 |

本轮从现有阅读工作区出发补齐缺失链路，不重写语篇解析、导入、词库匹配与复习迁移。

## 目标

1. 保留连续滚动阅读作为默认核心体验。
2. 新增单页聚焦与双页并排；切换视图保留段落/句子位置与已读状态。
3. 右侧分析面板改为三页签；单词页签支持相关词组的增删改查。
4. 阅读位置、视图和相关词组本地优先写入，登录用户可靠同步到数据库。
5. 保持学习事件边界：只有“加入复习”写学习事件。

## 范围

### 纳入

- 三视图切换：`scroll`、`single`、`paired`。
- 桌面双页并排、窄屏降级单列；页码与翻页控件固定。
- 右侧三页签与词组补充表单、列表、删除、去重、上限提示。
- `reading_word_notes` 表、API、仓储、hook、冲突合并。
- `ReadingProgress.view` 本地写入并同步到 `reading_progress.state`。
- 版本化本机偏好：`moss:reading-prefs:v1`（字号、面板页签、双页布局偏好）。
- 文档、SQL、测试、issue #12 全文替换。

### 不纳入

- 截图中的全文翻译、词典查询、网络搜索、第三方朗读、护眼主题、专注模式、完整快捷键面板。
- AI 解析接口、语篇切分算法、词库生成逻辑的改动。
- 将相关词组写入 `expression_library_items`、学习记忆或向量库。
- 把翻页、滚动、点词、词组编辑写成学习事件。
- Supabase Auth、限流桶、模型配置信封、ASR/TTS、复习调度契约的改动。

## 用户流程

### 阅读主流程

1. 从语篇列表进入 `/workspace/reading/[articleKey]`。
2. 读取本机阅读进度；登录用户并行读取云端进度并按 `updatedAt` LWW 合并。
3. 按 `progress.view` 渲染连续滚动、单页或双页。
4. 点击正文词或高亮词组，右侧面板切到“单词”页签并展示词库命中信息。
5. 学习者在单词页签补充相关词组；本机立即写入，登录用户异步同步。
6. 命中词库时可“加入复习”；只有此动作写学习事件。
7. 切到“句子”页签查看当前句解析；切到“统计”页签查看本页/本书阅读统计。

### 三视图规则

| 视图 | 渲染 | 翻页 | 位置 | 响应式 |
| --- | --- | --- | --- | --- |
| `scroll` | 所有段落按现有连续列铺平 | 滚动，不显示页码 | `paragraphIndex` 取可见段 | 默认视图 |
| `single` | 一页一段，桌面居中 | 上一页 / 下一页，`PageUp/PageDown` | `paragraphIndex` 指向当前段 | 390px 单列 |
| `paired` | 相邻两段左右并排 | 上一页 / 下一页，`PageUp/PageDown` | `pageIndex = floor(paragraphIndex / 2)` | 390px 降级为单列 |

- `pageSize(view) = scroll ? 段落总数 : view === "single" ? 1 : 2`。
- `paired` 末页只有一段时，右页显示“本页仅一段”。
- 切视图只更新 `view`，不改 `paragraphIndex`、`sentenceIndex`、已读集合或学习事件。
- 页码控件与工具区脱离正文滚动流，内容变化不产生位移。
- 键盘焦点在输入控件时，方向键与翻页键交还原生编辑行为。

### 右侧面板

| 页签 | 内容 | 数据 |
| --- | --- | --- |
| 单词 | 选中词/词组、词库命中状态、含义、组合推理、使用场景、相关词组列表与表单 | 词库匹配结果 + `reading_word_notes` |
| 句子 | 当前句英文、译文、句内词汇、结构、用法 | `ReadingSentence` |
| 统计 | 本页/本书已读段落、已读句子、不重复词数、标记表达数 | `ReadingProgress` 派生 |

统计只展示可由阅读状态推导的数字，不展示截图中的示例数值。

## 总体架构

### 模块边界

| 层 | 模块 | 职责 | 禁止 |
| --- | --- | --- | --- |
| 路由 | `frontend/src/app/workspace/reading/[articleKey]/page.tsx` | 参数解析、metadata | 不写领域规则 |
| 工作区 | `frontend/src/features/reading/reading-workspace.tsx` | 组合语篇、进度、选中词、正文与面板 | 不直接访问数据库 |
| 正文视图 | `frontend/src/features/reading/reading-book-view.tsx` | 分派三视图、页码、翻页入口 | 不碰持久化 |
| 右侧面板 | `frontend/src/features/reading/reading-analysis-panel.tsx`、`reading-word-notes-panel.tsx` | 三页签、词组增删改、统计 | 不直接 fetch |
| 状态 hook | `frontend/src/features/reading/use-reading-state.ts`、`use-reading-word-notes.ts` | 本地优先、云同步、合并、降级 | 不写 UI |
| 领域 | `frontend/src/lib/reading-types.ts`、`reading-page.ts`、`reading-word-notes.ts` | 类型、校验、派生与合并纯函数 | 不 import React |
| API 客户端 | `frontend/src/lib/reading-client.ts` | 同源请求、错误归一化 | 不写领域规则 |
| 路由处理器 | `frontend/src/app/api/reading/word-notes/route.ts` | 校验、认证、限流、调用仓储 | 不写 SQL |
| 服务端仓储 | `frontend/src/lib/server/reading-word-notes-repository.ts` | Supabase 行映射与 CRUD | 仅服务端调用 |
| 数据 | `backend/supabase/platform.sql`、`update.sql` | 表、约束、RLS、索引、触发器 | 两套 SQL 必须一致 |

依赖方向：`app` → `features` → `components` / 浏览器安全 `lib`；领域模块不依赖 React；`components/ui` 不导入 feature；路由处理器只调用领域门面与仓储。

### 系统流

```mermaid
flowchart TB
    Route["/workspace/reading/[articleKey]"] --> Workspace["reading-workspace"]
    Workspace --> Book["reading-book-view"]
    Workspace --> Panel["reading-analysis-panel"]
    Workspace --> State["use-reading-state"]
    Panel --> Notes["use-reading-word-notes"]

    State --> LS1["moss:reading-state:v1:userId"]
    Notes --> LS2["moss:reading-word-notes:v1:userId"]
    Workspace --> Prefs["moss:reading-prefs:v1"]
    Panel --> Memory["LearningMemoryProvider"]

    Notes --> API["/api/reading/word-notes"]
    State --> ProgressAPI["/api/reading/progress"]
    API --> Guard["校验 / 认证 / 限流"]
    Guard --> Repo["reading-word-notes-repository"]

    Repo --> NotesDB["reading_word_notes"]
    ProgressAPI --> ProgressDB["reading_progress"]
    Memory --> Snapshot["learning_memory_snapshots"]
    Memory --> Review["复习页面"]
    Memory --> Conversation["会话页面"]
```

### 状态流

```mermaid
stateDiagram-v2
    [*] --> Hydrating: 打开语篇
    Hydrating --> Ready: 本地与云端进度合并完成
    Hydrating --> Ready: 云端失败并保留本地进度
    Ready --> ViewChanged: 切换三种视图
    ViewChanged --> Ready: 保存本地并异步同步
    Ready --> WordSelected: 点击正文词或高亮词组
    WordSelected --> NotesEditing: 补充相关词组
    NotesEditing --> WordSelected: 本机写入成功
    WordSelected --> Ready: 关闭词条
    Ready --> ReviewAdded: 点击加入复习
    ReviewAdded --> Ready: 记忆项幂等写入
    Ready --> Syncing: 登录用户同步
    Syncing --> Ready: 同步成功
    Syncing --> Degraded: 认证、限流或离线失败
    Degraded --> Ready: 保留本地状态并提示未同步
```

## 数据设计

### 领域类型

```ts
export type ReadingPanelTab = "words" | "sentences" | "stats"

export type ReadingRelatedPhrase = {
  phrase: string
  translation?: string
  note?: string
  createdAt: string
}

export type ReadingWordNote = {
  clientId: string
  articleKey: string
  phrase: string
  normalizedPhrase: string
  translation?: string
  note?: string
  relatedPhrases: ReadingRelatedPhrase[]
  sourceParagraphIndex: number
  sourceSentenceIndex: number
  createdAt: string
  updatedAt: string
  deletedAt?: string
}
```

`ReadingProgress.view` 继续使用 `scroll | single | paired`，本轮开始实际使用并持久化。

### 归一化与不变量

- `normalizeReadingPhrase(phrase)`：转小写、去首尾空格、折叠内部空白、统一弯引号；不做词形还原，避免误合并。
- 用户笔记身份：`(articleKey, normalizedPhrase)`；同一词跨语篇保留独立笔记。
- 数据库唯一键：`(user_id, article_key, normalized_phrase)`。
- `relatedPhrases` 最多 20 条；`phrase` 为 1–120 字符，`translation` / `note` 各不超过 300 字符。
- 新增前按规范化文本判重；重复项给出行内错误，不写本机、不发请求。
- 删除整条笔记写 `deletedAt` 墓碑；删除单条相关词组重写数组并推进 `updatedAt`。
- `clientId` 由浏览器生成，用于离线写入和 upsert；服务端校验时间戳，异常时以 `now()` 校正。

### 数据库

```sql
create table public.reading_word_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null check (char_length(client_id) between 1 and 160),
  article_key text not null check (char_length(article_key) between 1 and 160),
  phrase text not null check (char_length(phrase) between 1 and 120),
  normalized_phrase text not null check (char_length(normalized_phrase) between 1 and 120),
  translation text check (translation is null or char_length(translation) <= 300),
  note text check (note is null or char_length(note) <= 300),
  related_phrases jsonb not null default '[]'::jsonb
    check (jsonb_typeof(related_phrases) = 'array')
    check (jsonb_array_length(related_phrases) <= 20),
  source_paragraph_index integer not null default 0 check (source_paragraph_index >= 0),
  source_sentence_index integer not null default 0 check (source_sentence_index >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, article_key, normalized_phrase)
);
```

- RLS：`auth.uid() = user_id`，仅 authenticated 可读写；账户删除级联。
- 索引：`reading_word_notes_user_article_idx (user_id, article_key, updated_at desc)`。
- 触发器：复用 `touch_updated_at()`。
- 增量 SQL 使用 `create table if not exists`、`drop policy if exists` 等幂等写法。
- `platform.sql` 与 `update.sql` 同步；`schema-contract.test.mjs` 加入表清单与约束断言。

### 数据所有权

| 数据 | 主副本 | 本机缓存 | 同步 | 冲突规则 |
| --- | --- | --- | --- | --- |
| 内置语篇 | `reading-articles.ts` | 无 | 随构建发布 | 只读 |
| 导入/外部语篇 | `reading_user_articles` | `moss:reading-articles:v1` | 先云后本机 | 云端覆盖缓存 |
| 阅读进度与 view | `reading_progress.state` | `moss:reading-state:v1[:userId]` | 本地优先，防抖 PUT | `updatedAt` LWW；已读数组并集；时长取最大值 |
| 相关词组 | `reading_word_notes` | `moss:reading-word-notes:v1[:userId]` | 本地优先，成功后异步 PUT | 按笔记身份 LWW；墓碑优先；数组整组覆盖 |
| 字号、页签、双页偏好 | 浏览器 | `moss:reading-prefs:v1` | 不同步 | 设备级 |
| 学习记忆 | `learning_memory_snapshots` | `moss:learning-memory:v1[:userId]` | 现有 provider | 本轮不改 |

## API 契约

| Method | Path | 请求 | 响应 |
| --- | --- | --- | --- |
| GET | `/api/reading/word-notes?articleKey=...` | `articleKey` 1–160 字符 | `{ data: { cloudAvailable, notes } }` |
| PUT | `/api/reading/word-notes` | `{ note: ReadingWordNote }` | `{ data: { stored: true, note? } }` |
| DELETE | `/api/reading/word-notes?clientId=...` | `clientId` 1–160 字符 | `{ data: { stored: true } }` |

- 错误码：`invalid_request` 400、`unauthorized` 401、`rate_limited` 429、`service_not_configured` 503、`reading_word_notes_write_failed` 502。
- 复用 `reading` 限流桶，不新增 bucket。
- Demo 模式返回 `stored: false` 或 `cloudAvailable: false`，本机写入不受影响。
- 所有错误文案经 `frontend/src/lib/user-error.ts` 归一化。
- DELETE 写墓碑，不物理删除，保证跨设备取消可见。

## 记账边界

| 动作 | 阅读状态 | 词组表 | 学习事件 |
| --- | --- | --- | --- |
| 进入语篇、滚动、翻页、切换视图 | 写位置与视图 | 否 | 否 |
| 调整字号、切换页签 | 否 | 否 | 否 |
| 点词、查看词库详情 | 否 | 否 | 否 |
| 新增、编辑、删除相关词组 | 否 | 写笔记 | 否 |
| 加入复习 | 否 | 否 | 是，经 `recordExpressionStudy` |
| 快速导入语篇或表达 | 语篇表或表达库 | 否 | 否 |
| 登录同步、冲突合并 | 写本机与云端 | 写本机与云端 | 否 |

测试必须断言翻页、词条编辑、同步和导航均不调用 `recordLearningActivity` 或 `recordExpressionStudy`。

## 边界情况

| 场景 | 行为 |
| --- | --- |
| 语篇 0 段 | 三视图均显示空语篇状态，不报错 |
| 语篇 1 段 | `single` 显示唯一段；`paired` 右页显示“本页仅一段” |
| 页码越界 | 夹取到 `[0, totalPages - 1]`，不重置已读集合 |
| 切视图时正在编辑词组 | 保留选中词与页签，只重排正文 |
| 390px 双页 | 降级为单列；页码、工具区不随内容位移 |
| 词库未命中 | 仍可创建本机词组笔记；“未收录”是提示不是错误 |
| 词组为空、超长、重复 | 行内错误，不写本机、不发请求 |
| 本机存储满 | 保留内存状态并提示“本机缓存不足”，不阻断阅读 |
| 未登录 | 本机可用；登录后合并，不丢本地修改 |
| 云端 401 或 503 | 显示“仅本机保存”，保留草稿 |
| 云端 429 | 退避重试最多一次；失败仍保留本机 |
| 并发修改同一词 | `updatedAt` LWW；墓碑优先；相关词组数组整组覆盖 |
| 语篇删除 | 词组保留但隐藏；同 key 重新导入后恢复可见 |
| `prefers-reduced-motion` | 翻页动画立即完成 |
| 键盘焦点在输入框 | 方向键与翻页键不劫持 |

## 测试策略

| 层级 | 覆盖 |
| --- | --- |
| 纯函数 | 非法视图回退、页码派生、奇数段双页、短语归一化、20 条上限、重复拒绝、LWW 与墓碑合并 |
| 组件 | 三视图渲染与切换保留位置；三页签切换；词组新增、编辑、删除、去重、上限提示；焦点、aria、390px 无溢出 |
| hook | 离线写入、登录后合并、失败保留本地、429 退避、401/503 降级 |
| 路由 | 请求校验、认证、限流、demo、用户隔离、tombstone、统一错误文案 |
| SQL | 新表、唯一键、RLS、grant、索引、触发器、增量幂等 |
| 回归 | 加入复习幂等；被动操作零事件；既有语篇导入、词库匹配、快速导入不受影响 |
| 视觉 | 桌面与 390px 三视图、面板弹层、页码固定、无横向溢出 |

## 实施任务

- [x] 锁定领域契约与纯函数：页面模型、词组模型、参数校验、冲突合并
- [x] 补齐 reading_word_notes SQL 基线、增量与 schema-contract 断言
- [x] 实现 /api/reading/word-notes 路由与服务端仓储
- [x] 实现本地优先词组 hook、云同步与离线合并
- [x] 重构正文为 scroll/single/paired 三视图并保留位置
- [x] 重构右侧面板为单词/句子/统计并接入词组增删改
- [x] 持久化视图、字号与面板偏好并保持学习事件边界
- [x] 同步更新 issue #12 与架构、API、详细设计文档
- [x] 完成单元、组件、路由、SQL、视觉验收并更新计划状态

### 任务清单与依赖

文件名后的 `[R#]` 是任务关联标记；同一文件可属于多个任务。依赖列只列前置任务，执行按 ID 升序推进。

| ID | 任务 | 依赖 | 文件关联 | 独立验收 |
| --- | --- | --- | --- | --- |
| R1 | 领域契约与纯函数 | 无 | `lib/reading-types.ts [R1]`；`lib/reading-page.ts [R1/R5/R6]`；`lib/reading-word-notes.ts [R1/R3/R4/R6]`；`tests/reading-page.test.ts [R1]`；`tests/reading-word-notes.test.ts [R1]` | 页码派生、非法视图回退、奇数段双页、短语归一化、20 条上限、重复拒绝、LWW、墓碑均有断言 |
| R2 | SQL 基线 | R1 | `backend/supabase/platform.sql [R2/R8]`；`backend/supabase/update.sql [R2/R8]`；`backend/tests/supabase/schema-contract.test.mjs [R2/R9]` | 新表、唯一键、RLS、grant、索引、触发器、增量幂等 |
| R3 | API 与仓储 | R1、R2 | `app/api/reading/word-notes/route.ts [R3/R9]`；`lib/server/reading-word-notes-repository.ts [R3]`；`lib/reading-client.ts [R3/R4]`；`tests/reading-word-notes-route.test.ts [R3]` | 校验、认证、限流、错误码、用户隔离、tombstone |
| R4 | 本地优先 hook | R1、R3 | `features/reading/use-reading-word-notes.ts [R4/R6/R7]`；`features/reading/use-reading-prefs.ts [R4/R6/R7]`；`tests/use-reading-word-notes.test.tsx [R4]` | 离线可写、登录合并、失败保留本地、偏好只入本机 |
| R5 | 三视图正文 | R1、R4 | `features/reading/reading-book-view.tsx [R1/R5]`；`features/reading/reading-workspace.tsx [R5/R6/R7]`；`tests/reading-book-view.test.tsx [R5]` | 三视图、位置保留、页码稳定、390px 无溢出 |
| R6 | 右侧三页签 | R1、R4、R5 | `features/reading/reading-analysis-panel.tsx [R6/R7]`；`features/reading/reading-word-notes-panel.tsx [R4/R6]`；`tests/reading-analysis-panel.test.tsx [R6]` | 三页签、词组 CRUD、去重与上限、可访问性 |
| R7 | 持久化与事件边界 | R1、R4、R5、R6 | `lib/reading-state.ts [R1/R7]`；`features/reading/use-reading-state.ts [R7]`；`tests/reading-state.test.ts [R1/R7]` | view 入云；字号/页签只入本机；零事件误写 |
| R8 | 文档与 issue 收口 | R1–R7 | `docs/architecture.md [R8]`；`docs/api.md [R8]`；`docs/detailed-design.md [R8]`；`plans/planing/06-reading-view-word-notes.md [R8/R9]`；issue #12 | 文档、数据所有权、API 契约与代码一致；参考图入库 |
| R9 | 全量验收 | R1–R8 | 全部测试与构建命令；桌面与 390px 截图；计划 DoD | `pnpm check`、`pnpm build`、SQL 契约测试、视觉检查 |

执行顺序：R1 → R2 → R3 → R4 → R5 → R6 → R7 → R8 → R9。R5 与 R6 在 R4 完成后可并行，但先完成 R5 可降低布局返工。

## 验收标准

| 类别 | 标准 |
| --- | --- |
| 视图 | 三种视图可用；切换保留段落与句子位置；连续滚动为默认 |
| 响应式 | 双页桌面并排，390px 单列，无横向溢出 |
| 面板 | 三页签可切换；单词页签可新增、编辑、删除相关词组 |
| 数据 | 重复与超长被拒绝；20 条上限有提示；删除跨设备隐藏 |
| 同步 | 登录用户跨设备一致；未登录本机可用，登录后不丢数据 |
| 偏好 | 字号与页签只存本机，不进数据库、事件或日志 |
| 记账 | 只有“加入复习”写学习事件 |
| 接口 | 校验、认证、限流、降级、RLS 均有测试覆盖 |
| 文档 | 架构、API、详细设计、数据所有权、issue #12 与代码一致 |
| 工程 | lint、typecheck、test、build、SQL 契约测试通过 |

## 完成标准

- [x] code: 实现、迁移和文档均已完成，不保留双轨逻辑
- [x] linter_result: `corepack pnpm lint` 退出码为 0
- [x] unit_test_result: 新增边界测试通过，关键包覆盖率不低于 90%
- [x] func_test_result: 对应场景完成真实进程验证
- [x] status: 任务状态已记录；剩余风险为相关词组整数组 LWW 可能覆盖并发新增、真实 Supabase 双账户 RLS 与跨设备同步未在本机验收；回滚方式见「风险与回滚」

## 风险与回滚

| 风险 | 缓解 |
| --- | --- |
| 双页改变正文高度导致控件跳动 | 页码与工具区脱离正文滚动流，固定高度，组件测试锁定 |
| 相关词组数组 LWW 覆盖并发新增 | 本轮明确取舍；UI 提示“其他设备更新已覆盖本机列表” |
| 未同步本机数据被清理 | 未同步状态常驻提示，登录后立即合并 |
| SQL 增量重复执行 | 幂等语句，schema-contract 测试约束 |
| 误写学习事件 | 领域层不依赖 `useLearningMemory`，测试断言零调用 |

回滚：保留本轮前 `reading-book-view.tsx`、`reading-analysis-panel.tsx`、`use-reading-state.ts` 与两份 SQL 的补丁。回滚时删除新 API、hook、组件和 SQL 增量，恢复旧的只读 `ReadingView` 状态；已写入的词组行保留但不再展示，避免数据丢失。仅回滚前端时，云端表可继续存在且不影响阅读。

## 进度日志

- 2026-12-11 15:38:38 创建（planing）
- 2026-12-11 15:47:36 重写规划：修正 Mermaid 节点引号、加入参考图、补全架构与验收细节
- 2026-12-11 16:04:36 完成 #1 锁定领域契约与纯函数：页面模型、词组模型、参数校验、冲突合并
- 2026-12-11 16:04:36 11 focused tests passed: reading-page.test.ts 5/5, reading-word-notes.test.ts 6/6
- 2026-12-11 16:06:16 完成 #2 补齐 reading_word_notes SQL 基线、增量与 schema-contract 断言
- 2026-12-11 16:06:16 pnpm db:test: 16/16 passed, including new reading_word_notes schema contract
- 2026-12-11 16:08:25 完成 #3 实现 /api/reading/word-notes 路由与服务端仓储
- 2026-12-11 16:08:25 reading-word-notes-route.test.ts 5/5 passed; repository, route and client wired
- 2026-12-11 16:09:52 完成 #4 实现本地优先词组 hook、云同步与离线合并
- 2026-12-11 16:09:52 use-reading-word-notes.test.tsx 3/3 passed; local-first hook and device prefs implemented
- 2026-12-11 16:13:51 完成 #5 重构正文为 scroll/single/paired 三视图并保留位置
- 2026-12-11 16:13:51 reading-book-view.test.tsx 3/3 passed; three views render and source paragraph is preserved
- 2026-12-11 16:13:51 完成 #6 重构右侧面板为单词/句子/统计并接入词组增删改
- 2026-12-11 16:13:51 reading-analysis-panel.test.tsx 2/2 passed; tabs, related phrase form and stats verified
- 2026-12-11 16:14:18 完成 #7 持久化视图、字号与面板偏好并保持学习事件边界
- 2026-12-11 16:14:18 reading-state.test.ts 9/9 passed; view stays in reading_progress, prefs stay local; learning-memory writes only in addToReview
- 2026-12-11 16:15:27 完成 #8 同步更新 issue #12 与架构、API、详细设计文档
- 2026-12-11 16:15:27 architecture data ownership, API contract and detailed design updated for three views and reading_word_notes
- 2026-12-11 16:48:10 完成 #9 完成单元、组件、路由、SQL、视觉验收并更新计划状态
- 2026-12-11 16:48:10 pnpm check and pnpm build passed; 1280px and 390px scrollWidth equaled clientWidth
- 2026-12-11 16:48:10 完成 #10 code: 实现、迁移和文档均已完成，不保留双轨逻辑
- 2026-12-11 16:48:10 domain, SQL, API, hooks, three views, panel, docs and tests implemented; issue #12 replaced
- 2026-12-11 16:48:10 完成 #11 linter_result: `corepack pnpm lint` 退出码为 0
- 2026-12-11 16:48:10 pnpm lint exit 0 with only 2 pre-existing non-null assertions warnings
- 2026-12-11 16:48:10 完成 #12 unit_test_result: 新增边界测试通过，关键包覆盖率不低于 90%
- 2026-12-11 16:48:10 pnpm check exit 0; 967 frontend tests; coverage 100% stmts/funcs/lines and 94.44% branches; db 16/16; memory 6/6
- 2026-12-11 16:48:10 完成 #13 func_test_result: 对应场景完成真实进程验证
- 2026-12-11 16:48:10 pnpm build succeeded; route 5/5; 1280px and 390px screenshots checked with scrollWidth == clientWidth
- 2026-12-11 16:48:10 完成 #14 status: 任务状态已记录；剩余风险为相关词组整数组 LWW 可能覆盖并发新增、真实 Supabase 双账户 RLS 与跨设备同步未在本机验收；回滚方式见「风险与回滚」
- 2026-12-11 16:48:10 status, residual risks and rollback strategy recorded in plan
- 2026-12-11 16:48:16 归档：任务与完成标准全部满足
