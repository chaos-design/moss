import type { createServerClient } from "@supabase/ssr"
import type { User } from "@supabase/supabase-js"

/** middleware 与 Server Component 共用；结构类型也便于测试用最小 mock 覆盖。 */
type SupabaseAuthClient = ReturnType<typeof createServerClient>

/**
 * 只有「连不上 Supabase Auth」才允许降级。4xx（无会话、凭证失效）必须继续按未登录处理，
 * 否则会放宽登录校验。
 */
function isAuthNetworkFailure(error: unknown) {
  if (!error || typeof error !== "object") {
    return false
  }
  const { name, status, message } = error as {
    name?: string
    status?: number
    message?: string
  }
  if (typeof status === "number" && status >= 400) {
    return false
  }
  return (
    name === "AuthRetryableFetchError" ||
    name === "AuthUnknownError" ||
    status === 0 ||
    /fetch failed|network|timeout|ECONN|ENOTFOUND|EAI_AGAIN|socket hang up/i.test(message ?? "")
  )
}

type SessionVerification =
  | { kind: "user"; user: User }
  | { kind: "anonymous" }
  | { kind: "network-error" }

/** 唯一的联网校验入口：getUser() 会向 Supabase Auth 验签，是授权判断的唯一可信来源。 */
async function verifySession(supabase: SupabaseAuthClient): Promise<SessionVerification> {
  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()
    if (user) {
      return { kind: "user", user }
    }
    if (error && isAuthNetworkFailure(error)) {
      return { kind: "network-error" }
    }
    return { kind: "anonymous" }
  } catch (error) {
    return isAuthNetworkFailure(error) ? { kind: "network-error" } : { kind: "anonymous" }
  }
}

/**
 * 服务端 API 路由与服务器 facade 共用的会话解析。
 *
 * 只接受 getUser() 联网验签通过的用户。getSession() 在服务端不验签（只检查 cookie 里的
 * access_token / refresh_token / expires_at 是否存在，user 属性原样返回），绝不能作为授权
 * 依据，否则伪造 cookie 即可冒充任意用户。网络不可达时此处失败关闭，由调用方决定是否降级。
 */
export async function resolveSessionUser(supabase: SupabaseAuthClient): Promise<User | null> {
  const verified = await verifySession(supabase)
  return verified.kind === "user" ? verified.user : null
}

/**
 * 判断当前服务端请求是否带有可用会话，仅用于导航 UX（middleware / 登录页跳转）。
 *
 * Node fetch 连不上 Supabase Auth 时（本机 / 受限网络），getUser() 会抛
 * AuthRetryableFetchError，浏览器却能正常登录；若直接判未登录，登录后的跳转会表现为
 * 「只刷新当前页面，进不去系统页面」。因此仅在确认是网络故障时降级读本地 cookie。
 *
 * 注意：此处的 getSession() 结果未经验签，只用于决定是否重定向，不代表已认证身份；
 * 任何 API 授权、限流键与服务操作都必须使用 resolveSessionUser()。
 *
 * 该降级默认只在非生产环境生效。生产构建里「网络错误即信任 cookie」会让伪造会话穿过
 * /workspace 守卫（数据 API 仍会 401，因此限于 UI 外壳）；确需在没有出口受限的认证服务
 * 的自托管环境启用时，必须显式设置 MOSS_ALLOW_UNVERIFIED_SESSION_FALLBACK=true。
 */
export async function hasUsableSession(supabase: SupabaseAuthClient): Promise<boolean> {
  const verified = await verifySession(supabase)
  if (verified.kind === "user") {
    return true
  }
  if (verified.kind !== "network-error") {
    return false
  }
  if (
    process.env.NODE_ENV === "production" &&
    process.env.MOSS_ALLOW_UNVERIFIED_SESSION_FALLBACK !== "true"
  ) {
    return false
  }
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    return Boolean(session?.user)
  } catch {
    return false
  }
}
