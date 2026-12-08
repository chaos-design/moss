// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { ExpressionText } from "@/components/expression-text"

afterEach(cleanup)

describe("ExpressionText", () => {
  it("renders the target phrase with the blue gradient replica highlight", () => {
    const { container } = render(
      <ExpressionText text="As a rule of thumb, keep it short." phrase="rule of thumb" />,
    )

    const mark = container.querySelector("mark")
    expect(mark).not.toBeNull()
    expect(mark?.textContent).toBe("rule of thumb")
    // 参考样式：主题蓝文字加粗 + 右侧浅蓝渐变底（expression-hl），不用浏览器默认 mark 黄底。
    expect(mark?.className).toContain("expression-hl")
    expect(mark?.className).not.toMatch(/text-chart-4|underline/)
    expect(mark?.className).not.toMatch(/bg-(primary|yellow|chart-4)/)
  })

  it("leaves the surrounding text unchanged and unhighlighted", () => {
    const { container } = render(
      <ExpressionText text="As a rule of thumb, keep it short." phrase="rule of thumb" />,
    )

    const spans = [...container.querySelectorAll("span")]
    expect(spans.some((span) => span.textContent === "As a ")).toBe(true)
    expect(spans.some((span) => span.textContent === ", keep it short.")).toBe(true)
  })
})
