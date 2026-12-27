export function getNextPomodoroState(current, config) {
  if (current.phase === 'focus') {
    const nextPhase = current.session >= config.sessionsBeforeLongBreak ? 'long' : 'short';
    return {
      phase: nextPhase,
      session: current.session,
      total: nextPhase === 'long' ? config.longBreakMinutes * 60 : config.shortBreakMinutes * 60
    };
  }

  return {
    phase: 'focus',
    session: current.phase === 'long' ? 1 : current.session + 1,
    total: config.focusSeconds
  };
}

export function pomodoroPlan(config) {
  const phases = [];
  let current = { phase: 'focus', session: 1, total: config.focusSeconds };
  do {
    phases.push({ kind: current.phase, round: current.session, seconds: current.total });
    current = getNextPomodoroState(current, config);
  } while (current.session !== 1 || current.phase !== 'focus');
  return phases;
}
