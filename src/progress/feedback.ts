import type { Score } from './score'

// The customer reacts to the wait relative to this district's par. Score
// includes the two-second charge for each call. Stars keep the stamp rules.
export function satisfaction(score: Pick<Score, 'stamps' | 'par' | 'tenths' | 'parBeaten'>) {
  if (!score.stamps) return 'Disappointed'
  if (!score.parBeaten) return 'Relieved'
  return score.tenths <= score.par * 5 ? 'Delighted' : 'Happy'
}
