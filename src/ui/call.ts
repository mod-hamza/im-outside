import { interpret, mock, relativeTurn } from '../radio'
import { capture } from '../voice'
import { badge } from './badge'
import { icon } from './pixels'
import { mute } from '../audio'
import type { Decision, Run, Slot } from '../shared'

export const questions:Record<Slot,string> = {
  above:'Above?', across:'Across?', beside:'Beside?', sound:'Sounds?', facing:'Facing?'
}
export type Link = { draft:string, live:boolean, attempts:number }
type Action = (d:Decision, live:boolean)=>void

// The static build never asks for microphone access. A failed status check leaves
// the instant controls usable even if the browser started without a connection.
export async function connected() {
  if (location.hostname.endsWith('.github.io') || !navigator.onLine) return false
  try {
    const r = await fetch('/api/status', {signal:AbortSignal.timeout(2000), redirect:'error'})
    return r.ok && (await r.json()).radio === 'configured'
  } catch { return false }
}

export function openRadio(panel:HTMLElement, s:Run, link:Link, sound:boolean,
  commit:Action, focus:'guide'|'text'|'mic'|'ask', photo:()=>void) {
  const stop = s.order.map.stops.find(p=>p.id===s.stop)!
  const cap = s.mode==='daily' ? 1 : 2
  const positions={left:0,straight:1,back:2,right:3}
  const turns = stop.edges.map((edge,i)=>({edge,i,dir:relativeTurn(edge,s.facing)}))
    .sort((a,b)=>positions[a.dir]-positions[b.dir]).map(({edge,i,dir})=>{
    const arrow=icon(dir==='left'||dir==='right'?'turn':'up')
    return `<button data-turn="${i}" data-dir="${dir}" aria-label="Rider’s ${dir} toward ${edge.sign}">
      <strong><b aria-hidden="true">${arrow}</b> ${dir}</strong><span>${edge.sign}</span></button>`
  })
  const tools={above:'up',beside:'search',across:'map',sound:'sound',facing:'turn'}
  panel.innerHTML = `
    <small>Paused · −2 s per call</small>
    <div class="turns">${turns.join('')}</div>
    <div class="pair"><button id="photo" class="mint">${icon('camera')} Photo</button><button id="stay">${icon('pause')} Stay</button></div>
    <button id="moreCall" hidden>${icon('call')} Call instead</button>
    <div class="quick">${Object.entries(questions).map(([key,label])=>`<button data-ask="${key}">${icon(tools[key as Slot])}${label}</button>`).join('')}<button id="beep">${icon('horn')}Honk</button></div>
    <form><input type="text" autocomplete="off" maxlength="140" aria-label="Message to rider" placeholder="Try “turn right”"><button class="gold">Send</button></form>
    <div class="line"><button id="mic">Voice</button><span id="notice" role="status"></span></div>
    <div class="disclosure"></div>`
  panel.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach(b=>{
    const dest=stop.edges[Number(b.dataset.turn)].to
    b.prepend(badge(s.order.map,dest))
  })
  const more=panel.querySelector<HTMLButtonElement>('#moreCall')!
  const reveal=(expanded:boolean)=>{
    more.hidden=expanded
    panel.querySelectorAll<HTMLElement>('.quick,form,.line,.disclosure').forEach(el=>el.hidden=!expanded)
  }
  reveal(focus!=='guide')
  more.onclick=()=>{reveal(true);panel.querySelector<HTMLButtonElement>('[data-ask]')!.focus()}
  const form=panel.querySelector('form')!
  const input=form.querySelector('input')!
  const mic=panel.querySelector<HTMLButtonElement>('#mic')!
  const notice=panel.querySelector<HTMLElement>('#notice')!
  const disclosure=panel.querySelector<HTMLElement>('.disclosure')!
  const send=form.querySelector('button')!
  let task:AbortController|undefined, clip:ReturnType<typeof capture>|undefined
  let stageName=''
  let available=false, closed=false, audioMs=0
  function cancel() {
    task?.abort()
    task=undefined
    clip=undefined
    mute(!sound)
    mic.textContent='Voice'
    send.disabled=false
  }
  function choose(decision:Decision, live=false) {
    if(closed) return
    cancel()
    if (live) link.live=true
    link.draft=''
    commit(decision,live)
  }
  function problem() {
    notice.textContent='Local radio · Try “above you” or use the buttons.'
  }
  function enable() {
    if(available && link.attempts < cap) {
      mic.disabled=false
      disclosure.textContent='Groq interprets typed messages and transcribes up to 5 seconds of audio. Use fictional landmarks only.'
      notice.textContent='Tap Voice to record. Review before sending.'
    } else {
      mic.disabled=true
      notice.textContent=link.attempts>=cap?'Online limit reached. Use quick calls.':'Local radio · Text & taps'
    }
  }
  enable()
  void connected().then(ok=>{
    if(closed || !ok) return
    available=true
    enable()
    if(focus==='mic' && !mic.disabled) mic.focus()
  })
  input.value=link.draft
  input.oninput=()=>{link.draft=input.value}
  input.onfocus=()=>{if(clip){cancel();enable()}}
  mic.onclick=async()=>{
    if(clip){
      if(stageName==='recording') clip.stop()
      else {cancel();enable();input.focus()}
      return
    }
    if(task || !available || link.attempts>=cap) return
    const controller=task=new AbortController()
    mute(true)
    clip=capture(controller.signal,stage=>{
      stageName=stage
      mic.textContent=stage==='recording'?'Stop':'Cancel'
      notice.textContent={permission:'Allow the microphone, or type instead.',recording:'Listening… Tap Stop to finish.',sending:'Transcribing…'}[stage]
    })
    const {text,networkMs}=await clip.result
    if(controller.signal.aborted) return
    cancel()
    audioMs=networkMs
    if(text){
      input.value=link.draft=text
      notice.textContent='Check the transcript, then press Send.'
    } else notice.textContent='No recording received. Type instead or tap below.'
    input.focus()
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const message=input.value.trim()
    if(!message || task || closed) return
    const local=mock(message,stop,s.facing)
    if(local.action!=='clarify') return choose(local)
    if(link.attempts>=cap || location.hostname.endsWith('.github.io') || !navigator.onLine) return problem()
    if(!available) {
      notice.textContent='Checking the radio…'
      const check=task=new AbortController()
      const ok=await connected()
      if(check.signal.aborted) return
      cancel()
      if(!ok) return problem()
      available=true
      enable()
      notice.textContent='Online radio ready. Press Send to use Groq.'
      return
    }
    const controller=task=new AbortController()
    const {revision, facing, order}=s
    send.disabled=true
    notice.textContent='Calling… You can use the buttons instead.'
    link.attempts++
    const reply=await interpret({orderId:order.id,version:order.map.version,stop:stop.id,
      facing, revision, message, turnId:crypto.randomUUID()},controller.signal,5000-audioMs)
    if(controller.signal.aborted || s.revision!==revision || closed) return
    cancel()
    enable()
    if(!reply) { notice.textContent='Radio busy. Quick calls still work.'; return }
    if(reply.decision.action==='clarify'){
      notice.textContent='Which one do you mean? Choose a single question or turn.'
      return
    }
    choose(reply.decision,true)
  }
  panel.querySelectorAll<HTMLButtonElement>('[data-ask]').forEach(b=>{
    b.onclick=()=>choose({action:'call',ask:b.dataset.ask as Slot})
  })
  panel.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach(b=>{
    b.onclick=()=>choose({action:'call',to:stop.edges[Number(b.dataset.turn)].to})
  })
  panel.querySelector<HTMLButtonElement>('#photo')!.onclick=photo
  panel.querySelector<HTMLButtonElement>('#stay')!.onclick=()=>choose({action:'hold'})
  panel.querySelector<HTMLButtonElement>('#beep')!.onclick=()=>choose({action:'honk'})
  if (focus==='text') input.focus()
  else panel.querySelector<HTMLButtonElement>(focus==='guide'?'[data-turn]':'#photo')!.focus()
  return {
    close(){closed=true;cancel()},
    toggle(){reveal(true);if(!mic.disabled)mic.click();else problem()}
  }
}
