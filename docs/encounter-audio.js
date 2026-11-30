const profiles = {
  ready: { tones: [[108, 1, .82, .09], [239, .995, .58, .05], [407, .997, .38, .025]] },
  strike: { tones: [[360, .43, .16, .09]], noise: [1850, .22, .18] },
  block: { tones: [[679, .995, .31, .075], [1120, .99, .20, .03]], noise: [2800, .12, .11] },
  harm: { tones: [[106, .49, .27, .13]], noise: [280, .2, .2] },
  step: { tones: [[92, .62, .16, .048]], noise: [410, .18, .085] },
  cue: { tones: [[420, 1, .23, .10], [855, 1, .16, .025]] },
  clear: { tones: [[165, 1, .8, .055], [247, 1, .65, .046], [330, .999, .5, .036]] },
};

const AudioContextClass = window.AudioContext || window.webkitAudioContext;
let context;
let master;
let noiseBuffer;
let metalSample;
let metalLoading;
let enabled = false;

export const soundAvailable = Boolean(AudioContextClass);

export async function setSound(on) {
  enabled = on;
  if (!on) {
    if (master) master.gain.setValueAtTime(0, context.currentTime);
    return false;
  }
  if (!soundAvailable) return false;
  try {
    if (!context) {
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);
      noiseBuffer = context.createBuffer(1, context.sampleRate * .3, context.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (context.state !== "running") await context.resume();
    master.gain.setValueAtTime(enabled ? .55 : 0, context.currentTime);
    metalLoading ??= fetch("assets/encounters/metal-clink1.wav", { signal: AbortSignal.timeout(5000) })
      .then((response) => {
        if (!response.ok) throw new Error("Metal sample unavailable");
        return response.arrayBuffer();
      })
      .then((data) => context.decodeAudioData(data))
      .then((sample) => { metalSample = sample; })
      .catch(() => { metalLoading = undefined; });
    return enabled;
  } catch {
    enabled = false;
    return false;
  }
}

export function sound(effect) {
  if (!enabled || context?.state !== "running") return;
  const profile = profiles[effect];
  const time = context.currentTime;
  if (metalSample && (effect === "block" || effect === "strike")) {
    const clang = context.createBufferSource();
    clang.buffer = metalSample;
    clang.playbackRate.value = effect === "block" ? 1 : .83;
    playEnvelope(clang, clang, time, metalSample.duration / clang.playbackRate.value, .31);
  }
  for (const [frequency, bend, duration, volume] of profile.tones) {
    const oscillator = context.createOscillator();
    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * bend, time + duration);
    playEnvelope(oscillator, oscillator, time, duration, volume);
  }
  if (profile.noise) {
    const [frequency, duration, volume] = profile.noise;
    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    noise.connect(filter);
    playEnvelope(noise, filter, time, duration, volume);
  }
}

function playEnvelope(source, output, time, duration, volume) {
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(.001, time);
  envelope.gain.exponentialRampToValueAtTime(volume, time + .012);
  envelope.gain.exponentialRampToValueAtTime(.001, time + duration);
  output.connect(envelope);
  envelope.connect(master);
  source.start(time);
  source.stop(time + duration);
  source.addEventListener("ended", () => {
    source.disconnect();
    if (output !== source) output.disconnect();
    envelope.disconnect();
  }, { once: true });
}
