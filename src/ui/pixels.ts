// A small hand-pixelled wordmark. Each row is a five-bit stencil.
const glyphs: Record<string, number[]> = {
  I:[31,31,14,14,14,31,31], "'":[12,12,8,0,0,0,0], M:[17,27,31,31,21,17,17],
  O:[14,31,27,27,27,31,14], U:[27,27,27,27,27,31,14], T:[31,31,14,14,14,14,14],
  S:[15,31,24,14,3,31,30], D:[30,31,27,27,27,31,30], E:[31,31,24,30,24,31,31]
}
export function logo() {
  const canvas = document.createElement('canvas')
  canvas.width = 91
  canvas.height = 40
  const ctx = canvas.getContext('2d')!
  const paint = (word:string, x:number, y:number, face:string, side:string) => {
    for (const [pad,offset,color] of [[2,2,'#161431'],[2,0,'#161431'],[0,2,side],[0,1,side],[0,0,face]] as const) {
      let left=x
      for(const char of word){
        glyphs[char].forEach((row,j)=>{
          for(let i=0;i<5;i++) if(row & (16>>i)){
            ctx.fillStyle = color
            ctx.fillRect(left+i*2-pad,y+j*2+offset-pad,2+2*pad,2+2*pad)
          }
        })
        left += char==="'"? 7 : 13
      }
    }
  }
  paint("I'M",2,2,'#fff4cd','#bf7985')
  paint('OUTSIDE',2,21,'#ffda58','#e4633e')
  return canvas
}

const icons: Record<string,string> = {
  lock:'M3 7V3h2V1h6v2h2v4h2v8H1V7zM5 7h6V4h-1V3H6v1H5zM7 9h2v4H7z',
  full:'M1 1h6v2H3v4H1zM9 1h6v6h-2V3H9zM1 9h2v4h4v2H1zM13 9h2v6H9v-2h4z',
  camera:'M0 4h4V2h8v2h4v10H0zM5 6h6v6H5zM6 7h4v4H6z',
  up:'M7 1h2v2h2v2h2v2h2v2h-4V7H9v8H7V7H5v2H1V7h2V5h2V3h2z',
  play:'M4 1h2v2h3v2h3v2h3v2h-3v2H9v2H6v2H4z',
  pause:'M3 2h4v12H3zM9 2h4v12H9z',
  close:'M2 2h3v2h2v2h2V4h2V2h3v3h-2v2h-2v2h2v2h2v3h-3v-2H9v-2H7v2H5v2H2v-3h2V9h2V7H4V5H2z',
  map:'M0 4h2V3h2V2h1v11H3v1H1v1H0zM6 2h2v1h2v11H8v-1H6zM11 3h2V2h2V1h1v11h-2v1h-2v1h-1z',
  daily:'M1 3h3V1h2v2h4V1h2v2h3v12H1zM3 7v6h10V7zM5 9h2v2H5zM9 9h2v2H9z',
  help:'M4 1h8v2h2v4h-2v2h-2v2H7V8h2V6h2V4H5v2H2V3h2zM7 13h3v3H7z',
  sound:'M1 6h3V4h2V2h2v12H6v-2H4v-2H1zM10 5h2v6h-2zM12 2h2v2h2v8h-2v2h-2v-2h2V4h-2z',
  muted:'M1 6h3V4h2V2h2v12H6v-2H4v-2H1zM10 5h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2h-2V9h2V7h-2z',
  call:'M1 2h5v4H4v2h2v2h2v2h2v-2h4v5H9v-1H6v-2H4v-2H2V7H1z',
  horn:'M1 6h4V5h2V3h2V2h1v11H8v-2H5v4H3v-5H1zM12 6h4v2h-4zM12 2h2V0h2v2h-2v2h-2zM12 10h2v2h2v2h-2v-2h-2z',
  turn:'M2 15V7h2V5h5V1h2v2h2v2h2v3h-2v2h-2v2H9V8H5v7z',
  run:'M10 0h3v3h-3zM5 4h6v2h2v1h3v2h-4V8h-2v2h2v2h1v4h-2v-3H9v-2H7v2H5v2H1v-2h3v-2h1V9h2V6H6v1H3V5h2zM0 8h4v1H0z',
  search:'M3 1h6v1h2v2h1v5h-1v1h2v2h2v3h-3v-2h-2v-2H9v1H3v-1H1V9H0V4h1V2h2zM4 3v1H3v5h1v1h4V9h1V4H8V3z',
  receipt:'M2 1h12v14h-2v-1h-2v1H6v-1H4v1H2zM4 4v2h8V4zM4 8v2h6V8z',
  retry:'M1 2h2v2h2V2h7v2h2v2h1v6h-2v2H5v-2H3v-2h3v1h6V6h-2V5H6v2h2v1H1z',
  scooter:'M0 4h6v5H0zM9 3h4v3h1v3h-2V7h-1v3H9v2H6v1H5v1H2v-1H1v-3h6V8h2zM12 10h3v1h1v2h-1v1h-3v-1h-1v-2h1z',
}
export const icon = (name:string) => `<svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor" fill-rule="evenodd"><path d="${icons[name]}"/></svg>`
