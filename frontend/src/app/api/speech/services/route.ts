import { NextResponse } from "next/server"
import { isRateLimited } from "@/lib/server/rate-limit"
import { speechRateLimitKey } from "@/lib/server/speech-gateway"
import { probeLocalSpeechServices } from "@/lib/speech-services"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { resolveSessionUser } from "@/lib/supabase/session"

/**
 * 「重新检测」按钮使用的诊断接口。首屏状态由设置页在服务端探测后直接注入，
 * 这里只在学习者主动刷新时重跑一次，并复用同一份缓存。
 *
 * 该接口会对本机端口发探测请求并回传服务状态/延迟，生产环境与回环语音代理一样
 * 要求登录，避免未鉴权调用者探测部署主机并借此放大本机连接数。
 */
export async function GET(
  request: Request = new Request("https://moss.local/api/speech/services"),
) {
  let userId: string | null = null
  if (process.env.NODE_ENV === "production") {
    const client = await getSupabaseServerClient()
    const user = client ? await resolveSessionUser(client) : null
    if (!user) {
      return NextResponse.json(
        {
          error: {
            code: "speech_unauthorized",
            message: "重新检测本机语音服务前请先登录。",
          },
        },
        { status: 401 },
      )
    }
    userId = user.id
  }

  const limited = isRateLimited({
    key: speechRateLimitKey(request, "services", userId),
    limit: 30,
    windowMs: 60_000,
  })
  if (limited) {
    return NextResponse.json(
      { error: { code: "rate_limited", message: "检测过于频繁，请稍后再试。" } },
      { status: 429, headers: { "Retry-After": "60" } },
    )
  }

  const checkedAt = Date.now()
  const services = await probeLocalSpeechServices({ now: checkedAt, force: true })
  return NextResponse.json(
    { data: { checkedAt, services } },
    { headers: { "Cache-Control": "no-store" } },
  )
}
