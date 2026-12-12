import { NextResponse } from "next/server"
import { parseReadingProgressInput } from "@/lib/reading-import"
import { isDemoMode } from "@/lib/runtime-mode"
import { consumeSharedRateLimit } from "@/lib/server/rate-limit"
import {
  listReadingProgressFromCloud,
  upsertReadingProgress,
} from "@/lib/server/reading-repository"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { resolveSessionUser } from "@/lib/supabase/session"

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status })
}

async function authenticate() {
  const client = await getSupabaseServerClient()
  if (!client) {
    return {
      ok: false as const,
      response: errorResponse("service_not_configured", "服务端认证尚未配置。", 503),
    }
  }
  const user = await resolveSessionUser(client)
  if (!user) {
    return {
      ok: false as const,
      response: errorResponse("unauthorized", "请先登录后再同步阅读进度。", 401),
    }
  }
  const rateLimit = await consumeSharedRateLimit({ client, bucket: "reading" })
  if (!rateLimit) {
    return {
      ok: false as const,
      response: errorResponse("rate_limit_unavailable", "请求保护服务暂时不可用。", 503),
    }
  }
  if (rateLimit.limited) {
    return {
      ok: false as const,
      response: errorResponse("rate_limited", "阅读进度同步过于频繁，请稍后再试。", 429),
    }
  }
  return { ok: true as const, client, userId: user.id }
}

export async function GET() {
  if (isDemoMode()) {
    return NextResponse.json({ data: { cloudAvailable: false, progress: {} } })
  }
  const auth = await authenticate()
  if (!auth.ok) {
    return auth.response
  }
  try {
    const progress = await listReadingProgressFromCloud({
      client: auth.client,
      userId: auth.userId,
    })
    return NextResponse.json({
      data: { cloudAvailable: true, progress: Object.fromEntries(progress) },
    })
  } catch (error) {
    console.error("[api/reading/progress] read failed", error)
    return errorResponse("reading_progress_read_failed", "云端阅读进度暂时不可用。", 502)
  }
}

export async function PUT(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse("invalid_json", "请求体必须是有效 JSON。", 400)
  }
  const raw =
    body && typeof body === "object" && "progress" in body
      ? (body as { progress?: unknown }).progress
      : null
  const progress = parseReadingProgressInput(raw)
  if (!progress) {
    return errorResponse("invalid_request", "阅读进度字段不正确。", 400)
  }
  if (isDemoMode()) {
    return NextResponse.json({ data: { stored: false } }, { status: 202 })
  }
  const auth = await authenticate()
  if (!auth.ok) {
    return auth.response
  }
  try {
    await upsertReadingProgress({ client: auth.client, userId: auth.userId, progress })
    return NextResponse.json({ data: { stored: true } })
  } catch (error) {
    console.error("[api/reading/progress] write failed", error)
    return errorResponse(
      "reading_progress_write_failed",
      "阅读进度同步失败，本机进度不受影响。",
      502,
    )
  }
}
