import type { SupabaseClient } from "@supabase/supabase-js"
import type { ReadingWordNote } from "@/lib/reading-types"

/** 服务端阅读词组笔记仓储：只做 Supabase 行映射与 CRUD。 */
type NoteRow = {
  client_id?: unknown
  article_key?: unknown
  phrase?: unknown
  normalized_phrase?: unknown
  translation?: unknown
  note?: unknown
  starred?: unknown
  related_phrases?: unknown
  source_paragraph_index?: unknown
  source_sentence_index?: unknown
  created_at?: unknown
  updated_at?: unknown
  deleted_at?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function optionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined
}

function toIso(value: unknown, fallback: string): string {
  if (typeof value !== "string") {
    return fallback
  }
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? fallback : new Date(parsed).toISOString()
}

function parseNoteRow(row: NoteRow): ReadingWordNote | null {
  if (
    typeof row.client_id !== "string" ||
    typeof row.article_key !== "string" ||
    typeof row.phrase !== "string" ||
    typeof row.normalized_phrase !== "string" ||
    !Array.isArray(row.related_phrases)
  ) {
    return null
  }
  const now = new Date().toISOString()
  const createdAt = toIso(row.created_at, now)
  return {
    clientId: row.client_id,
    articleKey: row.article_key,
    phrase: row.phrase,
    normalizedPhrase: row.normalized_phrase,
    ...(optionalText(row.translation) ? { translation: optionalText(row.translation) } : {}),
    ...(optionalText(row.note) ? { note: optionalText(row.note) } : {}),
    ...(row.starred === true ? { starred: true } : {}),
    relatedPhrases: row.related_phrases.filter(isRecord).flatMap((item) => {
      if (typeof item.phrase !== "string") {
        return []
      }
      return [
        {
          phrase: item.phrase,
          ...(optionalText(item.translation)
            ? { translation: optionalText(item.translation) }
            : {}),
          ...(optionalText(item.note) ? { note: optionalText(item.note) } : {}),
          createdAt: toIso(item.createdAt ?? item.created_at, createdAt),
        },
      ]
    }),
    sourceParagraphIndex:
      typeof row.source_paragraph_index === "number" ? row.source_paragraph_index : 0,
    sourceSentenceIndex:
      typeof row.source_sentence_index === "number" ? row.source_sentence_index : 0,
    createdAt,
    updatedAt: toIso(row.updated_at, createdAt),
    ...(row.deleted_at ? { deletedAt: toIso(row.deleted_at, now) } : {}),
  }
}

export async function listReadingWordNotesFromCloud({
  client,
  userId,
  articleKey,
}: {
  client: SupabaseClient
  userId: string
  articleKey: string
}) {
  const { data, error } = await client
    .from("reading_word_notes")
    .select(
      "client_id,article_key,phrase,normalized_phrase,translation,note,starred,related_phrases,source_paragraph_index,source_sentence_index,created_at,updated_at,deleted_at",
    )
    .eq("user_id", userId)
    .eq("article_key", articleKey)
    .order("updated_at", { ascending: false })

  if (error) {
    throw error
  }
  const rows = Array.isArray(data) ? (data as NoteRow[]) : []
  return rows.map(parseNoteRow).filter((note): note is ReadingWordNote => note !== null)
}

export async function upsertReadingWordNoteInCloud({
  client,
  userId,
  note,
}: {
  client: SupabaseClient
  userId: string
  note: ReadingWordNote
}) {
  const { error } = await client.from("reading_word_notes").upsert(
    {
      user_id: userId,
      client_id: note.clientId,
      article_key: note.articleKey,
      phrase: note.phrase,
      normalized_phrase: note.normalizedPhrase,
      translation: note.translation ?? null,
      note: note.note ?? null,
      starred: note.starred === true,
      related_phrases: note.relatedPhrases,
      source_paragraph_index: note.sourceParagraphIndex,
      source_sentence_index: note.sourceSentenceIndex,
      created_at: note.createdAt,
      updated_at: note.updatedAt,
      deleted_at: note.deletedAt ?? null,
    },
    { onConflict: "user_id,article_key,normalized_phrase" },
  )
  if (error) {
    throw error
  }
}

export async function deleteReadingWordNoteInCloud({
  client,
  userId,
  clientId,
}: {
  client: SupabaseClient
  userId: string
  clientId: string
}) {
  const deletedAt = new Date().toISOString()
  const { error } = await client
    .from("reading_word_notes")
    .update({ deleted_at: deletedAt, updated_at: deletedAt })
    .eq("user_id", userId)
    .eq("client_id", clientId)
  if (error) {
    throw error
  }
}
