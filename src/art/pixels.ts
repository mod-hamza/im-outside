export const ink = '#172039'
export const cream = '#fff2d8'
export type Context = CanvasRenderingContext2D
export type Brush = ReturnType<typeof brush>

// Original 4 × 6 bitmap letters. Each hex digit is one row.
const glyphs: Record<string, string> = {
  A:'699f99',B:'e9e99e',C:'698896',D:'e9999e',E:'f8e88f',F:'f8e888',G:'698b97',H:'99f999',I:'e4444e',J:'111196',
  K:'9aca99',L:'88888f',M:'9ff999',N:'9ddbb9',O:'699996',P:'e99e88',Q:'6999b7',R:'e99ea9',S:'78611e',T:'e44444',
  U:'999996',V:'999966',W:'999ff9',X:'996699',Y:'aaa444',Z:'f1248f',0:'69bd96',1:'4c444e',2:'69124f',3:'e1611e',
  4:'99f111',5:'f8e11e',6:'68e996',7:'f12244',8:'696996',9:'697116','.':'000004','-':'00e000',"'":'440000'
}
const advance = (letter:string) => letter===' ' ? 3 : 'ITY1-'.includes(letter) ? 4 : ".'".includes(letter) ? 3 : 5
export const textWidth = (text:string, size=1) => [...text.toUpperCase()].reduce((n,l) => n+advance(l),-1)*size

export function brush(c:Context) {
  const box = (x:number,y:number,w:number,h:number,color:string) => {
    c.fillStyle = color
    c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  const disc = (x:number,y:number,r:number,color:string) => {
    for (let dy=-r;dy<=r;dy++) {
      const w = Math.round(Math.sqrt(r*r+r*0.6-dy*dy) || 0)
      if (w>0) box(x-w,y+dy,w*2+1,1,color)
    }
  }
  const text = (value:string,x:number,y:number,color:string,size=1) => {
    let at = Math.round(x-textWidth(value,size)/2)
    for (const letter of value.toUpperCase()) {
      const rows = glyphs[letter]
      if (rows) [...rows].forEach((row,j) => {
        for (let i=0;i<4;i++) if (parseInt(row,16)>>(3-i)&1) box(at+i*size,y+j*size,size,size,color)
      })
      at += advance(letter)*size
    }
  }
  const sprite = (rows:string[],x:number,y:number,colors:Record<string,string>,flip=false) => rows.forEach((row,j) => {
    for (let i=0;i<row.length;i++) {
      const color = colors[row[flip ? row.length-1-i : i]]
      if (color) box(x+i,y+j,1,1,color)
    }
  })
  return {c,box,disc,text,sprite}
}

export function noise(x:number,y:number,salt=0) {
  let n = Math.imul(x+salt*31+7,374761393)^Math.imul(y+salt*17+3,668265263)
  n = Math.imul(n^n>>>13,1274126177)
  return ((n^n>>>16)>>>0)/4294967296
}
