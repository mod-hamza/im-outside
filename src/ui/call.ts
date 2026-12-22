import { interpret, mock, relativeTurn } from '../radio'
import { capture } from '../voice'
import { badge } from './badge'
import { icon } from './pixels'
import { mute } from '../audio'
import type { Decision, Point, Run, Slot } from '../shared'

export const questions:Record<Slot,string> = {
  above:'What’s above you?', across:'What’s across from you?', beside:'What’s next to you?',
  sound:'What do you hear?', facing:'Which way are you facing?'
}
export const questionIcons:Record<Slot,string> = {above:'up',beside:'search',across:'map',sound:'sound',facing:'turn'}
export type Link = { draft:string, live:boolean, attempts:number }
type Action = (d:Decision, live:boolean, tap?:Point)=>void
type Focus = 'guide'|'text'|'mic'|'ask'

// The static build never asks for microphone access. A failed status check leaves
// the instant controls usable even if the browser started without a connection.
export async function connected() {
  if (location.hostname.endsWith('.github.io') || !navigator.onLine) return false
  try {
    const r = await fetch('/api/status', {signal:AbortSignal.timeout(2000), redirect:'error'})
    return r.ok && (await r.json()).radio === 'configured'
  } catch { return false }
}

// The two modes do different things. Only an explicit Guide shows road exits.
function guide(panel:HTMLElement, s:Run, choose:(d:Decision)=>void, reopen:(next:Focus)=>void) {
  const stop = s.order.map.stops.find(p=>p.id===s.stop)!
  const positions={left:0,straight:1,back:2,right:3}
  const turns = stop.edges.map((edge,i)=>({edge,i,dir:relativeTurn(edge,s.facing)}))
    .sort((a,b)=>positions[a.dir]-positions[b.dir]).map(({edge,i,dir})=>{
    const turn=dir==='straight'?'Straight ahead':dir==='back'?'Turn back':'Rider’s '+dir
    return `<button data-turn="${i}" data-dir="${dir}">
      <span>${edge.sign}</span> <strong>${turn}</strong></button>`
  })
  panel.innerHTML = `
    <small>Choose a meeting spot · −2 s</small>
    <div class="turns">${turns.join('')}</div>
    <div class="pair choices">
      <button id="stay">${icon('pause')} Wait · Free</button>
      <button id="moreCall" class="mint">${icon('call')} Ask for a clue</button>
    </div>`
  panel.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach(b=>{
    const dest=stop.edges[Number(b.dataset.turn)].to
    b.prepend(badge(s.order.map,dest))
    b.onclick=()=>choose({action:'call',to:dest})
  })
  panel.querySelector<HTMLButtonElement>('#stay')!.onclick=()=>choose({action:'hold'})
  panel.querySelector<HTMLButtonElement>('#moreCall')!.onclick=()=>reopen('ask')
  panel.querySelector<HTMLButtonElement>('[data-turn]')!.focus()
  return { close(){ /* No recording or request in Guide. */ }, toggle(){reopen('mic')} }
}

export function openRadio(panel:HTMLElement, s:Run, link:Link, sound:boolean,
  commit:Action, focus:Focus, photo:()=>void, reopen:(next:Focus)=>void) {
  if(focus==='guide')return guide(panel,s,decision=>{
    link.draft=''
    commit(decision,false)
  },reopen)
  const stop = s.order.map.stops.find(p=>p.id===s.stop)!
  const cap = s.mode==='daily' ? 1 : 2
  panel.innerHTML = `
    <small>Paused · ${s.mode==='daily'?'1 call only · ':''}−2 s per call</small>
    <div class="quick">
      <button id="photo" class="mint">${icon('camera')} Get a photo</button>
      ${Object.entries(questions).map(([key,label])=>`<button data-ask="${key}">${icon(questionIcons[key as Slot])}${label}</button>`).join('')}
    </div>
    <form><input type="text" autocomplete="off" maxlength="140" aria-label="Message to rider" placeholder="Message your rider"><button class="gold">Send</button></form>
    <div class="line"><button id="mic">Voice</button><span id="notice" role="status"></span></div>
    <div class="disclosure"></div>
    <div class="pair choices">
      <button id="beep">${icon('horn')} Honk · Free</button>
      <button id="sendRider">${icon('scooter')} Guide rider</button>
    </div>`
  panel.querySelector<HTMLButtonElement>('#sendRider')!.onclick=()=>reopen('guide')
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
  function choose(decision:Decision, live=false, tap?:Point) {
    if(closed) return
    cancel()
    if (live) link.live=true
    link.draft=''
    commit(decision,live,tap)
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
    } else notice.textContent='No recording received. Type instead or tap a question.'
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
    b.onclick=e=>choose({action:'call',ask:b.dataset.ask as Slot},false,
      e.isTrusted && e.detail ? {x:e.clientX,y:e.clientY} : undefined)
  })
  panel.querySelector<HTMLButtonElement>('#photo')!.onclick=photo
  panel.querySelector<HTMLButtonElement>('#beep')!.onclick=()=>choose({action:'honk'})
  if (focus==='text') input.focus()
  else panel.querySelector<HTMLButtonElement>('#photo')!.focus()
  return {
    close(){closed=true;cancel()},
    toggle(){if(!mic.disabled)mic.click();else problem()}
  }
}
