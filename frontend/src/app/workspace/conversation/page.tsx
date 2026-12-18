import type { Metadata } from "next"
import { ConversationWorkspace } from "@/features/conversation/conversation-workspace"
import { createCustomConversationScene, getConversationScene } from "@/lib/conversation-scenes"

export const metadata: Metadata = {
  title: "AI 对话",
  description: "在连续情景中进行中英文对话、纠错与知识找回。",
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (value === undefined) {
    return undefined
  }
  return Array.isArray(value) ? value[0] : value
}

export default async function ConversationPage({
  searchParams,
}: {
  searchParams: Promise<{
    memory?: string | string[]
    scene?: string | string[]
    custom?: string | string[]
    topic?: string | string[]
    phrase?: string | string[]
    meaning?: string | string[]
  }>
}) {
  const resolvedSearchParams = await searchParams
  const requestedScene = firstParam(resolvedSearchParams.scene)
  const focusMemoryItemId = firstParam(resolvedSearchParams.memory)

  // ?custom=1 进入自定义对话模式：话题/表达目标由调用方（阅读工作区带入会话）给出。
  const customMode = firstParam(resolvedSearchParams.custom) === "1"
  const scene = customMode
    ? createCustomConversationScene(firstParam(resolvedSearchParams.topic) ?? "", {
        phrase: firstParam(resolvedSearchParams.phrase),
        meaning: firstParam(resolvedSearchParams.meaning),
      })
    : getConversationScene(requestedScene)

  return (
    <ConversationWorkspace
      key={`${scene.id}:${customMode ? "custom" : ""}:${focusMemoryItemId ?? ""}`}
      focusMemoryItemId={focusMemoryItemId}
      scene={scene}
      restoreLastScene={!requestedScene && !customMode}
    />
  )
}
