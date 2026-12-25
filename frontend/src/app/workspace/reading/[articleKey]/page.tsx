import type { Metadata } from "next"
import { ReadingWorkspace } from "@/features/reading/reading-workspace"
import { getReadingArticle } from "@/lib/reading-articles"

export const metadata: Metadata = {
  title: "阅读工作区",
  description: "单篇在线阅读：全篇对照与逐句精读在同一工作区切换。",
}

type ReadingDetailParams = {
  articleKey: string
}

export default async function ReadingDetailPage({
  params,
}: {
  params: Promise<ReadingDetailParams>
}) {
  const { articleKey } = await params
  const article = getReadingArticle(articleKey)

  // 内置语篇走工作区；导入语篇（clientId）由前端本地状态恢复，页面只负责解析参数。
  if (!article) {
    // 未知 slug 不直接 404，交给前端工作区展示「语篇暂不可用」，
    // 让导入语篇 / 跨设备恢复有降级出口。
    return <ReadingWorkspace articleKey={articleKey} />
  }

  return <ReadingWorkspace articleKey={articleKey} />
}
