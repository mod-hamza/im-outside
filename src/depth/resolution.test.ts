import {test,expect} from 'vitest'
import {Resolution} from './resolution'

test('a slow street trades pixels for motion and a fast street recovers gradually',()=>{
  const r=new Resolution()
  let t=0
  const frames=(count:number,ms:number)=>{for(let i=0;i<count;i++)r.sample(t+=ms)}
  frames(35,50)
  expect(r.scale).toBe(1)
  frames(1,50)
  expect(r.scale).toBe(.86)
  frames(108,70)
  expect(r.scale).toBe(.74)
  frames(250,16)
  expect(r.scale).toBe(.74)
  frames(600,16)
  expect(r.scale).toBe(1)
})
test('pauses, long asset loads and occasional slow frames do not lower resolution',()=>{
  const r=new Resolution()
  let t=0
  for(let i=0;i<20;i++){
    r.sample(t+=6000)
    for(let j=0;j<120;j++)r.sample(t+=j%24?17:97)
  }
  expect(r.scale).toBe(1)
})
