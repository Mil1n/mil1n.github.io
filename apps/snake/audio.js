let audioContext;
function tone(hz) {
  if (Profile.data.muted || !window.AudioContext) return;
  audioContext ??= new AudioContext();
  const osc = audioContext.createOscillator(),
    gain = audioContext.createGain();
  osc.frequency.value = hz;
  gain.gain.value = 0.07;
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioContext.currentTime + 0.18,
  );
  osc.connect(gain).connect(audioContext.destination);
  osc.start();
  osc.stop(audioContext.currentTime + 0.2);
}
