import { portrait } from '../art/selfie'
import { icon } from './pixels'
import './onboarding.css'

const key='im-outside.first-walk.v1'
let shown=false

// The five-second delivery note replaces the idle hint, never the street.
export function firstWalk(hint:HTMLElement, canvas:HTMLCanvasElement){
  if(shown)return false
  shown=true
  try{
    if(localStorage.getItem(key))return false
    localStorage.setItem(key,'seen')
  }catch{ /* Keep it once per session if storage is disabled. */ }

  const original=Array.from(hint.childNodes)
  const touch=matchMedia('(pointer: coarse)').matches
  hint.classList.add('firstWalk')
  hint.innerHTML=`
    <span class="mission">
      <span class="courier"></span>
      <span><strong>Find your rider</strong>Meet before dinner gets cold.</span>
    </span>
    <span class="tools">
      <span>${icon('horn')}<span><strong>Honk</strong>Listen</span></span>
      <span>${icon('camera')}<span><strong>Photo</strong>Match clues</span></span>
      <span>${icon('turn')}<span><strong>Guide</strong>Move rider</span></span>
    </span>
    <span class="moveHelp">${touch
      ? '<i class="touchDot"></i> Tap to walk'
      : '<b class="arrows">← ↑ ↓ →</b> Walk'}
      <i></i>${icon('run')}${touch ? 'Tap Run to sprint' : 'Hold Shift to run'}
    </span>`
  hint.querySelector('.courier')!.append(portrait())
  canvas.setAttribute('aria-describedby','hint')

  const events=new AbortController()
  const timer=setTimeout(dismiss,5000)
  function dismiss(event?:Event){
    // Holding Enter on the title is still the original start action.
    if(event instanceof KeyboardEvent && event.repeat)return
    clearTimeout(timer)
    events.abort()
    canvas.removeAttribute('aria-describedby')
    hint.classList.remove('firstWalk')
    hint.replaceChildren(...original)
  }
  // Pass the very first action through to the player, including touch paths.
  for(const event of ['pointerdown','keydown','click']){
    window.addEventListener(event,dismiss,{capture:true,signal:events.signal})
  }
  return true
}
