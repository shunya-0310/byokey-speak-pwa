// live-mic.js delivers 40 ms of mono PCM per frame. Keep the entire overlap
// until both the server turn and the local playback queue have finished.
export class ShadowInput {
  private frames: ArrayBuffer[] = [];
  private voiced = 0;
  private quiet = 0;
  private afterPlayback = 0;
  private capturing = false;
  private complete = false;

  reset() {
    this.frames = [];
    this.voiced = this.quiet = this.afterPlayback = 0;
    this.capturing = this.complete = false;
  }

  playbackStarted() {
    this.capturing = true;
    this.complete = false;
    this.afterPlayback = 0;
  }

  turnComplete() {
    this.capturing = this.complete = true;
  }

  get canSubmit() {
    return this.complete && this.afterPlayback > 0 && this.frames.length > 0;
  }

  push(pcm: ArrayBuffer, playing: boolean) {
    if (!this.capturing) return false;
    const samples = new Int16Array(pcm);
    let energy = 0;
    for (const sample of samples) energy += sample * sample;
    if (energy / samples.length >= 160 ** 2) {
      this.voiced++;
      this.quiet = 0;
    } else {
      this.quiet++;
    }
    this.frames.push(pcm);
    if (this.complete && !playing) this.afterPlayback++;
    // Bound temporary storage to 60 seconds. Never send an all-silent turn.
    if (this.frames.length >= 1500) {
      if (this.canSubmit && this.voiced >= 3) return true;
      this.frames = this.frames.slice(-10);
      this.voiced = this.quiet = 0;
    }
    // Give the learner 1.2 s to catch up and allow 1 s of trailing silence.
    return this.afterPlayback >= 30 && this.voiced >= 3 && this.quiet >= 25;
  }

  take() {
    if (!this.canSubmit) return [];
    const frames = this.frames;
    this.reset();
    return frames;
  }
}
