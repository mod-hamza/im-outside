import './style.css'
import { createTitle } from './title'
import { createEngine } from './engine'
import { createView } from './art'
import { play, mute } from './audio'
import { orders } from './world/orders'
import { createProgress, dailyOrder, quickOrder } from './progress'
import { openRadio, questions, type Link } from './ui/call'
import { icon, logo } from './ui/pixels'
import type { Decision, Mode, Order, Point } from './shared'

const el = <T extends HTMLElement = HTMLElement>(id:string) => document.getElementById(id) as T
const button = (id:string) => el<HTMLButtonElement>(id)
const text = (id:string, value:string) => {
  const node = el(id)
  if(node.textContent!==value) node.textContent=value
}
document.querySelectorAll<HTMLElement>('[data-icon]').forEach(node=>node.insertAdjacentHTML('afterbegin',icon(node.dataset.icon!)))
document.querySelector('h1')!.append(logo())
const home=el('home'), game=el('game'), sheet=el<HTMLDialogElement>('sheet'), panel=el('panel')
const canvas=el<HTMLCanvasElement>('street'), view=createView(canvas)
const progress=createProgress()
const drawTitle=createTitle(el<HTMLCanvasElement>('night'))
const system=matchMedia('(prefers-reduced-motion: reduce)')
const keys=new Set<string>()
const intro=orders[0]
let engine=createEngine(intro,'quick')
let day='', link:Link={draft:'',live:false,attempts:0}
let clues:{revision:number, label:string, fact:string}[]=[]
let radio:ReturnType<typeof openRadio>|undefined
let previous=0, stepAt=0, nearest=Infinity, tipUntil=0
let phase:'home'|'street'|'result'='home'
let held: { id:number, x:number, y:number, since:number }|undefined
let shareText=''

function preferences(){
  const {sound,reducedMotion}=progress.preferences
  mute(!sound)
  document.documentElement.dataset.motion=reducedMotion?'reduce':'normal'
  const control=document.querySelector<HTMLButtonElement>('.sound')!
  control.innerHTML=icon(sound?'sound':'muted')
  control.setAttribute('aria-pressed',String(sound))
  control.title=sound?'Mute sound':'Enable sound'
}
function sound(){
  progress.setPreferences({sound:!progress.preferences.sound})
  preferences()
  play('ring')
}
preferences()
document.querySelector<HTMLButtonElement>('.sound')!.onclick=sound

function release(){
  keys.clear()
  held=undefined
}
function close(){
  radio?.close()
  radio=undefined
  release()
  if(sheet.open) sheet.close()
  panel.replaceChildren()
  previous=performance.now()
  if(phase==='street') canvas.focus({preventScroll:true})
}
function modal(title:string, html=''){
  close()
  text('title',title)
  panel.innerHTML=html
  sheet.showModal()
  sheet.scrollTop=0
}
button('close').onclick=close
sheet.oncancel=e=>{e.preventDefault();close()}
function option(label:string, fn:()=>void, style=''){
  const item=document.createElement('button')
  item.className=style
  item.textContent=label
  item.onclick=fn
  panel.append(item)
  return item
}
function showMenu(){
  close()
  phase='home'
  home.hidden=false
  game.hidden=true
  button('start').focus({preventScroll:true})
}
function abandon(fn:()=>void){
  if(engine.state.mode!=='daily'||engine.state.phase!=='playing') return fn()
  modal('Leave this delivery?','<p>Your current run will end. You can try today’s order again.</p>')
  option('Keep playing',close,'mint')
  option('Leave delivery',fn)
}
function pause(){
  if(phase!=='street') return
  modal('Paused')
  option('Continue',close,'mint')
  option('Restart order',()=>abandon(retry))
  option('Districts',()=>abandon(districts))
  const volume=()=>progress.preferences.sound?'Sound on':'Sound off'
  const toggle=option(volume(),()=>{sound();toggle.textContent=volume()})
  const motion=()=>progress.preferences.reducedMotion?'Motion reduced':'Motion follows device'
  const change=option(motion(),()=>{
    progress.setPreferences({reducedMotion:!progress.preferences.reducedMotion})
    preferences()
    change.textContent=motion()
  })
  option('Main menu',()=>abandon(showMenu))
}
button('pause').onclick=pause
button('back').onclick=showMenu
button('help').onclick=()=>{
  modal('Find your rider',`<p>You’re wearing mint. The orange pin marks the wall, not the rider. Walk with WASD, arrows or a tap. Hold near an edge to keep moving.</p>
  <p>Honk (H) through walls. Ask about a sign (Q) or guide the scooter (G) one turn at a time. Enter opens typing. Use V for voice when connected.</p>
  <p>Each successful call costs 2 seconds. Meet the stopped scooter on the same curb. Inspect (E) reads nearby signs. Escape pauses.</p>
  <p>Earn stamps for delivery, beating par and using at most one call without inspecting an empty curb.</p>`)
  option('Find my food',()=>begin(intro),'gold')
}
function districts(){
  modal('Districts')
  const descriptions=['Two tea stalls. One long wall.','Cut through the market aisle.','Find the footbridge over the tracks.']
  const maps=[...new Map(orders.map(o=>[o.map.id,o.map])).values()]
  maps.forEach((map,i)=>{
    const best=progress.best(map.id)
    const card=option('',()=>begin(quickOrder(orders,map.id,engine.state.order.id)),'postcard')
    const picture=document.createElement('canvas')
    picture.width=120
    picture.height=90
    const scene=document.createElement('canvas')
    const preview=createView(scene)
    preview.draw(createEngine(orders.find(o=>o.map===map)!,'quick').state,100)
    const ctx=picture.getContext('2d')!
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(scene,80,68,160,120,0,0,120,90)
    const lines=document.createElement('span')
    lines.innerHTML=`<strong>${map.name}</strong>${descriptions[i]}<small>${best?best.stamps+' ★ · '+(best.tenths/10).toFixed(1)+' s':'Par '+map.par+' s'}</small>`
    card.append(picture,lines)
  })
  option('Shuffle all',()=>begin(quickOrder(orders,undefined,engine.state.order.id)),'gold')
}
button('districts').onclick=districts
button('start').onclick=()=>begin(intro)
button('daily').onclick=()=>{
  const daily=dailyOrder(orders)
  const record=progress.daily(daily.day)
  modal('Daily Delivery',`<small>${daily.day} UTC · ${daily.order.map.name}</small>
  <p>One call. One horn. 40 seconds. Everyone gets the same order until midnight UTC.</p>
  <p>${record.first?'First clear '+(record.first.tenths/10).toFixed(1)+' s · Best '+(record.best!.tenths/10).toFixed(1)+' s':'No clear today'} · Streak ${progress.streak()}</p>`)
  option('Start daily',()=>begin(daily.order,'daily',daily.day),'gold')
}
function begin(order:Order, mode:Mode='quick', date=''){
  close()
  engine=createEngine(order,mode)
  day=date
  link={draft:'',live:false,attempts:0}
  clues=[]
  stepAt=0
  nearest=Infinity
  phase='street'
  home.hidden=el('results').hidden=el('legend').hidden=el('tap').hidden=true
  game.hidden=el('radio').hidden=el('pause').hidden=el('hint').hidden=false
  text('mode',mode==='daily'?'Daily · '+day:'Quick search')
  text('district',order.map.name)
  text('hint',matchMedia('(pointer: coarse)').matches?'Tap a street or hold an edge':'Walk with arrows or click the street')
  button('receipt').textContent='Clues'
  button('receipt').insertAdjacentHTML('afterbegin',icon('receipt'))
  text('share','Copy result')
  say(order.opening)
  play('ring')
  previous=performance.now()
  update()
  view.draw(engine.state,previous)
  canvas.focus({preventScroll:true})
}
function retry(){begin(engine.state.order,engine.state.mode,day)}
button('retry').onclick=retry
button('next').onclick=()=>begin(quickOrder(orders,engine.state.order.map.id,engine.state.order.id))
button('share').onclick=async()=>{
  try{ await navigator.clipboard.writeText(shareText);text('share','Copied!') }
  catch{modal('Your result');const line=document.createElement('p');line.textContent=shareText;panel.append(line)}
}
const callCount = (n:number)=>n+(n===1?' call':' calls')
function finish(){
  phase='result'
  release()
  const s=engine.state
  const won=s.phase==='won'
  const {score,improved,best}=progress.record(s,link.live,day)
  const first=s.order.map.stops.find(p=>p.id===s.order.start)!
  const apart=Math.hypot(s.order.spawn.x-first.at.x,s.order.spawn.y-first.at.y)
  const elapsed=(score.tenths/10).toFixed(1)+' s'
  const walk=s.shortest.length-1
  play(won?'win':'cold')
  el('pause').hidden=el('radio').hidden=el('tap').hidden=el('hint').hidden=true
  el('results').hidden=el('legend').hidden=false
  el('next').hidden=s.mode==='daily'
  text('outcome',won?'Delivered hot!':'Food got cold')
  text('medal','★'.repeat(score.stamps)+'☆'.repeat(3-score.stamps)+' · '+elapsed+' · '+callCount(s.calls))
  text('stats',Number(apart.toFixed(1))+' tiles apart. '+walk+' to walk to the original curb. You walked '+s.walked.toFixed(1)+'.')
  text('best',best?(improved?'New best':'Best')+' · '+(best.tenths/10).toFixed(1)+' s · '+(best.live?'Live':'Local'):'Closest gap · '+nearest.toFixed(1)+' tiles')
  text('advice',score.missing.join(' ') || 'All three stamps! Can you beat your time?')
  shareText=`I'm Outside · ${day || s.order.map.name} · ${won?'Delivered':'Cold'} · ${elapsed} · ${score.stamps}/3 stamps`
  button('retry').focus({preventScroll:true})
}
function say(message:string, source='Rider'){
  text('channel',source)
  text('message',message)
}
function horn(){
  const before=engine.state.horns
  say(engine.honk(),'Horn')
  if(engine.state.horns!==before)play('horn')
  update()
}
button('horn').onclick=horn
button('inspect').onclick=()=>say(engine.inspect(),'Street')
button('receipt').onclick=()=>{
  modal('Clue receipt',`<small>${engine.state.order.map.name} · ${callCount(engine.state.calls)}</small><p>${engine.state.order.opening}</p>`)
  for(const clue of clues){
    const previous=clue.revision!==engine.state.revision
    const line=document.createElement('p')
    line.innerHTML=`<small>${previous?'Previous stop · ':''}${clue.label}</small>`
    const value=document.createElement(previous?'s':'span')
    value.textContent=clue.fact
    line.append(value)
    panel.append(line)
  }
  if(!clues.length)panel.insertAdjacentHTML('beforeend','<p>Ask about a landmark to save a clue here.</p>')
  option('Back to the street',close,'gold')
}
function commit(decision:Decision, live:boolean){
  const s=engine.state
  close()
  if(phase!=='street'||s.target) return
  if(decision.action==='honk')return horn()
  if(decision.action==='hold')return say('I’ll wait here.')
  const stop=s.order.map.stops.find(p=>p.id===s.stop)!
  const edge=stop.edges.find(e=>e.to===decision.to)
  const {ask}=decision
  const before=s.remaining
  if(!ask&&!edge || decision.to&&!edge || !engine.charge())return
  if([10,5].some(t=>before>t&&s.remaining<=t))play('warn')
  const lines:string[]=[]
  if(ask){
    const fact=ask==='facing'?'Facing '+({N:'north',E:'east',S:'south',W:'west'}[s.facing]):stop.facts[ask]
    lines.push(fact+'.')
    clues=[...clues.filter(c=>c.fact!==fact || c.revision!==s.revision),{revision:s.revision,label:questions[ask],fact}].slice(-3)
    button('receipt').innerHTML=icon('receipt')+'Clues '+clues.length
  }
  if(edge && engine.turn(edge.to))lines.push('On my way to '+edge.sign+'.')
  say(lines.join(' '),live?'Rider · Live':'Rider · −2 s')
  update()
  if(s.phase==='lost')finish()
}
function call(focus:Parameters<typeof openRadio>[5]){
  const s=engine.state
  if(s.target)return say('On my way. Call again when I stop.')
  if(s.mode==='daily'&&s.calls)return say('Daily call used. Follow your clue or listen for the horn.')
  modal(focus==='guide'?'Guide your rider':'Call your rider')
  radio=openRadio(panel,s,link,progress.preferences.sound,commit,focus)
}
button('call').onclick=()=>call('ask')
button('guide').onclick=()=>call('guide')
function update(){
  const s=engine.state, daily=s.mode==='daily'
  const time=Math.ceil(s.remaining)
  text('heat',time+' s')
  el('timer').classList.toggle('cold',time<=10)
  el('bar').firstElementChild!.setAttribute('style','width:'+Math.round(time*100/(daily?40:45))+'%')
  text('limits',daily?`Calls ${1-s.calls}/1 · Horns ${1-s.horns}/1`:`${callCount(s.calls)} · ${s.cooldown?'Horn in '+Math.ceil(s.cooldown)+' s':'Horn ready'}`)
  text('status',link.live?'Live radio':'Local radio')
  el('hint').hidden=s.phase!=='ready'||!!s.horns
}

const movement=['a','d','w','s','arrowup','arrowdown','arrowright','arrowleft']
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  const key=e.key.toLowerCase()
  if(sheet.open){
    if(key==='v'&&radio&&!(e.target instanceof HTMLInputElement)&&!e.repeat)radio.toggle()
    return
  }
  if(e.repeat){if(movement.includes(key))e.preventDefault();return}
  if(phase==='result'&&key==='r')return retry()
  if(phase!=='street')return
  if(movement.includes(key)){
    e.preventDefault()
    keys.add(key)
    return
  }
  if(key==='enter'&&e.target instanceof HTMLButtonElement)return
  const action:Record<string,()=>void>={
    h:horn,e:()=>button('inspect').click(),q:()=>call('ask'),g:()=>call('guide'),
    v:()=>call('mic'),enter:()=>call('text'),escape:pause
  }
  if(Object.hasOwn(action,key)){e.preventDefault();action[key]()}
})
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
window.addEventListener('blur',release)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&phase==='street')pause()
})
function edge({x,y}:Point){
  return {x:x<.12?-1:x>.88?1:0,y:y<.12?-1:y>.88?1:0}
}
canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||phase!=='street'||sheet.open)return
  canvas.focus({preventScroll:true})
  canvas.setPointerCapture(e.pointerId)
  const r=canvas.getBoundingClientRect()
  const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height
  held={id:e.pointerId,x,y,since:performance.now()}
  const tile=view.tile(e.clientX,e.clientY)
  const {player,order}=engine.state
  const near=Math.hypot(tile.x-player.x,tile.y-player.y)<=2
  const inspect=near&&order.map.signs.some(s=>tile.x===s.x&&tile.y===s.y)
  const ok=inspect||engine.walkTo(tile)
  if(inspect)button('inspect').click()
  if(!ok)play('bump')
  const tap=el('tap')
  tap.style.left=x*100+'%'
  tap.style.top=y*100+'%'
  tap.textContent=ok?'◇':'×'
  tap.hidden=false
  tipUntil=performance.now()+380
}
canvas.onlostpointercapture=e=>{if(held?.id===e.pointerId)held=undefined}
const down=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
function frame(ms:number){
  const dt=Math.max(0,Math.min(46,(ms-previous)/1000))
  previous=ms
  if(phase==='home'){
    if(!sheet.open) drawTitle(ms,system.matches||progress.preferences.reducedMotion)
  }else if(!sheet.open&&!document.hidden){
    const s=engine.state
    if(phase==='street'){
      let input={x:down('d','arrowright')-down('a','arrowleft'),y:down('s','arrowdown')-down('w','arrowup')}
      if(held && ms-held.since>260 && !keys.size)input=edge(held)
      const before=s.remaining, target=s.target, horns=s.cooldown
      engine.tick(dt,input)
      nearest=Math.min(nearest,Math.hypot(s.player.x-s.rider.x,s.player.y-s.rider.y))
      if(s.walked-stepAt>=1.35){play('step');stepAt=s.walked}
      if(target && !s.target){
        const curb=s.order.map.stops.find(stop=>stop.id===s.stop)!
        say('I’ve stopped by '+curb.facts.beside+'.')
      }
      if([10,5].some(t=>before>t&&s.remaining<=t))play('warn')
      if(Math.ceil(s.remaining)!==Math.ceil(before)||Math.ceil(horns)!==Math.ceil(s.cooldown)||target!==s.target)update()
      if(s.phase!=='ready'&&!el('hint').hidden)el('hint').hidden=true
      if(ms>tipUntil&&!el('tap').hidden)el('tap').hidden=true
      if(s.phase==='won'||s.phase==='lost')finish()
    }
    view.draw(s,ms)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
