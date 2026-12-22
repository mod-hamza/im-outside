export type Point = { x: number; y: number }
export type Facing = 'N' | 'E' | 'S' | 'W'
export type Slot = 'above' | 'beside' | 'across' | 'sound' | 'facing'
export type Mode = 'quick' | 'daily'
export type Edge = { to: string; sign: string; path: Point[] }
export interface Stop {
  id: string
  at: Point
  pickup: Point
  facing: Facing
  facts: Record<Exclude<Slot, 'facing'>, string>
  edges: Edge[]
}
export interface District {
  id: string
  name: string
  version: number
  grid: string[] // . foot, = road and foot, # opaque wall, X opaque building
  stops: Stop[]
  pin: Point
  par: number
  signs: (Point & { icon: string; label: string })[]
}
export interface Order {
  id: string
  map: District
  spawn: Point
  start: string
  opening: string
}
export interface Run {
  order: Order
  mode: Mode
  player: Point
  rider: Point
  facing: Facing
  stop: string
  target: string | null
  revision: number
  phase: 'ready' | 'playing' | 'won' | 'lost'
  remaining: number
  walked: number
  running?: boolean
  visible: boolean
  trail: Point[]
  scooterTrail: Point[]
  shortest: Point[]
  calls: number
  horns: number
  cooldown: number
  wrongChecks: number
  wrongTurns: number
}
export type Decision = { ask?: Slot; to?: string; action: 'call' | 'hold' | 'honk' | 'clarify' }
export type RadioRequest = { orderId: string; version: number; stop: string; facing: Facing; revision: number; turnId: string; message: string }
export type RadioReply = { turnId: string; revision: number; decision: Decision }
export interface Engine {
  state: Run
  tick(seconds: number, input: Point, run?: boolean): void
  walkTo(point: Point): boolean
  turn(to: string): boolean
  charge(): boolean
  honk(): string
  inspect(): string
}
export type View = { draw(run: Run, ms: number): void; tile(clientX: number, clientY: number): Point }
export type Sound = 'ring' | 'horn' | 'step' | 'bump' | 'win' | 'cold' | 'warn'
