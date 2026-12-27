export function recordLap(timer, elapsed) {
  if (timer.mode !== 'stopwatch' || timer.status !== 'running') return;
  timer.laps.push(Math.round(elapsed * 100) / 100);
}

export function splitTime(seconds) {
  const hundredths = Math.round(seconds * 100);
  const pad = (x) => String(x).padStart(2, '0');
  const hours = Math.floor(hundredths / 360000);
  return (
    (hours ? pad(hours) + ':' : '') +
    pad(Math.floor(hundredths / 6000) % 60) +
    ':' +
    pad(Math.floor(hundredths / 100) % 60) +
    '.' +
    pad(hundredths % 100)
  );
}
