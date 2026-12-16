import { describe, expect, it } from "vitest";
import { compareShadowWords, passageFromCoach, shadowInstruction } from "./shadow-review";

describe("shadowing word comparison", () => {
  it("separates the Japanese introduction and handles apostrophes and punctuation", () => {
    const passage = passageFromCoach("お手本です。 I’m feeling a bit tired today. Let's take it easy tonight.");
    expect(compareShadowWords(passage, "I'm feeling a bit tired today let's take it easy tonight")).toEqual({missing:[], extra:[]});
  });
  it("finds omissions and substitutions in order", () => {
    expect(compareShadowWords("We should grab some coffee and catch up soon.", "We grab some tea and catch up soon")).toEqual({missing:["should","coffee"],extra:["tea"]});
    expect(compareShadowWords("Very very good", "Very good")?.missing).toEqual(["very"]);
  });
  it("does not promote unrelated, partial or missing audio", () => {
    for (const response of ["Green car", "we [unclear]", "", "we should"]) {
      expect(shadowInstruction("We should grab coffee", response).repeat).toBe(true);
    }
  });
  it("distinguishes coaching requests and matching words", () => {
    expect(shadowInstruction("I like tea", "もう少しゆっくり").feedback).toBe("");
    expect(shadowInstruction("I like tea", "I like tea").feedback).toContain("発音は未評価");
  });
});
