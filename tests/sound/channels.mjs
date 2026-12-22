// Run against the local Vite dev server. The audio graph and rendering are Chromium's.
// The output width is simulated. This cannot verify the user's speakers or ears.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium'})
try {
  for(const channels of [2,6]) {
    const results={}
    for (const [name,x,y] of [['front',0,-4],['right',4,0],['back',0,4],['left',-4,0]]) {
      const page=await browser.newPage()
      await page.goto('http://localhost:'+(process.env.PORT || 5173))
      results[name]=await page.evaluate(async ({channels,x,y})=>{
        const audio=await import('/src/audio/index.ts')
        const ctx=new OfflineAudioContext(channels,48000,48000)
        // Offline outputs have fixed width and cannot be resumed by a gesture.
        Object.defineProperty(ctx,'state',{value:'running'})
        Object.defineProperty(ctx.destination,'maxChannelCount',{value:channels})
        Object.defineProperty(ctx.destination,'channelCount',{value:channels,writable:true})
        window.AudioContext=function(){return ctx}
        window.dispatchEvent(new Event('pointerdown'))
        audio.hornFrom(x,y,false)
        const wave=await ctx.startRendering()
        const level=Array.from({length:channels},(_,i)=>{
          const samples=wave.getChannelData(i)
          return Math.round(100000*Math.sqrt(samples.reduce((total,v)=>total+v*v,0)/samples.length))
        })
        return {mode:audio.audioMode(),level}
      },{channels,x,y})
      await page.close()
    }
    console.log(channels,results)
    const {left,right,front,back}=results
    assert.ok(Object.values(results).every(r=>r.mode===(channels===6?'5.1':'Headphones')))
    if(channels===6) {
      for(const {level} of Object.values(results))assert.equal(level[3],0)
      assert.ok(front.level[2]>Math.max(...front.level.slice(3)))
      assert.ok(back.level[4]>0 && back.level[5]>0 && !back.level[2])
      assert.ok(left.level[4]>left.level[5] && right.level[5]>right.level[4])
    } else {
      assert.ok(left.level[0]>left.level[1] && right.level[1]>right.level[0])
      assert.ok(front.level[0]>0 && back.level[0]>0)
      assert.notDeepEqual(front.level,back.level)
    }
  }
} finally {await browser.close()}
