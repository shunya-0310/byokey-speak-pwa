import { describe, expect, it } from "vitest";
import { ShadowInput } from "./shadow-input";

const voice = new Int16Array(640).fill(500).buffer;
const quiet = new ArrayBuffer(1280);

describe("overlapping shadowing audio", () => {
  it("keeps the first words through pauses, queued playback and a delayed ending", () => {
    const input = new ShadowInput();
    input.playbackStarted();
    for (let i = 0; i < 12; i++) input.push(voice, true);
    for (let i = 0; i < 40; i++) expect(input.push(quiet, false)).toBe(false);
    expect(input.take()).toEqual([]);
    input.turnComplete();
    for (let i = 0; i < 40; i++) expect(input.push(quiet, true)).toBe(false);
    for (let i = 0; i < 20; i++) expect(input.push(quiet, false)).toBe(false);
    input.push(voice, false);
    for (let i = 0; i < 24; i++) expect(input.push(quiet, false)).toBe(false);
    expect(input.push(quiet, false)).toBe(true);
    const frames = input.take();
    expect(frames.length).toBe(138);
    expect(frames[0]).toBe(voice);
    expect(frames[112]).toBe(voice);
    expect(input.take()).toEqual([]);
  });

  it("does not auto-submit silence or leak discarded audio into another exercise", () => {
    const input = new ShadowInput();
    input.playbackStarted();
    input.push(voice, true);
    input.reset();
    input.push(voice, false);
    input.turnComplete();
    for (let i = 0; i < 1600; i++) expect(input.push(quiet, false)).toBe(false);
    const frames = input.take();
    expect(frames.length).toBeLessThan(1500);
    expect(frames.every(f => f === quiet)).toBe(true);
  });
});
