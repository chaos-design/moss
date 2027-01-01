import type { SupabaseClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { parseReadingArticleInput } from "@/lib/reading-import"
import { isDemoMode } from "@/lib/runtime-mode"
import { consumeSharedRateLimit } from "@/lib/server/rate-limit"
import {
  deleteReadingArticle,
  listReadingArticlesFromCloud,
  upsertReadingArticles,
} from "@/lib/server/reading-repository"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { resolveSessionUser } from "@/lib/supabase/session"

const maximumBatchSize = 30
const maximumRequestBytes = 3_000_000

type AuthResult =
  | { authenticated: false; response: NextResponse }
  | { authenticated: true; client: SupabaseClient; userId: string }

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status })
}

async function authenticate(): Promise<AuthResult> {
  const client = await getSupabaseServerClient()
  if (!client) {
    return {
      authenticated: false,
      response: errorResponse("service_not_configured", "服务端认证尚未配置。", 503),
    }
  }
  const user = await resolveSessionUser(client)
  if (!user) {
    return {
      authenticated: false,
      response: errorResponse("unauthorized", "请先登录后再同步阅读语篇。", 401),
    }
  }
  const rateLimit = await consumeSharedRateLimit({ client, bucket: "reading" })
  if (!rateLimit) {
    return {
      authenticated: false,
      response: errorResponse(
        "rate_limit_unavailable",
        "请求保护服务暂时不可用，请稍后再试。",
        503,
      ),
    }
  }
  if (rateLimit.limited) {
    return {
      authenticated: false,
      response: errorResponse("rate_limited", "阅读语篇操作过于频繁，请稍后再试。", 429),
    }
  }
  return { authenticated: true, client, userId: user.id }
}

function databaseFailure(error: unknown, action: string) {
  console.error(`[api/reading/articles] ${action} failed`, error)
  return errorResponse(
    `reading_articles_${action}_failed`,
    "云端阅读语篇暂时不可用，请稍后重试。",
    502,
  )
}

export async function GET() {
  if (isDemoMode()) {
    return NextResponse.json({ data: { cloudAvailable: false, articles: [] } })
  }
  const auth = await authenticate()
  if (!auth.authenticated) {
    return auth.response
  }
  try {
    const articles = await listReadingArticlesFromCloud({
      client: auth.client,
      userId: auth.userId,
    })
    return NextResponse.json({ data: { cloudAvailable: true, articles } })
  } catch (error) {
    return databaseFailure(error, "read")
  }
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0")
  if (Number.isFinite(contentLength) && contentLength > maximumRequestBytes) {
    return errorResponse("request_too_large", "单个导入批次不能超过 3 MB。", 413)
  }
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse("invalid_json", "请求体必须是有效 JSON。", 400)
  }
  const rawArticles =
    body && typeof body === "object" && "articles" in body
      ? (body as { articles?: unknown }).articles
      : null
  if (
    !Array.isArray(rawArticles) ||
    rawArticles.length === 0 ||
    rawArticles.length > maximumBatchSize
  ) {
    return errorResponse(
      "invalid_request",
      `每个批次必须包含 1 到 ${maximumBatchSize} 篇语篇。`,
      400,
    )
  }
  const parsed = rawArticles.map((row) => parseReadingArticleInput(row))
  if (parsed.some((article) => article === null)) {
    return errorResponse("invalid_request", "语篇字段或长度不正确。", 400)
  }
  const articles = parsed.filter(
    (article): article is NonNullable<typeof article> => article !== null,
  )
  if (isDemoMode()) {
    return NextResponse.json({ data: { stored: false } }, { status: 202 })
  }
  const auth = await authenticate()
  if (!auth.authenticated) {
    return auth.response
  }
  try {
    await upsertReadingArticles({
      client: auth.client,
      userId: auth.userId,
      articles,
    })
    return NextResponse.json({ data: { stored: true, count: articles.length } })
  } catch (error) {
    return databaseFailure(error, "write")
  }
}

export async function DELETE(request: Request) {
  const articleKey = new URL(request.url).searchParams.get("articleKey")?.trim()
  if (!articleKey || articleKey.length > 160) {
    return errorResponse("invalid_request", "语篇标识格式不正确。", 400)
  }
  if (isDemoMode()) {
    return NextResponse.json({ data: { deleted: false } }, { status: 202 })
  }
  const auth = await authenticate()
  if (!auth.authenticated) {
    return auth.response
  }
  try {
    await deleteReadingArticle({ client: auth.client, userId: auth.userId, articleKey })
    return NextResponse.json({ data: { deleted: true } })
  } catch (error) {
    return databaseFailure(error, "delete")
  }
}
