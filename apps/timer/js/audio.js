let context, background, gain, source, melody;
export const hasMelody = () => !!melody;

export function unlock() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  context ||= new Audio();
  if (context.state === 'suspended') context.resume().catch(() => {});
  return context;
}

function audioFile(value) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('ultimate-timer-audio', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('files', value === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('files');
      const op =
        value === undefined
          ? store.get('melody')
          : value
            ? store.put(value, 'melody')
            : store.delete('melody');
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export async function setMelody(file) {
  if (file === null) {
    await audioFile(null);
    melody = null;
    return;
  }
  file ??= await audioFile();
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) throw new Error('File too large');
  const buffer = await unlock().decodeAudioData(await file.arrayBuffer());
  if (arguments.length) await audioFile(file);
  melody = buffer;
}

export function beep(settings, type = settings.soundType, repeats = 2) {
  if (!settings.sound || type === 'silent') return;
  const ctx = unlock();
  if (!ctx) return;
  source?.stop();
  if (type === 'custom' && melody) {
    source = ctx.createBufferSource();
    source.buffer = melody;
    const level = ctx.createGain();
    level.gain.value = settings.volume;
    source.connect(level).connect(ctx.destination);
    source.start(0, 0, Math.min(15, melody.duration));
    return;
  }
  const tones = { classic: [880, 660], soft: [523, 659], alert: [988, 784, 988] }[type] || [880, 660];
  for (let i = 0; i < repeats; i++) {
    const osc = ctx.createOscillator(),
      level = ctx.createGain();
    const at = ctx.currentTime + i * 0.27;
    osc.frequency.value = tones[i % tones.length];
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(settings.volume * 0.65, at + 0.013);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.23);
    osc.connect(level).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.24);
  }
}

// Synthesize loopable stereo textures locally. Ocean uses slowly modulated brown
// noise, rain adds short impacts, fire combines a low rumble and crackle.
function texture(ctx, kind) {
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 12, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let brown = 0,
      impact = 0;
    for (let i = 0; i < data.length; i++) {
      const noise = Math.random() * 2 - 1;
      const time = i / ctx.sampleRate;
      brown = brown * 0.985 + 0.09 * noise;
      if (kind === 'rain') {
        impact = Math.random() < 0.003 ? Math.random() * 0.55 : impact * 0.992;
        data[i] = 0.25 * brown + (0.23 + impact) * noise;
      } else if (kind === 'fire') {
        impact = Math.random() < 0.00033 ? 0.4 + Math.random() * 0.55 : impact * 0.994;
        data[i] = 0.17 * brown + noise * impact;
      } else if (kind === 'ocean') {
        data[i] =
          brown * (0.34 + 0.23 * Math.sin((time * Math.PI) / 3) + 0.06 * Math.sin((time * Math.PI) / 2));
      } else data[i] = noise * 0.35;
      data[i] *= Math.min(1, i / 500, (data.length - i) / 500);
    }
  }
  return buffer;
}

export function ambient({ ambient, ambientVolume }) {
  if (ambient !== background?.kind) {
    background?.stop();
    background = null;
    if (ambient === 'off' || !unlock()) return;
    background = context.createBufferSource();
    background.kind = ambient;
    background.buffer = texture(context, ambient);
    background.loop = true;
    gain = context.createGain();
    gain.gain.value = 0;
    background.connect(gain).connect(context.destination);
    background.start();
  }
  gain?.gain.setTargetAtTime(ambientVolume, context.currentTime, 0.08);
}
