import { describe, expect, it } from "vitest"
import {
  createEmptyExpressionStudyState,
  createExpressionGroup,
  deleteExpressionGroup,
  findDuplicateGroupNames,
  getActiveFavorites,
  getActiveGroups,
  isExpressionGroupNameTaken,
  mergeExpressionStudyState,
  parseExpressionStudyState,
  recordExpressionProgress,
  renameExpressionGroup,
  resolveExpressionGroupIdByName,
  saveExpressionFilters,
  toggleExpressionFavorite,
  toggleExpressionGroupItem,
} from "@/lib/memory/expression-study-state"

const t = (iso: string) => new Date(iso)

describe("expression study state", () => {
  it("parses a legacy snapshot without the new field by filling empty defaults", () => {
    const parsed = parseExpressionStudyState({ updatedAt: "2026-01-01T00:00:00.000Z" })
    expect(parsed.favorites).toEqual({})
    expect(parsed.groups).toEqual({})
    expect(parsed.progress).toEqual({})
    expect(parsed.filters.value).toEqual({ query: "", categories: [], source: "all" })
  })

  it("resolves a recommended group by its real name instead of the fixed id", () => {
    const state = createExpressionGroup(
      createEmptyExpressionStudyState(),
      "user-group-1",
      "  A2 · 入门常用 ",
      t("2026-01-01T00:00:00.000Z"),
    )
    expect(resolveExpressionGroupIdByName(state, "A2 · 入门常用", "recommended:level-A2")).toBe(
      "user-group-1",
    )
    expect(resolveExpressionGroupIdByName(state, "B1 · 进阶", "recommended:level-B1")).toBe(
      "recommended:level-B1",
    )
  })

  it("drops malformed entries instead of letting them reach the merge", () => {
    const parsed = parseExpressionStudyState({
      favorites: {
        good: {
          identity: "good",
          addedAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
        bad: { identity: "bad" },
      },
      groups: { broken: { name: 1 } },
      progress: {
        weird: { status: "unknown", reviews: "many", updatedAt: "2026-01-01T00:00:00.000Z" },
      },
    })
    expect(Object.keys(parsed.favorites)).toEqual(["good"])
    expect(parsed.groups).toEqual({})
    expect(parsed.progress.weird.status).toBe("new")
    expect(parsed.progress.weird.reviews).toBe(0)
  })

  it("writes a tombstone on the second favorite toggle so deletion propagates", () => {
    const empty = createEmptyExpressionStudyState(t("2026-01-01T00:00:00.000Z"))
    const added = toggleExpressionFavorite(
      empty,
      "work:rule of thumb",
      t("2026-01-02T00:00:00.000Z"),
    )
    expect(getActiveFavorites(added)).toEqual(["work:rule of thumb"])

    const removed = toggleExpressionFavorite(
      added,
      "work:rule of thumb",
      t("2026-01-03T00:00:00.000Z"),
    )
    expect(getActiveFavorites(removed)).toEqual([])
    expect(removed.favorites["work:rule of thumb"].deletedAt).toBeTruthy()
  })

  it("keeps a remote deletion when it is newer than a local favorite", () => {
    const local = toggleExpressionFavorite(
      createEmptyExpressionStudyState(t("2026-01-01T00:00:00.000Z")),
      "work:rule of thumb",
      t("2026-01-02T00:00:00.000Z"),
    )
    const remote = toggleExpressionFavorite(
      toggleExpressionFavorite(
        createEmptyExpressionStudyState(t("2026-01-01T00:00:00.000Z")),
        "work:rule of thumb",
        t("2026-01-02T00:00:00.000Z"),
      ),
      "work:rule of thumb",
      t("2026-01-04T00:00:00.000Z"),
    )
    const merged = mergeExpressionStudyState(local, remote)
    expect(getActiveFavorites(merged)).toEqual([])
  })

  it("takes the maximum review count and the newest status when merging progress", () => {
    const base = createEmptyExpressionStudyState(t("2026-01-01T00:00:00.000Z"))
    const local = recordExpressionProgress(
      base,
      "work:a",
      { status: "learning", incrementReviews: true },
      t("2026-01-03T00:00:00.000Z"),
    )
    const remote = recordExpressionProgress(
      base,
      "work:a",
      { status: "mastered", incrementReviews: true },
      t("2026-01-02T00:00:00.000Z"),
    )
    // remote has one review too; bump it to five to pin the max rule.
    remote.progress["work:a"] = { ...remote.progress["work:a"], reviews: 5 }

    const merged = mergeExpressionStudyState(local, remote)
    expect(merged.progress["work:a"].reviews).toBe(5)
    expect(merged.progress["work:a"].status).toBe("learning")
  })

  it("merges symmetrically so two devices converge on the same snapshot", () => {
    const base = createEmptyExpressionStudyState(t("2026-01-01T00:00:00.000Z"))
    const a = saveExpressionFilters(
      base,
      { query: "alpha", categories: [], source: "all" },
      t("2026-01-02T00:00:00.000Z"),
    )
    const b = toggleExpressionFavorite(
      recordExpressionProgress(
        base,
        "work:b",
        { status: "mastered", incrementReviews: true },
        t("2026-01-02T00:00:00.000Z"),
      ),
      "work:b",
      t("2026-01-02T00:00:00.000Z"),
    )
    expect(mergeExpressionStudyState(a, b)).toEqual(mergeExpressionStudyState(b, a))
  })

  it("detects same-name groups without mutating them", () => {
    const base = createEmptyExpressionStudyState(t("2026-01-01T00:00:00.000Z"))
    const g1 = {
      id: "g1",
      name: "面试表达",
      itemIds: ["work:a"],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    }
    // 模拟跨设备合并后的两份同名组；检测只报告，不删除任何组（避免丢 itemIds）。
    const merged = {
      ...base,
      groups: { g1, g2: { ...g1, id: "g2", itemIds: ["work:b"] } },
    }
    expect(findDuplicateGroupNames(merged)).toContain("面试表达")
    expect(Object.keys(merged.groups)).toHaveLength(2)
  })

  it("rejects duplicate group names irrespective of case and whitespace", () => {
    const base = createEmptyExpressionStudyState(t("2026-01-01T00:00:00.000Z"))
    const created = createExpressionGroup(base, "g1", "面试表达", t("2026-01-01T00:00:00.000Z"))

    // 大小写/首尾空白不敏感地判重。
    expect(isExpressionGroupNameTaken(created, "  面试表达  ")).toBe(true)
    expect(isExpressionGroupNameTaken(created, "面试表达", "g1")).toBe(false)
    // state 层拒绝建同名组和改同名。
    expect(
      createExpressionGroup(created, "g2", "面试表达", t("2026-01-02T00:00:00.000Z")),
    ).toBe(created)
    // 重命名为另一个已存在组的名字会被拒绝；重命名为自身名字允许（no-op）。
    const withSecond = createExpressionGroup(
      created,
      "g2",
      "日常表达",
      t("2026-01-02T00:00:00.000Z"),
    )
    expect(
      renameExpressionGroup(withSecond, "g1", "日常表达", t("2026-01-03T00:00:00.000Z")),
    ).toBe(withSecond)
    expect(
      renameExpressionGroup(withSecond, "g1", "面试表达", t("2026-01-03T00:00:00.000Z")),
    ).not.toBe(withSecond)
    // 删除后名字可复用。
    const deleted = deleteExpressionGroup(created, "g1", t("2026-01-03T00:00:00.000Z"))
    expect(isExpressionGroupNameTaken(deleted, "面试表达")).toBe(false)
  })

  it("creates, fills and deletes a group with a tombstone", () => {
    const base = createEmptyExpressionStudyState(t("2026-01-01T00:00:00.000Z"))
    const created = createExpressionGroup(base, "g1", "面试表达", t("2026-01-01T00:00:00.000Z"))
    const filled = toggleExpressionGroupItem(
      created,
      "g1",
      "work:a",
      t("2026-01-02T00:00:00.000Z"),
    )
    expect(filled.groups.g1.itemIds).toEqual(["work:a"])

    const deleted = deleteExpressionGroup(filled, "g1", t("2026-01-03T00:00:00.000Z"))
    expect(getActiveGroups(deleted)).toEqual([])
  })
})
