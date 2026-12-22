import type { Run } from '../shared'
import { landmark } from './landmarks'
import { brush, cream, ink, noise, type Brush } from './pixels'
import { house, T, themeOf } from './street'

const W = 72, H = 84, orange = '#ff7847', skin = '#d9976f'
const skies = {
  town:['#3a3f7a','#5a4f94','#8673c9','#c98bb0','#f0a890'],
  bazaar:['#2a1a4a','#45235f','#6b2f73','#a0457a','#d9707a'],
  station:['#1f3560','#2f4f80','#4a74a0','#7fa3bd','#e0c8a8']
}

function face({box,disc}:Brush,x:number,y:number) {
  // Bag, shoulders and the arm that holds the phone.
  box(x-24,y-27,17,24,ink); box(x-23,y-26,15,23,orange); box(x-23,y-26,15,3,'#ffa06d'); box(x-19,y-26,3,23,cream); box(x-13,y-26,3,23,cream)
  disc(x-10,y,9,ink); disc(x+10,y,9,ink); box(x-14,y-9,29,12,ink); disc(x-10,y,8,'#4b5596'); disc(x+10,y,8,'#4b5596'); box(x-13,y-8,27,11,'#4b5596')
  box(x-5,y-8,11,11,'#6b78bd'); box(x,y-7,1,10,ink)
  for (let i=0;i<34;i++) { const top = y-4-Math.floor(i/5); box(x+12+i,top,1,14,ink); box(x+12+i,top+1,1,14,i<2 ? '#4b5596' : '#5c68ad'); box(x+12+i,top+4,1,12,'#4b5596') }
  box(x-3,y-12,7,6,'#b97a58')
  disc(x,y-19,10,ink); disc(x,y-19,9,skin); box(x-9,y-19,3,5,'#c4845f'); box(x+7,y-19,3,5,'#c4845f')
  for (let i=0;i<11;i++) { const w = Math.round(Math.sqrt(121-(i-11)**2)); box(x-w,y-31+i,w*2+1,1,ink); if (i) box(x-w+1,y-31+i,w*2-1,1,'#33406b') }
  box(x-7,y-28,5,2,'#7d8cc4'); box(x-11,y-21,23,2,ink)
  box(x-5,y-17,3,3,ink); box(x+3,y-17,3,3,ink); box(x-5,y-17,1,1,cream); box(x+3,y-17,1,1,cream)
  box(x-7,y-13,3,1,'#e8916f'); box(x+5,y-13,3,1,'#e8916f'); box(x-3,y-12,7,1,'#7c4a3c'); box(x-2,y-11,5,1,cream)
}

/**
 * The rider's photo of where they are parked: their face, and the landmark behind them.
 * It reuses the street's own landmark art, so it cannot show anything that is not there.
 * Returns false while they are driving, because nobody should be taking photos then.
 */
export function selfie(canvas:HTMLCanvasElement,run:Run):boolean {
  if (run.target) return false
  const {map} = run.order, stop = map.stops.find(s => s.id===run.stop)!, theme = themeOf(map)
  const gap = (s:{ x:number; y:number }) => Math.abs(s.x-stop.at.x)+Math.abs(s.y-stop.at.y)
  const sign = map.signs.reduce((a,s) => gap(s)<gap(a) ? s : a)
  canvas.width = W*2; canvas.height = H*2
  const c = canvas.getContext('2d')!, b = brush(c), {box,disc} = b, seed = noise(sign.x,sign.y,70)
  c.imageSmoothingEnabled = false; c.scale(2,2)
  const base = 74, wall = base-32
  // The same kind of house that stands on this street, seen from the pavement.
  c.save(); c.translate(-sign.x*T-8+W/2,base-(sign.y+1)*T)
  for (const x of [-4,1]) house(b,{x:sign.x+x,y:sign.y-3,w:5,h:4},new Set(['laundry']),[],theme,true)
  c.restore()
  skies[theme.style].forEach((color,i) => box(0,i*9,W,i===4 ? wall-36 : 9,color))
  for (let i=0;i<9;i++) box(noise(i,sign.x,71)*W,noise(i,sign.y,72)*20,1,1,cream)
  box(0,wall-1,W,1,ink); box(0,base,W,H-base,theme.style==='station' ? '#7c8bab' : theme.style==='bazaar' ? '#7c4a72' : '#85749a'); box(0,base,W,1,ink)
  landmark(b,{x:W/2-(/gate/i.test(sign.label) ? 6 : 0),y:base,icon:sign.icon,label:sign.label,tea:/\btea\b/i.test(stop.facts.beside),compact:false})
  // Lean out of the way when the telling part of the sign is low down.
  const low = /\bentrance\b/i.test(sign.label) ? 11 : ['bus','bridge','tree','cart'].includes(sign.icon) || /\bcart\b/i.test(sign.label) ? 14 : 0
  face(b,low || (seed>.5 ? 24 : 40),H+1)
  // A thumb over the lens. Every rider photo has one.
  disc(W-1,2,7,'#a8674c'); disc(W,1,6,'#c98a66')
  return true
}

// The caller portrait deliberately has no landmark until the customer asks.
export function portrait(){
  const canvas=document.createElement('canvas')
  canvas.width=40
  canvas.height=40
  canvas.setAttribute('aria-hidden','true')
  face(brush(canvas.getContext('2d')!),19,37)
  return canvas
}
