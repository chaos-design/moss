"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useAuth } from "@/components/auth-provider"
import {
  deleteCloudReadingWordNote,
  loadCloudReadingWordNotes,
  saveCloudReadingWordNote,
} from "@/lib/reading-client"
import { normalizeReadingPhrase } from "@/lib/reading-page"
import type { ReadingWordNote } from "@/lib/reading-types"
import {
  addRelatedPhrase,
  createReadingWordNoteId,
  getReadingWordNoteIdentity,
  getReadingWordNotesStorageKey,
  loadLocalReadingWordNotes,
  markReadingWordNoteDeleted,
  mergeReadingWordNotes,
  type RelatedPhraseResult,
  removeRelatedPhrase,
  saveLocalReadingWordNotes,
  upsertReadingWordNote,
} from "@/lib/reading-word-notes"

/**
 * 本地优先的阅读词组状态（R4/R6/R7）。
 * 本机写入先成功，云端失败只降级提示，不回滚本机；删除写墓碑。
 */
export type ReadingWordNotesSyncState = "local" | "syncing" | "synced" | "degraded"

type NoteSource = {
  paragraphIndex: number
  sentenceIndex: number
}

type SyncAction =
  | { type: "upsert"; note: ReadingWordNote }
  | { type: "delete"; clientId: string }

export function useReadingWordNotes(articleKey: string) {
  const { user } = useAuth()
  const userId = user?.id
  const [notes, setNotes] = useState<ReadingWordNote[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [syncState, setSyncState] = useState<ReadingWordNotesSyncState>("local")
  const timers = useRef<number[]>([])

  useEffect(() => {
    setHydrated(false)
    const local = loadLocalReadingWordNotes(window.localStorage, userId).filter(
      (note) => note.articleKey === articleKey,
    )
    setNotes(local)
    setSyncState(userId ? "syncing" : "local")

    if (!userId) {
      setHydrated(true)
      return
    }

    const controller = new AbortController()
    void loadCloudReadingWordNotes(articleKey, controller.signal)
      .then(({ notes: remote }) => {
        if (controller.signal.aborted) {
          return
        }
        setNotes((current) => {
          const merged = mergeReadingWordNotes(current, remote).filter(
            (note) => note.articleKey === articleKey,
          )
          try {
            saveLocalReadingWordNotes(window.localStorage, merged, userId)
          } catch {
            // 本机缓存不足不影响当前阅读。
          }
          return merged
        })
        setSyncState("synced")
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSyncState("degraded")
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setHydrated(true)
        }
      })

    return () => controller.abort()
  }, [articleKey, userId])

  useEffect(
    () => () => {
      for (const timer of timers.current) {
        window.clearTimeout(timer)
      }
      timers.current = []
    },
    [],
  )

  const commit = useCallback(
    (next: ReadingWordNote[], action: SyncAction) => {
      setNotes(next)
      try {
        saveLocalReadingWordNotes(window.localStorage, next, userId)
      } catch {
        // 本机写入失败时仍保留内存状态。
      }

      if (!userId) {
        setSyncState("local")
        return
      }

      setSyncState("syncing")
      const timer = window.setTimeout(() => {
        void (async () => {
          const run = async () =>
            action.type === "delete"
              ? await deleteCloudReadingWordNote(action.clientId)
              : await saveCloudReadingWordNote(action.note)
          try {
            let stored = await run()
            if (!stored) {
              await new Promise((resolve) => window.setTimeout(resolve, 600))
              stored = await run()
            }
            setSyncState(stored ? "synced" : "degraded")
          } catch {
            setSyncState("degraded")
          }
        })()
      }, 800)
      timers.current.push(timer)
    },
    [userId],
  )

  const ensureNote = useCallback(
    (phrase: string, source: NoteSource): ReadingWordNote => {
      const normalized = normalizeReadingPhrase(phrase)
      const now = new Date().toISOString()
      const existing = notes.find(
        (note) => note.articleKey === articleKey && note.normalizedPhrase === normalized,
      )
      const next: ReadingWordNote = existing
        ? { ...existing, phrase: phrase.trim(), deletedAt: undefined, updatedAt: now }
        : {
            clientId: createReadingWordNoteId(),
            articleKey,
            phrase: phrase.trim(),
            normalizedPhrase: normalized,
            relatedPhrases: [],
            sourceParagraphIndex: source.paragraphIndex,
            sourceSentenceIndex: source.sentenceIndex,
            createdAt: now,
            updatedAt: now,
          }
      const nextNotes = upsertReadingWordNote(
        notes.filter((note) => note.articleKey === articleKey),
        next,
      )
      commit(nextNotes, { type: "upsert", note: next })
      return next
    },
    [articleKey, commit, notes],
  )

  const updateNote = useCallback(
    (note: ReadingWordNote) => {
      const nextNotes = upsertReadingWordNote(notes, note)
      commit(nextNotes, { type: "upsert", note })
    },
    [commit, notes],
  )

  const markDeleted = useCallback(
    (note: ReadingWordNote) => {
      const now = new Date().toISOString()
      const nextNotes = markReadingWordNoteDeleted(notes, getReadingWordNoteIdentity(note), now)
      commit(nextNotes, { type: "delete", clientId: note.clientId })
    },
    [commit, notes],
  )

  const toggleStar = useCallback(
    (note: ReadingWordNote, starred: boolean) => {
      const next: ReadingWordNote = {
        ...note,
        ...(starred ? { starred: true } : { starred: undefined }),
        updatedAt: new Date().toISOString(),
      }
      updateNote(next)
    },
    [updateNote],
  )

  const addPhrase = useCallback(
    (
      note: ReadingWordNote,
      input: { phrase: string; translation?: string; note?: string },
    ): RelatedPhraseResult => {
      const result = addRelatedPhrase(note, input)
      if (result.ok) {
        updateNote(result.note)
      }
      return result
    },
    [updateNote],
  )

  const removePhrase = useCallback(
    (note: ReadingWordNote, phrase: string) => {
      updateNote(removeRelatedPhrase(note, phrase))
    },
    [updateNote],
  )

  const visibleNotes = useMemo(
    () => notes.filter((note) => note.articleKey === articleKey && !note.deletedAt),
    [articleKey, notes],
  )

  return {
    notes: visibleNotes,
    hydrated,
    syncState,
    storageKey: getReadingWordNotesStorageKey(userId),
    ensureNote,
    updateNote,
    markDeleted,
    toggleStar,
    addPhrase,
    removePhrase,
  }
}
