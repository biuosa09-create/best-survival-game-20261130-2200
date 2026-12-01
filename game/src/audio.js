// audio.js — synthesized sound effects for Ashen Vale.
// One job: every sound is made with the Web Audio API at run time; no audio
// files are loaded, so the game stays fully offline.

export function createAudio() {
  const audio = {
    context: null,
    master: null,
    muted: false,
    crackleTimer: 0,
  };

  function ensureContext() {
    if (audio.context) return audio.context;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.context = new Ctor();
    audio.master = audio.context.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.context.destination);
    return audio.context;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const ctx = ensureContext();
    if (!ctx || audio.muted) return;
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function noiseBurst(dur, vol, filterFreq) {
    const ctx = ensureContext();
    if (!ctx || audio.muted) return;
    if (ctx.state === 'suspended') ctx.resume();
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = ctx.createGain();
    gain.gain.value = vol || 0.25;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    source.start();
  }

  audio.unlock = function unlock() {
    ensureContext();
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    return audio.muted;
  };

  audio.chop = function chop() {
    noiseBurst(0.09, 0.3, 900);
    tone(140, 0.08, 'triangle', 0.22, 70);
  };

  audio.pickup = function pickup() {
    tone(660, 0.09, 'sine', 0.18, 990);
  };

  audio.eat = function eat() {
    tone(320, 0.1, 'sine', 0.2, 520);
    setTimeout(() => tone(420, 0.1, 'sine', 0.15, 640), 90);
  };

  audio.craft = function craft() {
    tone(440, 0.12, 'triangle', 0.2, 660);
    setTimeout(() => tone(660, 0.14, 'triangle', 0.18, 880), 110);
  };

  audio.hurt = function hurt() {
    tone(180, 0.22, 'sawtooth', 0.25, 60);
    noiseBurst(0.12, 0.2, 500);
  };

  audio.growl = function growl() {
    tone(90, 0.5, 'sawtooth', 0.16, 55);
    tone(65, 0.55, 'square', 0.08, 45);
  };

  audio.wolfDie = function wolfDie() {
    tone(300, 0.25, 'sawtooth', 0.18, 90);
  };

  audio.chime = function chime() {
    tone(523, 0.4, 'sine', 0.16);
    setTimeout(() => tone(784, 0.5, 'sine', 0.14), 160);
  };

  audio.dawn = function dawn() {
    tone(392, 0.35, 'sine', 0.15, 523);
    setTimeout(() => tone(523, 0.4, 'sine', 0.15, 659), 200);
    setTimeout(() => tone(659, 0.6, 'sine', 0.14, 784), 420);
  };

  audio.gameOver = function gameOver() {
    tone(220, 0.5, 'triangle', 0.2, 110);
    setTimeout(() => tone(165, 0.7, 'triangle', 0.18, 82), 300);
  };

  audio.crackle = function crackle() {
    noiseBurst(0.05, 0.1, 2400);
  };

  return audio;
}
