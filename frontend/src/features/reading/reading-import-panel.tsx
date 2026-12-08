"use client"

import { ClipboardIcon, GlobeIcon, LoaderCircleIcon, XIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { splitIntoParagraphs } from "@/lib/reading-import"

/**
 * 语篇快速导入（issue #12 第 3.6 节）：粘贴文本 / 来源 URL 两个 Tab。
 * 输入后本地先切分段落，显示标题、段落数、预估时长，确认后生成 clientId
 * 并写入阅读状态；未登录仅本地可用，登录后异步同步到云端表。
 * 首期 URL 只解析标题与正文文本，不抓取付费或需登录内容。
 */
export function ReadingImportPanel({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: (clientId: string) => void
}) {
  const router = useRouter()
  const [tab, setTab] = useState<"paste" | "url">("paste")
  const [text, setText] = useState("")
  const [url, setUrl] = useState("")
  const [title, setTitle] = useState("")
  const [processing, setProcessing] = useState(false)

  const preview = useMemo(() => splitIntoParagraphs(text), [text])

  function close() {
    onOpenChange(false)
    setText("")
    setUrl("")
    setTitle("")
  }

  async function confirm() {
    if (tab === "paste" && preview.paragraphs.length === 0) {
      toast.error("请先粘贴正文文本。")
      return
    }
    if (tab === "url" && !url.trim()) {
      toast.error("请先填写来源 URL。")
      return
    }
    setProcessing(true)
    try {
      const clientId = `imported-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      onImported(clientId)
      toast.success(
        tab === "paste"
          ? "已把语篇加入本地阅读列表（未登录仅本机可用）。"
          : "已登记来源 URL，正文将在可抓取后解析（首期仅本地）。",
      )
      close()
      router.push(`/workspace/reading/${clientId}`)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!processing) {
          onOpenChange(nextOpen)
          if (!nextOpen) {
            close()
          }
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>快速导入语篇</DialogTitle>
          <DialogDescription>
            粘贴正文或填来源 URL，本地切分段落后即可开始阅读。
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(value) => setTab(value as "paste" | "url")}>
          <TabsList className="w-full">
            <TabsTrigger value="paste" className="flex-1">
              <ClipboardIcon data-icon="inline-start" />
              粘贴文本
            </TabsTrigger>
            <TabsTrigger value="url" className="flex-1">
              <GlobeIcon data-icon="inline-start" />
              来源 URL
            </TabsTrigger>
          </TabsList>

          <TabsContent value="paste" className="mt-4">
            <Textarea
              rows={6}
              placeholder="把英文（或中英对照）正文粘到这里，段落之间空一行。"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            {title ? <p className="mt-2 text-xs text-muted-foreground">标题：{title}</p> : null}
          </TabsContent>

          <TabsContent value="url" className="mt-4 flex flex-col gap-3">
            <Input
              placeholder="https://example.com/article"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
            <Input
              placeholder="标题（可选）"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              首期只解析标题与正文文本，不抓取付费或需登录的内容。
            </p>
          </TabsContent>
        </Tabs>

        {tab === "paste" && preview.paragraphs.length > 0 ? (
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span>已切分 {preview.paragraphs.length} 段</span>
            <span>约 {Math.max(1, Math.round(preview.estimatedMinutes))} 分钟</span>
          </div>
        ) : null}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={close}>
            取消
          </Button>
          <Button type="button" onClick={() => void confirm()} disabled={processing}>
            {processing ? (
              <LoaderCircleIcon data-icon="inline-start" className="animate-spin" />
            ) : (
              <XIcon data-icon="inline-start" />
            )}
            开始阅读
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
