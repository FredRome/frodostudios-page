let context: AudioContext | undefined;
let output: GainNode | undefined;
let muted = false;

export function setMuted(value: boolean) {
  muted = value;
  if (output && context) output.gain.setTargetAtTime(value ? 0 : 0.6, context.currentTime, 0.015);
}

export function prepareAudio() {
  if (muted || !window.AudioContext) return;

  if (!context) {
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = 0.6;
    output.connect(context.destination);
  }

  if (context.state !== 'running') return context.resume().catch(() => undefined);
}

export async function playNote(midi: number) {
  const ready = prepareAudio();
  if (ready) await ready;
  if (muted || context?.state !== 'running' || !output) return;

  const start = context.currentTime;
  const frequency = 440 * 2 ** ((midi - 69) / 12);
  for (const [ratio, volume, decay] of [
    [1, 0.27, 0.86],
    [2, 0.08, 0.52],
    [3, 0.032, 0.27],
    [4.01, 0.016, 0.16],
  ]) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.frequency.value = frequency * ratio;
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    oscillator.connect(envelope).connect(output);
    oscillator.start(start);
    oscillator.stop(start + decay + 0.01);
  }
}
