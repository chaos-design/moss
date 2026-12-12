import type { SupabaseClient } from "@supabase/supabase-js"
import type { ReadingArticle, ReadingProgress } from "@/lib/reading-types"

/** 服务端阅读仓储：只做 Supabase 读写与行映射，路由负责校验/认证/限流。 */

type ArticleRow = {
  client_id?: unknown
  title?: unknown
  source?: unknown
  cefr_level?: unknown
  category?: unknown
  tags?: unknown
  summary?: unknown
  source_label?: unknown
  source_url?: unknown
  paragraphs?: unknown
  estimated_minutes?: unknown
  updated_at?: unknown
}

type ProgressRow = {
  article_key?: unknown
  state?: unknown
  updated_at?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function parseArticleRow(row: ArticleRow): ReadingArticle | null {
  if (
    typeof row.client_id !== "string" ||
    typeof row.title !== "string" ||
    typeof row.cefr_level !== "string" ||
    typeof row.category !== "string" ||
    !Array.isArray(row.paragraphs)
  ) {
    return null
  }
  return {
    articleKey: row.client_id,
    title: row.title,
    source:
      row.source === "builtin"
        ? "builtin"
        : row.source === "external"
          ? "external"
          : "imported",
    cefrLevel: row.cefr_level as ReadingArticle["cefrLevel"],
    category: row.category,
    tags: Array.isArray(row.tags)
      ? row.tags.filter((t): t is string => typeof t === "string")
      : [],
    ...(typeof row.summary === "string" ? { summary: row.summary } : {}),
    ...(typeof row.source_label === "string" ? { sourceLabel: row.source_label } : {}),
    ...(typeof row.source_url === "string" ? { sourceUrl: row.source_url } : {}),
    paragraphs: row.paragraphs as ReadingArticle["paragraphs"],
    estimatedMinutes: typeof row.estimated_minutes === "number" ? row.estimated_minutes : 1,
  }
}

export async function listReadingArticlesFromCloud({
  client,
  userId,
}: {
  client: SupabaseClient
  userId: string
}) {
  const { data, error } = await client
    .from("reading_user_articles")
    .select(
      "client_id,title,source,cefr_level,category,tags,summary,source_label,source_url,paragraphs,estimated_minutes,updated_at",
    )
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })

  if (error) {
    throw error
  }
  const rows = Array.isArray(data) ? (data as ArticleRow[]) : []
  return rows.map(parseArticleRow).filter((a): a is ReadingArticle => a !== null)
}

export async function upsertReadingArticles({
  client,
  userId,
  articles,
}: {
  client: SupabaseClient
  userId: string
  articles: readonly ReadingArticle[]
}) {
  const rows = articles.map((article) => ({
    user_id: userId,
    client_id: article.articleKey,
    title: article.title,
    source: article.source,
    cefr_level: article.cefrLevel,
    category: article.category,
    tags: article.tags,
    summary: article.summary ?? null,
    source_label: article.sourceLabel ?? null,
    source_url: article.sourceUrl ?? null,
    paragraphs: article.paragraphs,
    estimated_minutes: article.estimatedMinutes,
  }))
  const { error } = await client.from("reading_user_articles").upsert(rows, {
    onConflict: "user_id,client_id",
  })
  if (error) {
    throw error
  }
}

export async function deleteReadingArticle({
  client,
  userId,
  articleKey,
}: {
  client: SupabaseClient
  userId: string
  articleKey: string
}) {
  const { error } = await client
    .from("reading_user_articles")
    .delete()
    .eq("user_id", userId)
    .eq("client_id", articleKey)
  if (error) {
    throw error
  }
}

export async function listReadingProgressFromCloud({
  client,
  userId,
}: {
  client: SupabaseClient
  userId: string
}) {
  const { data, error } = await client
    .from("reading_progress")
    .select("article_key,state,updated_at")
    .eq("user_id", userId)

  if (error) {
    throw error
  }
  const rows = Array.isArray(data) ? (data as ProgressRow[]) : []
  const result = new Map<string, ReadingProgress>()
  for (const row of rows) {
    if (typeof row.article_key === "string" && isRecord(row.state)) {
      result.set(row.article_key, row.state as unknown as ReadingProgress)
    }
  }
  return result
}

export async function upsertReadingProgress({
  client,
  userId,
  progress,
}: {
  client: SupabaseClient
  userId: string
  progress: ReadingProgress
}) {
  const { error } = await client.from("reading_progress").upsert(
    {
      user_id: userId,
      article_key: progress.articleKey,
      state: progress,
    },
    { onConflict: "user_id,article_key" },
  )
  if (error) {
    throw error
  }
}
