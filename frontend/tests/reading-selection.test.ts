import { describe, expect, it } from "vitest"
import {
  buildReadingSelection,
  collectParagraphPhrases,
  matchPhraseToLibrary,
} from "../src/lib/reading-selection"

describe("matchPhraseToLibrary", () => {
  it("matches a built-in idiom after normalization", () => {
    const result = matchPhraseToLibrary("  Keep   Tabs On  ")
    expect(result.matched).toBe(true)
    if (result.matched) {
      expect(result.item.phrase).toBe("keep tabs on")
      expect(result.item.meaning).toContain("关注")
    }
  })

  it("returns a miss for unknown phrases without network", () => {
    const result = matchPhraseToLibrary("definitely-not-in-any-library-xyz")
    expect(result.matched).toBe(false)
    if (!result.matched) {
      expect(result.phrase).toBe("definitely-not-in-any-library-xyz")
    }
  })

  it("treats empty input as a miss", () => {
    expect(matchPhraseToLibrary("   ").matched).toBe(false)
  })
})

describe("buildReadingSelection", () => {
  it("carries source sentence and translation with normalized phrase", () => {
    const selection = buildReadingSelection({
      phrase: "On The House",
      articleKey: "pride-and-prejudice",
      paragraphIndex: 1,
      sentenceIndex: 0,
      sourceSentence: {
        index: 0,
        english: "It is on the house.",
        chinese: "它免费。",
        vocabulary: [],
      },
    })
    expect(selection.normalizedPhrase).toBe("on the house")
    expect(selection.sourceSentence).toBe("It is on the house.")
    expect(selection.sourceTranslation).toBe("它免费。")
    expect(selection.articleKey).toBe("pride-and-prejudice")
  })
})

describe("collectParagraphPhrases", () => {
  it("deduplicates annotated phrases in order", () => {
    const phrases = collectParagraphPhrases({
      index: 0,
      english: "",
      chinese: "",
      sentences: [
        {
          index: 0,
          english: "",
          chinese: "",
          vocabulary: [
            { text: "Keep Tabs On", note: "" },
            { text: "keep tabs on", note: "" },
            { text: "call it a day", note: "" },
          ],
        },
      ],
    })
    expect(phrases).toEqual(["Keep Tabs On", "call it a day"])
  })
})
