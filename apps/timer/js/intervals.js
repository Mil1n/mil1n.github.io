export function intervalPlan({ warmup, work, rest, cooldown, rounds }) {
  const phases = [];
  if (warmup) phases.push({ kind: 'warmup', seconds: warmup });
  for (let round = 1; round <= rounds; round++) {
    phases.push({ kind: 'work', seconds: work, round });
    if (rest) phases.push({ kind: 'rest', seconds: rest, round });
  }
  if (cooldown) phases.push({ kind: 'cooldown', seconds: cooldown });
  return phases;
}
