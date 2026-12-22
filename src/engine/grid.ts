import type { Facing, Point } from '../shared'

export const gap = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y)
export const tileOf = (p:Point):Point => ({x:Math.round(p.x),y:Math.round(p.y)})
export const key = (x:number,y:number) => x+','+y

export function open(grid:string[],x:number,y:number):boolean {
  const cell = grid[y]?.[x]
  return cell === '.' || cell === '='
}

export function heading(from:Point,to:Point):Facing {
  const dx = to.x-from.x, dy = to.y-from.y
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'E' : 'W'
  return dy > 0 ? 'S' : 'N'
}

// Walks every tile the segment touches. Passing exactly through a corner needs both sides open.
// The end tile can be ignored so that a sign painted on a building still reads.
export function clear(grid:string[],a:Point,b:Point,ignoreEnd = false):boolean {
  const end = tileOf(b)
  const free = (x:number,y:number) => (ignoreEnd && x === end.x && y === end.y) || open(grid,x,y)
  let {x,y} = tileOf(a)
  const dx = b.x-a.x, dy = b.y-a.y
  const sx = Math.sign(dx), sy = Math.sign(dy)
  const stepX = sx ? 1/Math.abs(dx) : Infinity, stepY = sy ? 1/Math.abs(dy) : Infinity
  let nextX = sx ? (x+sx*0.5-a.x)/dx : Infinity
  let nextY = sy ? (y+sy*0.5-a.y)/dy : Infinity
  if (!free(x,y)) return false
  while (x !== end.x || y !== end.y) {
    if (Math.min(nextX,nextY) > 1) return free(end.x,end.y)
    if (Math.abs(nextX-nextY) < 1e-9) {
      if (!free(x+sx,y) || !free(x,y+sy)) return false
      x += sx; y += sy; nextX += stepX; nextY += stepY
    } else if (nextX < nextY) { x += sx; nextX += stepX }
    else { y += sy; nextY += stepY }
    if (!free(x,y)) return false
  }
  return true
}

// Breadth-first over four neighbours, so a route can never cut a corner. Includes both ends.
export function route(grid:string[],from:Point,to:Point,known?:Set<string>):Point[] | null {
  const a = tileOf(from), b = tileOf(to)
  const legal = (x:number,y:number) => open(grid,x,y) && (!known || known.has(key(x,y)))
  if (!legal(b.x,b.y) || !open(grid,a.x,a.y)) return null
  const came = new Map<string,Point | null>([[key(b.x,b.y),null]])
  const queue = [b]
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]
    if (at.x === a.x && at.y === a.y) {
      const path:Point[] = []
      for (let p:Point | null = at; p; p = came.get(key(p.x,p.y)) ?? null) path.push({...p})
      return path
    }
    for (const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
      const x = at.x+dx, y = at.y+dy, id = key(x,y)
      if (came.has(id) || !(legal(x,y) || (x === a.x && y === a.y))) continue
      came.set(id,at)
      queue.push({x,y})
    }
  }
  return null
}

// Adds the open tiles the player can see from here, plus their open neighbours.
export function explore(grid:string[],from:Point,radius:number,known:Set<string>):void {
  const c = tileOf(from)
  for (let y = c.y-radius; y <= c.y+radius; y++) for (let x = c.x-radius; x <= c.x+radius; x++) {
    if (!open(grid,x,y) || gap(c,{x,y}) > radius || !clear(grid,c,{x,y})) continue
    known.add(key(x,y))
    for (const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) if (open(grid,x+dx,y+dy)) known.add(key(x+dx,y+dy))
  }
}
