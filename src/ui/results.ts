import type { Run } from '../shared'
import type { Score } from '../progress'
import { satisfaction } from '../progress/feedback'
import './results.css'

const put = (id:string, value:string | number) => {
  document.getElementById(id)!.textContent = String(value)
}

export function showRating(run:Run, score:Score, elapsed:string) {
  const mood = satisfaction(score)
  const honks = run.horns === 1 ? 'honk' : 'honks'
  const turns = run.wrongTurns === 1 ? 'wrong turn' : 'wrong turns'
  const stamps = score.stamps+' of 3 stamps'
  document.getElementById('results')!.classList.toggle('cold',!score.stamps)
  put('outcome',score.stamps ? 'Delivered hot!' : 'Food got cold')
  put('stars','★'.repeat(score.stamps)+'☆'.repeat(3-score.stamps))
  put('stamps',stamps)
  put('satisfaction',mood)
  put('elapsed',elapsed)
  put('resultCalls',run.calls)
  put('callLabel',run.calls===1 ? 'call' : 'calls')
  put('resultHonks',run.horns)
  put('honkLabel',honks)
  put('wrongTurns',run.wrongTurns)
  put('turnLabel',turns)
  return {stamps, feedback:`${run.horns} ${honks}, ${run.wrongTurns} ${turns}. Customer satisfaction, ${mood}.`}
}
