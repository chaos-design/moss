import { splitExpressionHighlights } from "@/lib/expression-highlight"
import { cn } from "@/lib/utils"

/**
 * 例句正文：把目标表达标出来，其余文字保持原样。
 *
 * 参考样式：目标表达用主题蓝文字加粗，右侧衬一段浅蓝渐变底（左 65% 透明、
 * 右 35% 淡蓝），圆角 2px、左右各 1px 内边距。颜色固定、浅深主题共用，
 * 不用浏览器默认的 mark 黄底。
 */
export function ExpressionText({
  text,
  phrase,
  className,
}: {
  text: string
  phrase: string
  className?: string
}) {
  const segments = splitExpressionHighlights(text, phrase)
  return (
    <span className={cn("min-w-0", className)}>
      {segments.map((segment, index) =>
        segment.highlighted ? (
          <mark key={`${index}-${segment.text}`} className="expression-hl">
            {segment.text}
          </mark>
        ) : (
          <span key={`${index}-${segment.text}`}>{segment.text}</span>
        ),
      )}
    </span>
  )
}
