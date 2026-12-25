import { BookOpenTextIcon } from "lucide-react"
import type { Metadata } from "next"
import { PageHeading } from "@/components/page-heading"
import { ReadingArticleList } from "@/features/reading/reading-article-list"

export const metadata: Metadata = {
  title: "在线阅读",
  description: "以全篇对照与逐句精读两种方式读懂真实语篇，并把地道表达纳入复习。",
}

export default function ReadingListPage() {
  return (
    <div className="flex flex-col gap-7">
      <PageHeading
        eyebrow="Online reading"
        title="在线阅读学习"
        description="通读把握主旨，逐句拆解词句；划词即可看地道表达或快速导入个人词库。"
        icon={BookOpenTextIcon}
        motif="notebook"
      />
      <ReadingArticleList />
    </div>
  )
}
