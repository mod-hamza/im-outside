import { Group, type Object3D } from 'three'
import type { District } from '../shared'
import { Shapes, cream, ink, sun, orange, mint } from './shapes'
import { landmark } from './landmarks'
import { street } from './street'

const paving = [
  [0xe9b180,0xffca92,0xe7b890,0xf1be93],
  [0xc389a2,0xca96a1,0xd69ca6,0xc6879e],
  [0xe4c5a0,0xd8b19d,0xcba999,0xe1ac89],
]
const walls = [
  [0xffbf7e,0xff9169,0x74bcb4,0xd78583,0xf5dd92],
  [0x824f96,0x5454a9,0x67468c,0x445a8a,0xc7558d],
  [0x80c6bc,0xf19b5b,0xf0d492,0x9abbcc,0xd37560],
]
const awning = [0xe6424f,0x16a789,0x587bd1,0xf37821,0x893fb9]

function ground(parent: Group, map: District, district: number) {
  const s = new Shapes()
  const { grid } = map
  // The railway sits in a cutting under the only pedestrian bridge.
  s.box(0x252747,19.5,-1.38,13.5,40,.48,28)
  for (let z = 0; z < grid.length; z++) {
    for (let x = 0; x < grid[z].length; x++) {
      const tile = grid[z][x]
      if (tile === 'X' || tile === '#') continue
      if (tile === '.') {
        s.box(paving[district][(x*17 + z*43 + z*x)%4],x,-.085,z,.995,.17,.995)
        if ((x*29 + z*7)%5 === 0) {
          s.box(0x955768,x-.22,.003,z+.143,.29,.004,.04)
          s.box(cream,x-.34,.004,z+.216,.16,.005,.038)
        }
        continue
      }
      const along = grid[z][x-1] === '=' || grid[z][x+1] === '='
      const yaw = along ? 0 : Math.PI/2
      s.box(district === 1 ? 0x424165 : 0x565772,x,-.126,z,1,.25,1)
      if ((along ? x : z)%2 === 0) s.box(0xf6bf6c,x,0,z,.54,.009,.043,0,yaw)
      for (const side of [-1,1]) {
        const dx = along ? 0 : side, dz = along ? side : 0
        if (grid[z+dz]?.[x+dx] === '=') continue
        s.box(0x242743,x+dx*.447,0,z+dz*.447,1,.011,.099,0,yaw)
        s.box(cream,x+dx*.43,.006,z+dz*.43,.96,.01,.058,0,yaw)
      }
    }
  }
  for (const { pickup:{x,y:z} } of map.stops) {
    // All meeting curbs have the same paint. No mark identifies the rider.
    for (const dx of [-.36,.36]) s.box(sun,x+dx,.013,z,.08,.009,.635)
    for (const dz of [-.294,.294]) s.box(sun,x,.013,z+dz,.76,.009,.054)
  }
  s.mesh(parent)
}

function apartment(s: Shapes, w:number,d:number,h:number, tone:number, seed:number, night:boolean) {
  const front = d/2, roof = night ? 0x453776 : 0xbc6b6c
  s.box(tone,0,h/2,0,w-.019,h,d-.02)
  s.box(ink,0,.095,0,w,.19,d)
  s.box(roof,0,h-.07,0,w+.055,.14,d+.04)
  s.box(cream,0,h+.055,0,w+.083,.116,d+.056)
  s.box(tone,0,h+.123,0,w-.259,.044,d-.259)
  s.box(roof,w*.185,h+.263,-d*.16,.456,.292,.451)
  s.box(cream,w*.185,h+.404,-d*.16,.51,.082,.506)
  const windows = Math.max(1, Math.floor(w/1.13))
  for (let i = 0; i < windows; i++) {
    const x = w*((i+.5)/windows-.5)
    for (let j = 0; j < h-1.63; j+=.93) {
      const y = 1.68+j
      s.box(ink,x,y,front,.603,.58,.061)
      s.box((seed+i+j*100)%3 < 1 ? 0x2e4d72 : 0xffc658,x,y,front+.045,.491,.467,.045)
      s.box(ink,x,y,front+.081,.041,.484,.022)
      s.box(cream,x,y-.286,front+.055,.74,.069,.157)
      if ((i+seed)%3===0) {
        s.box(0x14454c,x,y-.192,front+.137,.53,.148,.161)
        s.box(0x359b75,x,y-.146,front+.161,.479,.146,.156)
        s.box(0xff6e73,x+.092,y-.078,front+.181,.138,.119,.118)
      }
    }
    s.box(ink,x,.569,front,.769,1.093,.05)
    s.box(0x436480,x,.606,front+.027,.633,.878,.044)
    s.box(0xecaa64,x,.847,front+.067,.561,.229,.044)
    s.box(ink,x,.61,front+.058,.048,.869,.043)
  }
  if (w>2.5) {
    s.box(roof,-.294*w,h+.239,0,.862,.224,.571)
    for (let i=0;i<5;i++) s.box(ink,-.294*w+(i-2)*.139,h+.348,0,.058,.047,.466)
    for (const side of [-1,1]) s.box(cream,-.294*w+.395*side,h+.355,0,.056,.073,.572)
  }
  const color = awning[seed%awning.length]
  const stripes = Math.max(3, Math.round(w/.3))
  for (let i=0; i<stripes; i++) {
    // "A striped awning" is a rider clue in the Bazaar, so its other shops use plain cloth.
    const x = w*((i+.5)/stripes-.5), c = i%2 || night ? color : cream
    s.box(c,x,1.195,front+.211,w/stripes,.087,.477,.267)
    s.box(c,x,1.085,front+.441,w/stripes,.13,.07)
  }
  if (seed%3 === 0 && w>2) {
    s.box(ink,0,h-.37,front+.16,w-.38,.038,.027)
    for (let i=0;i<4;i++) {
      s.box([mint,cream,orange,0x677ceb][i],(i-1.5)*.411,h-.55,front+.177,.318,.403,.034,0,0,.075*(i-2))
    }
  }
}

function market(s:Shapes, w:number,d:number, seed:number) {
  const color = [0xc84870,0x1c978f,0xb2304f,0x51308d,0xd25132][seed%5]
  s.box(0x35254c,0,.332,0,w-.02,.664,d-.02)
  s.box(0xf5a05a,0,.675,0,w,.069,d)
  for (const side of [-1,1]) {
    s.box(0xffce73, .418*w*side,.936,d*.38,.084,1.87,.084)
    s.box(0x502b55, .418*w*side,1.364,d*.51,.022,.41,.022)
    s.drum(sun,.418*w*side,1.148,d*.51,.181,.251)
    s.drum(orange,.418*w*side,1.148,d*.51,.207,.163)
  }
  s.box(0x783450,0,.974,-d*.27,w-.06,.623,.11)
  s.box(0x64336e,0,1.471,0,w-.025,.062,d-.017)
  for(let i=-1;i<=1;i++) {
    const x = w*i*.285
    s.box(0xa8563d,x,.764,d*.31,w*.274,.182,d*.22)
    s.box(0x532144,x,.865,d*.31,w*.238,.023,d*.171)
    for (let j=0;j<3;j++) s.drum([0xa14078,0x65cd66,sun,orange][(seed+i+6)%4],
      x+(j-1)*w*.073,.91,d*.31,.171,j===1 ? .23 : .148)
  }
  const n = Math.max(3,Math.round(w/.35))
  for (let i=0;i<n;i++) {
    const x = w*((i+.5)/n-.5), tint = color
    s.box(tint,x,1.682,0,w/n,.212,d+.136,.045)
    s.box(tint,x,1.502,d/2+.082,w/n,.193,.058)
    s.box(0x64336e,x,1.8,0,.055,.069,d+.21,.045)
  }
}

function wall(s: Shapes, x:number) {
  s.box(0x96453e,0,.457,0,1,.915,.753)
  for (let row = 0; row < 4; row++) {
    const tint = [0xe76c4a,0xd05f48,0xaa5048,0xf58451][(x+row)%4]
    if (row%2) s.box(tint,0,.13+.216*row,0,.972,.193,.786)
    else for (const dx of [-.25,.25]) s.box(tint,dx,.13+.216*row,0,.477,.193,.786)
  }
  s.box(0xffcf92,0,.963,0,1,.125,.894)
  if (x%4 === 3 || x === 33) {
    s.box(0xb44c43,0,.512,0,.344,1.031,.916)
    s.box(cream,0,1.109,0,.417,.163,.963)
  }
}

// Rail beds and bridges come directly from the same blocked cells that
// govern sight and walking. A carriage is never allowed to span a bridge.
function station(parent:Group, map:District) {
  const s = new Shapes()
  const row = map.grid[14]
  for (const run of row.matchAll(/#+/g)) {
    const left = run.index!, length=run[0].length
    for (const z of [12.774,15.224]) {
      for (let x=left; x<left+length; x++) {
        s.box(0x4c394a,x,-1.085,z,.264,.13,2.156)
        for (const dz of [-.565,.565]) s.box(0xbdb5a5,x,-.975,z+dz,1,.119,.12)
      }
      const count = Math.floor(length/5)
      const width = 6*count<length ? 6 : 5
      for (let i=0; i<count; i++) {
        if (i===count-1 && (z<14 ? left>16 : left<16)) continue
        const x=left-.5+width*(i+.5)
        s.box(ink,x,-.752,z,width-.53,.381,1.65)
        s.box(cream,x,-.208,z,width-.16,.87,1.75)
        s.box(orange,x,-.36,z,width-.14,.17,1.778)
        s.box(0x265e86,x,.27,z,width-.14,.161,1.777)
        for (const f of [-.38,-.19,0,.19,.38]) {
          s.box(ink,x+f*width,-.06,z,.785,.397,1.787)
          s.box(0xb8d9d5,x+f*width,.423,z,.657,.151,.753)
        }
      }
    }
  }
  for (let x=1;x<row.length-1;x++) {
    if (row[x]==='#') {
      for (const z of [11.51,16.49]) {
        s.box(ink,x,.19,z,1,.045,.062)
        s.box(0xe69838,x,.101,z,.072,.273,.074)
        const edge=z<14 ? 11.333 : 16.667
        s.box(sun,x,.009,edge,1,.014,.216)
        for (const dx of [-.349,0,.349]) s.box(ink,x+dx,.016,edge,.143,.011,.271,0,.69)
      }
    }
    if (row[x]!=='.' || row[x-1]!=='#' || row[x+1]!=='#') continue
    for (const side of [-.465,.465]) {
      s.box(ink,x+side,.254,14,.09,.084,5.01)
      for (let z=12;z<=16;z++) s.box(orange,x+side,.107,z,.117,.369,.132)
      s.box(ink,x+side,-.602,14,.086,1.182,5)
    }
    for (let i=0;i<14;i++) s.box(0xa65549,x,.012,11.691+i*.36,.879,.01,.038)
  }
  s.mesh(parent)
}

// Distant roof terraces beyond the sealed grid keep edge spawns in town.
// Their tops stay below the pavements and contain no interactive landmarks.
function outskirts(root: Group, theme:number){
  const s=new Shapes()
  for(let j=-3;j<10;j++)for(let i=-3;i<13;i++){
    if(i>=0 && i<10 && j>=0 && j<7)continue
    const seed=(i+3)*31+(j+3)*47
    const x=i*4+1.5,z=j*4+1.5
    const y=-.22-(seed%4)*.35
    s.box(walls[theme][seed%5],x,y-2.8,z,3.81,5.6,3.81)
    s.box(theme===1?0x463665:0xae6d71,x,y+.04,z,3.9,.1,3.9)
    s.box(theme===1?0x7d6199:0xf4ac8c,x,y+.095,z,3.48,.05,3.48)
    if(seed%3) s.box(ink,x+(seed%2?.65:-.85),y+.18,z-.45,.56,.27,.91)
  }
  return s.mesh(root)
}

type Fold = { object: Object3D; x:number; z:number; min:number; streetEdge:boolean }

export function district(map: District) {
  const root = new Group(), folds: Fold[] = []
  const railway=map.grid.filter(row => row.includes('#')).length>2
  const theme = railway ? 2 : ['bazaar','gen-paper','gen-silk','gen-switch'].includes(map.id) ? 1 : 0
  const seedShift = map.id.startsWith('gen-') ? [...map.id].reduce((sum,c) => sum+c.charCodeAt(0),0) : 0
  ground(root,map,theme)
  street(root,map)
  if (railway) station(root,map)

  // Cut each solid run into lots. Keep the true grid footprint when a facade
  // drops under the camera, so the player can still see where the wall is.
  const solid = map.grid.map(row => [...row].map(c => c === 'X'))
  // Recess shop fronts on generated maps. Their sign tiles are building
  // cells, so an unbroken facade would swallow the actual clue.
  const plinths = new Shapes()
  let recessed = false
  for (const {x,y:z} of map.signs) {
    if (!solid[z][x]) continue
    for (const dx of [-1,0,1]) if (solid[z][x+dx]) {
      solid[z][x+dx]=false
      plinths.box(ink,x+dx,-.38,z,1,1.12,1)
      plinths.box(cream,x+dx,.183,z,1,.07,1)
    }
    recessed=true
  }
  if (recessed) plinths.mesh(root)
  const open = (x:number,z:number) => '.='.includes(map.grid[z]?.[x] ?? 'X')
  for (let z=0; z<map.grid.length; z++) for (let x=0; x<map.grid[z].length; x++) {
    if (map.grid[z][x] === '#' && !railway) {
      const s = new Shapes()
      wall(s,x)
      folds.push({object:s.mesh(root,x,0,z),x,z,min:.35,streetEdge:true})
    }
    if (!solid[z][x]) continue
    const seed = x*17 + z*13 + seedShift
    let width=1, depth=1
    while (width<3+seed%2 && solid[z][x+width]) width++
    while (depth<3 && solid[z+depth]?.slice(x,x+width).every(Boolean)) depth++
    for (let i=0;i<depth;i++) solid[z+i].fill(false,x,x+width)
    const cx=x+(width-1)/2, cz=z+(depth-1)/2
    const adjacent = [open(Math.round(cx),z+depth),open(x+width,Math.round(cz)),
      open(Math.round(cx),z-1),open(x-1,Math.round(cz))]
    const side = adjacent[0] ? 0 : adjacent[2] ? 2 : adjacent[1] ? 1 : adjacent[3] ? 3 : 0
    const w=side%2 ? depth : width, d=side%2 ? width : depth
    const s = new Shapes()
    if (theme===1 && x>=8 && x<=32 && z>=9 && z<=19) market(s,w,d,seed)
    else {
      const h = 2.32 + seed%3*.93
      apartment(s,w,d,h,walls[theme][seed%5],seed,theme===1)
    }
    folds.push({object:s.mesh(root,cx,0,cz,side*Math.PI/2),x:cx,z:cz,min:.06,streetEdge:adjacent.some(Boolean)})
  }
  const signs = map.signs.map(sign => landmark(root,sign,map.id))
  return { root, folds, signs, skyline:outskirts(root,theme) }
}
