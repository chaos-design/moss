/**
 * 链接导入用：抓取外部文章正文，供语篇生成参考。
 * 服务端专属，带超时与 UA；正文粗提取（去脚本/样式/导航，取段落文本），
 * 截断到固定长度避免撑爆 prompt。抓取失败返回 null，由调用方回退到按链接主题生成。
 */

export type UrlContent = {
  title: string
  body: string
}

const contentLimit = 6_000

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  return match?.[1]?.replace(/\s+/g, " ").trim() ?? ""
}

function extractBody(html: string): string {
  // 去脚本/样式/非正文块，再把标签替成换行。
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<aside[\s\S]*?<\/aside>/gi, " ")
  const text = cleaned
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|h[1-6]|div|blockquote|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length >= 40) // 只保留足够长的段落，滤掉导航碎片
    .join("\n")
  return text.trim()
}

export async function fetchReadingUrlContent(url: string): Promise<UrlContent | null> {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null
  }
  try {
    const response = await fetch(parsed.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; Moss-Reading/1.0; +learning-reader)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(15_000),
      redirect: "follow",
    })
    if (!response.ok) {
      return null
    }
    const html = await response.text()
    const body = extractBody(html)
    if (body.length < 80) {
      return null
    }
    return {
      title: extractTitle(html) || parsed.hostname,
      body: body.slice(0, contentLimit),
    }
  } catch {
    return null
  }
}
