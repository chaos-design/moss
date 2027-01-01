import { NextResponse } from "next/server"
import { parseReadingWordNoteInput } from "@/lib/reading-word-notes"
import { isDemoMode } from "@/lib/runtime-mode"
import { consumeSharedRateLimit } from "@/lib/server/rate-limit"
import {
  deleteReadingWordNoteInCloud,
  listReadingWordNotesFromCloud,
  upsertReadingWordNoteInCloud,
} from "@/lib/server/reading-word-notes-repository"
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
      response: errorResponse("unauthorized", "请先登录后再同步阅读词组。", 401),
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
      response: errorResponse("rate_limited", "阅读词组同步过于频繁，请稍后再试。", 429),
    }
  }
  return { ok: true as const, client, userId: user.id }
}

function validKey(value: string | null): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 160
}

export async function GET(request: Request) {
  const articleKey = new URL(request.url).searchParams.get("articleKey")?.trim() ?? null
  if (!validKey(articleKey)) {
    return errorResponse("invalid_request", "语篇标识格式不正确。", 400)
  }
  if (isDemoMode()) {
    return NextResponse.json({ data: { cloudAvailable: false, notes: [] } })
  }
  const auth = await authenticate()
  if (!auth.ok) {
    return auth.response
  }
  try {
    const notes = await listReadingWordNotesFromCloud({
      client: auth.client,
      userId: auth.userId,
      articleKey,
    })
    return NextResponse.json({ data: { cloudAvailable: true, notes } })
  } catch (error) {
    console.error("[api/reading/word-notes] read failed", error)
    return errorResponse("reading_word_notes_read_failed", "云端阅读词组暂时不可用。", 502)
  }
}

export async function PUT(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return errorResponse("invalid_json", "请求体必须是有效 JSON。", 400)
  }
  const raw = body && typeof body === "object" && "note" in body ? body.note : null
  const note = parseReadingWordNoteInput(raw)
  if (!note) {
    return errorResponse("invalid_request", "阅读词组字段不正确。", 400)
  }
  if (isDemoMode()) {
    return NextResponse.json({ data: { stored: false } }, { status: 202 })
  }
  const auth = await authenticate()
  if (!auth.ok) {
    return auth.response
  }
  try {
    await upsertReadingWordNoteInCloud({ client: auth.client, userId: auth.userId, note })
    return NextResponse.json({ data: { stored: true } })
  } catch (error) {
    console.error("[api/reading/word-notes] write failed", error)
    return errorResponse(
      "reading_word_notes_write_failed",
      "阅读词组同步失败，本机内容不受影响。",
      502,
    )
  }
}

export async function DELETE(request: Request) {
  const clientId = new URL(request.url).searchParams.get("clientId")?.trim() ?? null
  if (!validKey(clientId)) {
    return errorResponse("invalid_request", "词组笔记标识格式不正确。", 400)
  }
  if (isDemoMode()) {
    return NextResponse.json({ data: { stored: false } }, { status: 202 })
  }
  const auth = await authenticate()
  if (!auth.ok) {
    return auth.response
  }
  try {
    await deleteReadingWordNoteInCloud({ client: auth.client, userId: auth.userId, clientId })
    return NextResponse.json({ data: { stored: true } })
  } catch (error) {
    console.error("[api/reading/word-notes] delete failed", error)
    return errorResponse(
      "reading_word_notes_write_failed",
      "阅读词组删除失败，本机内容不受影响。",
      502,
    )
  }
}
