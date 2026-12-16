// Word order and repeated words matter. Never infer a pronunciation score.
function words(text: string) {
  return text.normalize("NFKC").replace(/[’‘]/g, "'").toLowerCase().match(/[a-z]+(?:'[a-z]+)*|[0-9]+/g) ?? [];
}

export function passageFromCoach(text: string) {
  // Live's Japanese cue precedes the English passage.
  const tail = text.split(/[ぁ-んァ-ヿ一-龯]/u).at(-1)?.replace(/^[^a-zA-Z0-9]+/, "").trim() ?? "";
  return words(tail).length >= 2 ? tail : "";
}

export function compareShadowWords(passage: string, transcript: string) {
  const expected = words(passage);
  const heard = words(transcript);
  if (!expected.length || !heard.length || expected.length > 250 || heard.length > 250 || /\[unclear\]/i.test(transcript)) return null;
  const lengths = Array.from({ length: expected.length + 1 }, () => new Uint16Array(heard.length + 1));
  for (let i = expected.length - 1; i >= 0; i--) {
    for (let j = heard.length - 1; j >= 0; j--) {
      lengths[i][j] = expected[i] === heard[j] ? 1 + lengths[i + 1][j + 1] : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  const missing: string[] = [], extra: string[] = [];
  let i = 0, j = 0;
  while (i < expected.length || j < heard.length) {
    if (expected[i] === heard[j]) { i++; j++; }
    else if (j === heard.length || (i < expected.length && lengths[i + 1][j] >= lengths[i][j + 1])) missing.push(expected[i++]);
    else extra.push(heard[j++]);
  }
  return {missing, extra};
}

export function shadowInstruction(passage: string, transcript: string) {
  const review = compareShadowWords(passage, transcript);
  const command = /[ぁ-んァ-ヿ一-龯]/u.test(transcript) || /^(?:please )?(?:next(?: phrase)?|repeat(?: that)?|slower|back to free talk|stop shadowing)[.! ]*$/i.test(transcript.trim());
  if (command) return {
    repeat: false,
    feedback: "",
    instruction: "Handle this learner utterance as a possible practice request or question. If it is not a request, repeat the previous passage without praise. Learner utterance: " + JSON.stringify(transcript)
  };
  if (!review) return {
    repeat: true,
    feedback: "聞き取りが不確かなため照合できません。もう一度試してください。",
    instruction: "No reliable word comparison. Do not evaluate. Repeat the previous passage slowly."
  };
  const {missing, extra} = review;
  if (!missing.length && !extra.length) return {
    repeat: false,
    feedback: "文字起こしの単語はお手本と一致しました。発音は未評価です。",
    instruction: "Words match in the transcript only. Do not evaluate or praise. Continue with the next English passage."
  };
  const feedback = [
    missing.length ? "聞き取れなかった語　" + missing.join(" · ") : "",
    extra.length ? "お手本と異なる語　" + extra.join(" · ") : ""
  ].filter(Boolean).join(" ／ ");
  return {
    repeat: true,
    feedback,
    instruction: "Words differ. Say only 「同じ文をもう一度練習しましょう」 then repeat the PREVIOUS passage verbatim, slowly. No praise or assessment. Do not advance. Passage: " + JSON.stringify(passage)
  };
}
