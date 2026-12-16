/* global AudioWorkletProcessor, sampleRate, registerProcessor */
// Batch mono samples into 40 ms frames, retaining fractional phase across blocks.
class LiveMic extends AudioWorkletProcessor {
  phase = 0;
  sum = 0;
  count = 0;
  frame = new Int16Array(640);
  offset = 0;
  peak = 0;
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.sum += sample;
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = this.count = 0;
      this.peak = Math.max(this.peak, Math.abs(value));
      this.frame[this.offset++] = Math.round(value * 32767);
      if (this.offset === this.frame.length) {
        this.port.postMessage({ pcm: this.frame.buffer, peak: this.peak }, [this.frame.buffer]);
        this.frame = new Int16Array(640);
        this.peak = this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor("live-mic", LiveMic);
