import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../domain/models";
import { liveSetup, missingShadowExample, spokenModeRequest } from "./live";

describe("missing shadowing passages", () => {
  it.each([
    ["バッチリ。リズムに乗れてるよ。もう一つ練習しよう。", "next"],
    ["素晴らしい調子だよ。続けて次のフレーズにいこう。", "next"],
    ["じゃあ、もう一度やろう。", "repeat"],
    ["同じフレーズをもう1回。", "repeat"],
    ["オッケー、ついてきてね。", "continue"]
  ])("continues after %s", (cue, action) => {
    expect(missingShadowExample(cue, "I love coffee.")).toBe(action);
  });
  it.each([
    "じゃあ次いくよ。 The coffee shop was really crowded.",
    "もう一度。 I'm fine.",
    "もう一度やってみますか？",
    "次は休憩しましょう。",
    "この表現は過去形です。"
  ])("leaves complete passages or questions alone: %s", text => {
    expect(missingShadowExample(text, "I love coffee.")).toBeUndefined();
  });
  it("uses the learner's request when the reply is just an acknowledgement", () => {
    expect(missingShadowExample("はい。", "もう一度やろう")).toBe("repeat");
    expect(missingShadowExample("はい。", "次のフレーズにいこう")).toBe("next");
    expect(missingShadowExample("次に進みましょう", "ちょっと待って")).toBeUndefined();
  });
});

describe("Live mode changes", () => {
  it.each(["シャドーイングがしたい。", "簡単なシャドーイングから始めたい", "シャドーイングの練習をしたいんだけど。"])("starts on %s", text => {
    expect(spokenModeRequest(text)).toBe("shadow");
  });
  it.each(["そろそろ普通の英会話に戻ろうか。", "普通の会話に戻って", "シャドーイングをやめてください"])("returns on %s", text => {
    expect(spokenModeRequest(text)).toBe("talk");
  });
  it.each(["シャドーイングって何？", "シャドーイングはしたくない", "シャドーイングがしたいわけじゃない", "What do you like to do?", "もう一度", "次へ"])("ignores %s", text => {
    expect(spokenModeRequest(text)).toBeUndefined();
  });
  it("changes turn handling and available action while preserving voice and skills", () => {
    const talk = liveSetup(DEFAULT_SETTINGS).setup;
    const shadow = liveSetup(DEFAULT_SETTINGS, "shadow").setup;
    expect(talk.realtimeInputConfig.activityHandling).toBe("START_OF_ACTIVITY_INTERRUPTS");
    expect(shadow.realtimeInputConfig.activityHandling).toBe("NO_INTERRUPTION");
    expect(talk.tools[0].functionDeclarations[0].name).toBe("start_shadowing");
    expect(shadow.tools[0].functionDeclarations[0].name).toBe("resume_conversation");
    expect(shadow.generationConfig).toEqual(talk.generationConfig);
    expect(shadow.systemInstruction.parts[0].text).toContain(DEFAULT_SETTINGS.coachSkills);
    expect(shadow.systemInstruction.parts[0].text).not.toContain("start in simple English");
  });
});
