import './style.css'
import './ui/street.css'
import './ui/visual.css'
import './ui/a11y.css'
import { firstWalk } from './ui/onboarding'
import { portrait } from './art/selfie'
import type { DepthView } from './depth'
import { createTitle } from './title'
import { createEngine } from './engine'
import { journey, themes } from './progress/levels'
import { createView, selfie } from './art'
import { play, mute, hornFrom, scooter, audioMode } from './audio'
import { clear } from './engine/grid'
import { streets } from './progress/streets'
import { generatedOrders } from './world/generated'
import { orders } from './world/orders'
import { createProgress, dailyOrder, quickOrder } from './progress'
import { showRating } from './ui/results'
import { openRadio, questionIcons, questions, type Link } from './ui/call'
import { badge } from './ui/badge'
import { icon, logo } from './ui/pixels'
import type { Decision, Mode, Order, Point, Slot } from './shared'

const el = <T extends HTMLElement = HTMLElement>(id:string) => document.getElementById(id) as T
const button = (id:string) => el<HTMLButtonElement>(id)
const text = (id:string, value:string) => {
  const node = el(id)
  if(node.textContent!==value) node.textContent=value
}
document.querySelectorAll<HTMLElement>('[data-icon]').forEach(node=>node.insertAdjacentHTML('afterbegin',icon(node.dataset.icon!)))
document.querySelector('h1')!.append(logo())
const home=el('home'), game=el('game'), sheet=el<HTMLDialogElement>('sheet'), panel=el('panel')
const flat=el<HTMLCanvasElement>('street'), spatial=el<HTMLCanvasElement>('depth')
const pixelView=createView(flat)
let canvas=flat, view=pixelView
let depth:DepthView|undefined, preparing=false
let prefer3D=new URLSearchParams(location.search).get('view')!=='2d'
let ticket=0
function switchView(useDepth:boolean){
  const active=useDepth && !!depth
  canvas=active?spatial:flat
  view=active?depth!:pixelView
  spatial.hidden=!active
  flat.hidden=active
  game.classList.toggle('spatial',active)
  el('orbit').hidden=!active || phase==='result'
  if(active)depth!.orbit(0)
  held=undefined
}
function rotate(step:number){
  if(canvas!==spatial||sheet.open||phase!=='street')return
  depth?.orbit(step)
  release()
  canvas.focus({preventScroll:true})
  if(el('channel').textContent==='Horn')say('View rotated.','Street')
}
button('ccw').onclick=()=>rotate(-1)
button('cw').onclick=()=>rotate(1)
function fallback(){
  prefer3D=false
  switchView(false)
  say('3D unavailable. Keep playing in pixel view.','Street')
}
spatial.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  depth=undefined
  fallback()
  if(phase==='street')pause()
})
function draw(ms:number){
  if(canvas===flat)return pixelView.draw(engine.state,ms)
  try{view.draw(engine.state,ms)}
  catch{fallback();pixelView.draw(engine.state,ms)}
}
function ready(){
  preparing=false
  game.inert=false
  el('loading').hidden=true
  switchView(prefer3D)
  update()
  draw(performance.now())
  previous=performance.now()
  if(!sheet.open && !document.hidden && engine.state.phase==='ready')firstDelivery ||= firstWalk(el('hint'),canvas)
  if(!sheet.open) canvas.focus({preventScroll:true})
  if(document.hidden && phase==='street')pause()
}
async function loadStreet(){
  const token=++ticket
  preparing=true
  game.inert=true
  text('destination',engine.state.order.map.name)
  text('loadingStatus','Loading the 3D neighbourhood…')
  el('loading').hidden=false
  try{
    const mod=await import('./depth')
    if(token!==ticket)return
    text('loadingStatus','Setting up the camera…')
    await new Promise(requestAnimationFrame)
    if(token!==ticket)return
    depth=mod.createDepth(spatial)
  }catch{
    if(token!==ticket)return
    fallback()
  }
  ready()
}
button('skip').onclick=()=>{
  ticket++
  prefer3D=false
  ready()
}
const progress=createProgress()
const drawTitle=createTitle(el<HTMLCanvasElement>('night'))
const system=matchMedia('(prefers-reduced-motion: reduce)')
const keys=new Set<string>()
const intro=orders[0]
let engine=createEngine(intro,'quick')
let day='', link:Link={draft:'',live:false,attempts:0}
let clues:{revision:number, label:string, fact:string, picture?:HTMLCanvasElement}[]=[]
let meeting:{to:string, sign:string}|undefined
let firstDelivery=false
let radio:ReturnType<typeof openRadio>|undefined
let previous=0, stepAt=0, nearest=Infinity, tipUntil=0
let phase:'home'|'street'|'result'='home'
let held: { id:number, x:number, y:number, since:number }|undefined
let shareText=''

const routeBook=()=>journey(orders,progress)
let chapter=false
let skin='dusk'
try {skin=localStorage.getItem('im-outside.theme')||'dusk'} catch { /* memory only */ }
function refreshBook(){
  const {next,unlocked,total}=routeBook()
  if(!unlocked.some(t=>t.id===skin))skin='dusk'
  document.documentElement.dataset.theme=skin
  button('levels').innerHTML=`<span>${next<0?'All levels cleared':'Levels · '+(next+1)+' / '+orders.length}</span><span>★ ${total}/36</span>`
}
refreshBook()
function levels(){
  const {stamps,next,total,rank,unlocked}=routeBook()
  const upcoming=themes.find(t=>t.at>total)
  modal('Delivery book',`<small>${rank} · ★ ${total}/36</small><p>Deliver to unlock the next level.</p>`)
  for(let i=0;i<orders.length;i+=4){
    const row=document.createElement('div')
    const {map,start}=orders[i]
    row.className='chapter district'
    row.innerHTML=`<small>${map.name} · Par ${map.par} s</small>`
    row.append(badge(map,start))
    for(let j=i;j<i+4;j++){
      const b=document.createElement('button')
      b.disabled=next!==-1 && j>next && !stamps[j]
      b.className=next===j?'gold':''
      b.setAttribute('aria-label',`Level ${j+1}, ${stamps[j]} stamps${b.disabled?', locked':''}`)
      b.innerHTML=`${j+1}<span>${b.disabled?icon('lock'):'★'.repeat(stamps[j])+'☆'.repeat(3-stamps[j])}</span>`
      b.onclick=()=>begin(orders[j],'quick','',true)
      row.append(b)
    }
    panel.append(row)
  }
  const theme=option('',()=>{
    skin=unlocked[(unlocked.findIndex(t=>t.id===skin)+1)%unlocked.length].id
    try {localStorage.setItem('im-outside.theme',skin)}catch{ /* memory only */ }
    refreshBook()
    theme.textContent='Theme · '+unlocked.find(t=>t.id===skin)!.name
  })
  theme.textContent='Theme · '+unlocked.find(t=>t.id===skin)!.name
  theme.disabled=unlocked.length<2
  if(upcoming) panel.insertAdjacentHTML('beforeend',`<small>${upcoming.name} theme at ${upcoming.at} stamps</small>`)
}
button('levels').onclick=levels
async function fullscreen(){
  try {
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {modal('Fullscreen unavailable','<p>You can still play in the current window.</p>')}
}
const fullLabel=()=>document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'
button('full').hidden=!document.fullscreenEnabled
button('full').onclick=fullscreen
document.addEventListener('fullscreenchange',()=>{
  button('full').setAttribute('aria-label',fullLabel())
  if(sheet.open && el('switchFull'))text('switchFull',fullLabel())
})

button('snap').prepend(portrait())
button('snap').insertAdjacentHTML('beforeend',`<i class="onRoad">${icon('scooter')}</i>`)
button('snap').onclick=()=>takePhoto()
function callUsed(){
  say(meeting?'Daily call used. Meet at '+meeting.sign+'.':'Daily call used. Check Clues.')
}
function takePhoto(){
  const s=engine.state
  if(s.target || s.phase==='lost' || s.phase==='won')return
  if(s.mode==='daily' && s.calls)return callUsed()
  const photo=document.createElement('canvas')
  if(!selfie(photo,s))return
  const stop=s.order.map.stops.find(p=>p.id===s.stop)!
  photo.setAttribute('role','img')
  photo.setAttribute('aria-label','Rider beside '+stop.facts.above)
  commit({action:'call',ask:'above'},false,'photo')
  if(engine.state.phase==='lost')return
  const clue=clues.at(-1)!
  clue.picture=photo
  modal('Rider photo')
  panel.append(photo)
  panel.insertAdjacentHTML('beforeend',`<p class="caption">${stop.facts.above}</p>`)
  option('Back to the street',close,'gold').focus({preventScroll:true})
}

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

let runToggle=false
const sprinting=()=>runToggle||keys.has('shift')
function showSpeed(){
  const active=sprinting()
  button('run').setAttribute('aria-pressed',String(active))
  button('run').classList.toggle('mint',active)
}
button('run').onclick=()=>{
  runToggle=!runToggle
  showSpeed()
  canvas.focus({preventScroll:true})
}
function release(){
  keys.clear()
  showSpeed()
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
  scooter(null)
  close()
  text('title',title)
  panel.innerHTML=html
  sheet.showModal()
  sheet.scrollTop=0
}
button('close').onclick=close
sheet.oncancel=e=>{e.preventDefault();close()}
function option(label:string, fn:(e:MouseEvent)=>void, style=''){
  const item=document.createElement('button')
  item.className=style
  item.textContent=label
  item.onclick=fn
  panel.append(item)
  return item
}
function showMenu(){
  close()
  refreshBook()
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
function soundCheck(){
  const mode=audioMode()
  const subtitle=mode==='Headphones'?'Headphone spatial audio':mode==='Stereo'?'Stereo · Left and right':mode==='5.1'?'5.1 surround':'Audio unavailable'
  modal('Sound check',`<small>${subtitle}</small>`)
  if(!progress.preferences.sound)option('Enable sound',()=>{sound();soundCheck()},'gold')
  else if(mode!=='Off'){
    const pad=document.createElement('div')
    pad.className='listen'
    pad.innerHTML='<i aria-hidden="true">'+icon('sound')+'</i>'
    for(const [side,x,y] of [['Front',0,-1],['Left',-1,0],['Right',1,0],['Back',0,1]] as const){
      const b=option(side,()=>{
        hornFrom(4*x,4*y,false)
        for(const item of pad.querySelectorAll('button'))item.classList.toggle('gold',item===b)
      })
      b.dataset.speaker=side
      pad.append(b)
    }
    panel.append(pad)
  }
  option('Back to pause',pause,'mint')
}
function pause(){
  if(phase!=='street') return
  modal('Paused')
  option('Continue',close,'mint')
  option(canvas===spatial?'Switch to 2D':'Switch to 3D',()=>{
    close()
    prefer3D=canvas!==spatial
    if(prefer3D&&!depth)void loadStreet()
    else ready()
  })
  if(document.fullscreenEnabled)option(fullLabel(),fullscreen).id='switchFull'
  option('Restart order',()=>abandon(retry))
  option('Levels',()=>abandon(levels))
  option('Districts',()=>abandon(districtsMenu))
  const volume=()=>progress.preferences.sound?'Sound on':'Sound off'
  const toggle=option(volume(),()=>{sound();toggle.textContent=volume()})
  option('Sound check',soundCheck).id='listen'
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
  modal('Find your rider',`<div class="how">
    <div>${icon('horn')}<strong>Listen</strong>Honk through walls</div>
    <div>${icon('camera')}<strong>Match</strong>Photo to landmark</div>
    <div>${icon('turn')}<strong>Guide</strong>Move the scooter</div>
    <div>${icon('scooter')}<strong>Meet</strong>Same curb</div>
  </div><p>Walk with WASD, arrows or a tap. Hold Shift or tap Run. Rotate with Z and X.</p>
  <small>H · Honk &nbsp;  Q · Call &nbsp;  G · Guide &nbsp;  E · Inspect</small>
  <small>Enter · Type &nbsp;  V · Voice &nbsp;  Esc · Pause</small>`)
  option('Find my food',()=>begin(intro),'gold')
}
function sideStreets(){
  const {districts,cleared,next}=streets(progress)
  modal('Side streets',`<small>${cleared} / 40 deliveries · 10 districts</small>
    <p>Two curbs share a sign. Guide the rider closer.</p>`)
  if(next)option((cleared===40?'Improve':'Play')+' street '+next.number+' · '+next.order.map.name,()=>begin(next.order),'gold')
  for(const {map,runs} of districts){
    const row=document.createElement('div')
    row.className='chapter extra'
    const plan=document.createElement('canvas')
    plan.width=map.grid[0].length
    plan.height=map.grid.length
    const ctx=plan.getContext('2d')!
    map.grid.forEach((line,y)=>[...line].forEach((tile,x)=>{
      ctx.fillStyle=tile==='='?'#ffda5d':tile==='.'?'#8888ab':tile==='#'?'#5e395b':'#16152f'
      ctx.fillRect(x,y,1,1)
    }))
    row.innerHTML=`<small>${map.name} · Par ${map.par} s</small>`
    row.append(plan)
    for(const {order,number,stamps} of runs){
      const play=option('',()=>begin(order))
      play.dataset.street=String(number)
      play.setAttribute('aria-label',`Street ${number}, ${map.name}, ${stamps} stamps`)
      play.innerHTML=`${number}<span>${'★'.repeat(stamps)+'☆'.repeat(3-stamps)}</span>`
      row.append(play)
    }
    panel.append(row)
  }
  option('Back to Districts',districtsMenu)
}
function districtsMenu(){
  modal('Districts')
  option('Side streets · '+streets(progress).cleared+' / 40',sideStreets,'mint').id='side'
  const descriptions=['Two tea stalls. One long wall.','Cut through the market aisle.','Find the footbridge over the tracks.']
  const maps=[...new Map(orders.map(o=>[o.map.id,o.map])).values()]
  maps.forEach((map,i)=>{
    const best=progress.best(map.id,undefined,map.version)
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
  option('Shuffle all 13 districts',()=>begin(quickOrder([...orders,...generatedOrders],undefined,engine.state.order.id)),'gold')
}
button('districts').onclick=districtsMenu
button('start').onclick=()=>begin(intro)
button('daily').onclick=()=>{
  const daily=dailyOrder(orders)
  const record=progress.daily(daily.day,undefined,daily.order)
  modal('Daily Delivery',`<small>${daily.day} UTC · ${daily.order.map.name}</small>
  <p>One call. One horn. 40 seconds. Everyone gets the same order until midnight UTC.</p>
  <p>${record.first?'First clear '+(record.first.tenths/10).toFixed(1)+' s · Best '+(record.best!.tenths/10).toFixed(1)+' s':'No clear today'} · Streak ${progress.streak()}</p>`)
  option('Start daily',()=>begin(daily.order,'daily',daily.day),'gold')
}
function begin(order:Order, mode:Mode='quick', date='', level=false){
  chapter=level
  runToggle=false
  close()
  engine=createEngine(order,mode)
  day=date
  link={draft:'',live:false,attempts:0}
  clues=[]
  button('receipt').classList.remove('fresh')
  meeting=undefined
  firstDelivery=false
  stepAt=0
  nearest=Infinity
  phase='street'
  home.hidden=el('results').hidden=el('legend').hidden=el('tap').hidden=true
  game.hidden=el('radio').hidden=el('pause').hidden=el('hint').hidden=false
  const street=generatedOrders.indexOf(order)+1
  text('mode',street?'Street '+street:chapter?'Level '+(orders.indexOf(order)+1):mode==='daily'?'Daily · '+day:'Quick search')
  text('district',order.map.name)
  game.classList.toggle('lesson',mode==='quick' && order===intro && !progress.stamps(intro))
  el('hint').innerHTML=matchMedia('(pointer: coarse)').matches?
    `<i class="touchDot"></i> Tap to walk <b>${icon('run')} Run</b>`:
    `<b class="arrows">← ↑ ↓ →</b> Walk <b>Hold Shift</b> ${icon('run')} Run`
  drawReceipt()
  text('share','Copy result')
  say(order.opening)
  play('ring')
  if(prefer3D&&!depth)void loadStreet()
  else ready()
}
function retry(){begin(engine.state.order,engine.state.mode,day,chapter)}
button('retry').onclick=retry
button('next').onclick=()=>{
  if(generatedOrders.includes(engine.state.order)) {
    const next=streets(progress).next
    if(!next || next.order===engine.state.order)return sideStreets()
    return begin(next.order)
  }
  const next=routeBook().next
  if(chapter && next!==-1)return begin(orders[next],'quick','',true)
  if(chapter)return levels()
  begin(quickOrder(orders,engine.state.order.map.id,engine.state.order.id))
}
button('share').onclick=async()=>{
  try{ await navigator.clipboard.writeText(shareText);text('share','Copied!') }
  catch{modal('Your result');const line=document.createElement('p');line.textContent=shareText;panel.append(line)}
}
const callCount = (n:number)=>n+(n===1?' call':' calls')
function finish(){
  phase='result'
  el('you').hidden=true
  scooter(null)
  el('orbit').hidden=true
  release()
  const s=engine.state
  const won=s.phase==='won'
  const oldTotal=routeBook().total
  const {score,improved,best}=progress.record(s,link.live,day)
  const first=s.order.map.stops.find(p=>p.id===s.order.start)!
  const apart=Math.hypot(s.order.spawn.x-first.at.x,s.order.spawn.y-first.at.y)
  const elapsed=(score.tenths/10).toFixed(1)+' s'
  const walk=s.shortest.length-1
  play(won?'win':'cold')
  el('pause').hidden=el('radio').hidden=el('tap').hidden=el('hint').hidden=true
  el('results').hidden=el('legend').hidden=false
  el('next').hidden=s.mode==='daily'
  const book=routeBook()
  const unlock=themes.find(t=>t.at>oldTotal&&t.at<=book.total)
  if(s.mode==='quick' && won && s.order===intro)chapter=true
  text('next',chapter?(book.next===-1?'Levels':'Level '+(book.next+1)):'New order')
  const street=generatedOrders.indexOf(s.order)+1
  if(street){
    const {next}=streets(progress)
    text('next',next && next.order!==s.order?'Street '+next.number:'Side streets')
  }
  const {stamps,feedback}=showRating(s,score,elapsed)
  text('stats',Number(apart.toFixed(1))+' tiles apart · '+walk+' to walk · You walked '+s.walked.toFixed(1))
  text('best',best?(improved?'New best':'Best')+' · '+(best.tenths/10).toFixed(1)+' s · '+(best.live?'Live':'Local'):'Closest gap · '+nearest.toFixed(1)+' tiles')
  text('advice',unlock?'Unlocked '+unlock.name+'! Pick it in Levels. '+score.missing.join(' '):score.missing.join(' ') || 'Perfect delivery!')
  announce(`${won?'Delivered hot!':'Food got cold.'} ${stamps}, ${(score.tenths/10).toFixed(1)} seconds, ${callCount(s.calls)}. ${feedback} ${el('advice').textContent}`)
  shareText=`I'm Outside · ${day || (street?'Street '+street+' · ':'')+s.order.map.name} · ${won?'Delivered':'Cold'} · ${elapsed} · ${score.stamps}/3 stamps`
  button('retry').focus({preventScroll:true})
}
// Speaks to screen readers only. A no-break space makes a repeated line count as new.
function announce(message:string){
  const live=el('live')
  live.textContent=live.textContent===message?message+'\u00a0':message
}
function warn(before:number){
  const left=engine.state.remaining
  if(![10,5].some(t=>before>t&&left<=t))return
  play('warn')
  if(left>0)announce(Math.ceil(left)+' seconds left')
}
function say(message:string, source='Rider'){
  text('channel',source)
  if(el('message').textContent===message)announce(message)
  text('message',message)
}
function ear(){
  const {order,player,rider}=engine.state
  const offset={x:rider.x-player.x,y:rider.y-player.y}
  const {x:dx,y:dy}=canvas===spatial?depth!.listener(offset):offset
  return {dx,dy,blocked:!clear(order.map.grid,player,rider)}
}
function horn(){
  const before=engine.state.horns
  const caption=engine.honk()
  if(engine.state.horns===before)say(caption,'Horn')
  else {
    const {dx,dy,blocked}=ear()
    hornFrom(dx,dy,blocked)
    const side=Math.abs(dx)>=Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'bottom':'top')
    say(caption.replace(/towards the (top|bottom|left|right)\./,'towards the '+side+'.'),'Horn')
  }
  update()
}
button('horn').onclick=()=>{horn();canvas.focus({preventScroll:true})}
button('inspect').onclick=()=>{say(engine.inspect(),'Street');canvas.focus({preventScroll:true})}
// Keep the agreed landmark at hand even when a horn replaces the message.
// It comes from the chosen turn, never the position of a hidden rider.
function drawReceipt(){
  const card=button('receipt')
  const label=clues.length?'Clues '+clues.length:'Clues'
  card.textContent=label
  if(meeting)card.prepend(badge(engine.state.order.map,meeting.to))
  else card.insertAdjacentHTML('afterbegin',icon('receipt'))
  card.title=meeting?'Meet at '+meeting.sign:'Clues'
  card.setAttribute('aria-label',meeting?label+'. Meet at '+meeting.sign:label)
}
button('receipt').onclick=()=>{
  button('receipt').classList.remove('fresh')
  modal('Clue receipt',`<small>${engine.state.order.map.name} · ${callCount(engine.state.calls)}</small><p>${engine.state.order.opening}</p>`)
  if(meeting){
    const row=document.createElement('div')
    row.className='rendezvous'
    row.append(badge(engine.state.order.map,meeting.to),'Meet at '+meeting.sign)
    panel.append(row)
  }
  for(const clue of clues){
    const previous=clue.revision!==engine.state.revision
    const line=document.createElement('p')
    line.innerHTML=`<small>${previous?'Previous stop · ':''}${clue.label}</small>`
    const value=document.createElement(previous?'s':'span')
    value.textContent=clue.fact
    line.append(value)
    panel.append(line)
    if(clue.picture)panel.append(clue.picture)
  }
  if(!clues.length&&!meeting)panel.insertAdjacentHTML('beforeend','<p>Ask about a landmark to save a clue here.</p>')
  option('Back to the street',close,'gold')
}
// Let the player read the answer in the same paused flow. Only the paid
// question changes the clock. Opening this card or the receipt never charges.
function showClue(ask:Slot, answer:string, tap?:Point){
  const s=engine.state
  modal('New clue',`
    <div class="asked">${icon(questionIcons[ask])}${questions[ask]}</div>
    <div id="answer"><div><small>Rider</small><p></p></div></div>
    <small class="saved">${icon('receipt')} Saved to Clues · −2 s</small>`)
  const reply=el('answer')
  reply.querySelector('p')!.textContent=answer
  reply.prepend(ask==='above'?badge(s.order.map,s.stop):portrait())
  // On short screens Back can appear directly beneath the finger that asked.
  const shown=performance.now()
  const back=option('Back to the street',e=>{
    if(tap && e.isTrusted && e.detail && performance.now()-shown<400 &&
      Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<24)return
    close()
  },'gold')
  back.onkeydown=e=>{if(e.key==='Enter' && e.repeat)e.preventDefault()}
  back.id='resumeClue'
  back.setAttribute('aria-describedby','answer')
  if(!s.target && s.mode!=='daily')option('Guide rider',()=>call('guide'))
  back.focus({preventScroll:true})
}
function commit(decision:Decision, live:boolean, source?:'photo'|Point){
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
  warn(before)
  const lines:string[]=[]
  if(ask){
    const fact=ask==='facing'?'Facing '+({N:'north',E:'east',S:'south',W:'west'}[s.facing]):stop.facts[ask]
    lines.push(fact+'.')
    clues=[...clues.filter(c=>c.fact!==fact || c.revision!==s.revision),{revision:s.revision,label:questions[ask],fact}].slice(-3)
  }
  if(edge && engine.turn(edge.to)){
    meeting=edge
    if(firstDelivery)text('meetSign',edge.sign)
    lines.push('On my way to '+edge.sign+'.')
  }
  drawReceipt()
  const answer=lines.join(' ')
  if(ask)button('receipt').classList.add('fresh')
  say(answer,(ask?'New clue':'Rider')+(live?' · Live':' · −2 s'))
  update()
  if(s.phase==='lost')finish()
  else if(ask && source!=='photo')showClue(ask,answer,source)
}
function call(focus:Parameters<typeof openRadio>[5]){
  const s=engine.state
  if(s.mode==='daily'&&s.calls)return callUsed()
  if(s.target)return say('On my way. Call again when I stop.')
  modal(focus==='guide'?'Send your rider to…':'Ask your rider')
  radio=openRadio(panel,s,link,progress.preferences.sound,commit,focus,takePhoto,call)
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
  const canSnap=!s.target && (!daily || !s.calls)
  button('snap').disabled=!canSnap
  const cue=s.phase==='ready' ? (s.horns?'snap':'horn')
    : !daily && clues.length && !meeting ? 'guide' : ''
  if(game.classList.contains('riding')!==!!s.target)game.classList.toggle('riding',!!s.target)
  if(game.dataset.cue!==cue)game.dataset.cue=cue
  el('you').hidden=canvas!==spatial||s.phase!=='ready'
  text('status',link.live?'Live radio':'Local radio')
  el('hint').hidden=s.phase!=='ready'||!!s.horns
  el('runTo').hidden=!firstDelivery || !s.target || s.phase!=='playing'
}

const movement=['a','d','w','s','arrowup','arrowdown','arrowright','arrowleft']
window.addEventListener('keydown',e=>{
  if(preparing || e.altKey||e.ctrlKey||e.metaKey)return
  const key=e.key.toLowerCase()
  if(sheet.open){
    if(key==='v'&&radio&&!(e.target instanceof HTMLInputElement)&&!e.repeat)radio.toggle()
    return
  }
  if(e.repeat && !movement.includes(key))return
  if(phase==='home'&&key==='enter'&&e.target===document.body){e.preventDefault();begin(intro);return}
  if(phase==='result'&&key==='r')return retry()
  if(phase!=='street')return
  if(key==='shift'){
    keys.add(key)
    showSpeed()
    return
  }
  if(movement.includes(key)){
    e.preventDefault()
    keys.add(key)
    return
  }
  if(key==='enter'&&e.target instanceof HTMLButtonElement)return
  const action:Record<string,()=>void>={
    z:()=>rotate(-1),x:()=>rotate(1),h:horn,e:()=>button('inspect').click(),q:()=>call('ask'),g:()=>call('guide'),
    v:()=>call('mic'),enter:()=>call('text'),escape:pause
  }
  if(Object.hasOwn(action,key)){e.preventDefault();action[key]()}
})
window.addEventListener('keyup',e=>{
  const key=e.key.toLowerCase()
  keys.delete(key)
  if(key==='shift')showSpeed()
})
window.addEventListener('blur',release)
// Outline the street only while someone is tabbing through the controls, not during play.
window.addEventListener('keydown',e=>{if(e.key!=='Shift')document.documentElement.toggleAttribute('data-tabbing',e.key==='Tab')},true)
window.addEventListener('pointerdown',()=>document.documentElement.removeAttribute('data-tabbing'),true)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&phase==='street')pause()
})
function edge({x,y}:Point){
  return {x:x<.12?-1:x>.88?1:0,y:y<.12?-1:y>.88?1:0}
}
for(const surface of [flat,spatial]){
surface.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||phase!=='street'||sheet.open)return
  canvas.focus({preventScroll:true})
  canvas.setPointerCapture(e.pointerId)
  const r=canvas.getBoundingClientRect()
  const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height
  // The 3D street runs underneath the HUD. Treat the last strip of exposed
  // pavement as its lower edge, keeping tap targets in real canvas coordinates.
  const bottom=canvas===spatial?el('radio').getBoundingClientRect().top:r.bottom
  const lower=e.clientY>=bottom-(bottom-r.top)*.12 && e.clientY<bottom
  held={id:e.pointerId,x,y:lower?1:y,since:performance.now()}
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
surface.onlostpointercapture=e=>{if(held?.id===e.pointerId)held=undefined}
}
const down=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
function frame(ms:number){
  const dt=Math.max(0,Math.min(46,(ms-previous)/1000))
  previous=ms
  if(phase==='home'){
    if(!sheet.open) drawTitle(ms,system.matches||progress.preferences.reducedMotion)
  }else if(!preparing&&!sheet.open&&!document.hidden){
    const s=engine.state
    if(phase==='street'){
      let input={x:down('d','arrowright')-down('a','arrowleft'),y:down('s','arrowdown')-down('w','arrowup')}
      if(held && ms-held.since>260 && !input.x && !input.y)input=edge(held)
      const before=s.remaining, target=s.target, horns=s.cooldown
      // A long frame must not turn one held key into an uncontrolled walk.
      if(dt>1.5 && s.phase==='playing'){pause();requestAnimationFrame(frame);return}
      engine.tick(dt,canvas===spatial?depth!.direction(input):input,sprinting())
      if(target||s.target)scooter(s.target?ear():null)
      nearest=Math.min(nearest,Math.hypot(s.player.x-s.rider.x,s.player.y-s.rider.y))
      if(s.walked-stepAt>=1.35){play('step');stepAt=s.walked}
      if(target && !s.target){
        const curb=s.order.map.stops.find(stop=>stop.id===s.stop)!
        say('Meet me at '+(meeting?.sign||curb.facts.beside)+'.')
      }
      warn(before)
      if(Math.ceil(s.remaining)!==Math.ceil(before)||Math.ceil(horns)!==Math.ceil(s.cooldown)||target!==s.target)update()
      if(s.phase!=='ready'&&(!el('hint').hidden||!el('you').hidden))update()
      if(ms>tipUntil&&!el('tap').hidden)el('tap').hidden=true
      if(s.phase==='won'||s.phase==='lost')finish()
    }
    draw(ms)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
