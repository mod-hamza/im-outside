import { CanvasTexture, Group, MeshBasicMaterial, Sprite, SpriteMaterial, SRGBColorSpace } from 'three'
import type { District } from '../shared'
import { Shapes, cream, ink, mint, orange, sun, tau, paint } from './shapes'

const red = 0xdc3a3b, jade = 0x158166, sky = 0x58d9ff
const front = Math.PI/2

function board(parent: Group, label: string, y: number, color: string) {
  // A little enamel shop sign. Only authored labels go on the street.
  const panel = document.createElement('canvas')
  panel.width = 512
  panel.height = 112
  const c = panel.getContext('2d')!
  const text = label.toUpperCase()
  c.font = '900 63px system-ui, sans-serif'
  const width = Math.min(panel.width,Math.ceil(c.measureText(text).width)+48)
  const x = (panel.width-width)/2
  c.fillStyle = '#201b35'
  c.beginPath()
  c.roundRect(x,1,width,111,18)
  c.fill()
  c.strokeStyle = color
  c.lineWidth = 5
  c.beginPath()
  c.roundRect(x+7,7,width-14,92,12)
  c.stroke()
  c.fillStyle = '#ffeed3'
  c.textAlign = 'center'
  c.fillText(text,256,76,width-39)
  const map = new CanvasTexture(panel)
  map.colorSpace = SRGBColorSpace
  const sign = new Sprite(new SpriteMaterial({map,transparent:true,depthWrite:false}))
  sign.scale.set(2.7,.59,1)
  sign.position.set(0,y,.12)
  parent.add(sign)
  return sign
}

function stall(s:Shapes, color:number) {
  for (const side of [-1,1]) s.box(ink,.785*side,.713,0,.084,1.432,.091)
  s.box(color,0,.347,0,1.59,.691,.69)
  s.box(cream,0,.69,0,1.728,.079,.792)
  for (let i=-3;i<=3;i++) {
    const cloth = i%2 ? color : cream
    s.box(cloth,i*.274,1.397,0,.275,.105,1.052,.129)
    s.box(cloth,i*.274,1.262,.491,.273,.205,.062)
    s.drum(i%2 ? sun : red,i*.162,.798,.201,.127,.135)
  }
}

function bicycle(s:Shapes) {
  for (const x of [-.426,.426]) {
    s.ring(ink,x,1.366,0,.735)
    s.ring(cream,x,1.366,0,.607)
    for (let i=0;i<4;i++) s.box(cream,x,1.366,0,.611,.022,.021,0,0,i*tau/8)
  }
  s.box(orange,0,1.366,.022,.843,.066,.048)
  s.box(orange,.309,1.643,0,.068,.684,.061,0,0,.354)
  s.box(orange,-.28,1.538,.024,.061,.427,.043,0,0,-.635)
  s.box(orange,.046,1.692,.024,.456,.064,.049)
  s.box(ink,-.18,1.754,0,.32,.073,.134)
}

function tank(s:Shapes) {
  s.drum(sun,0,1.971,0,.934,.912)
  s.drum(0xf39923,0,1.583,0,.99,.111)
  s.drum(0xffdd57,0,2.399,0,.996,.093)
  s.drum(ink,0,2.487,0,.366,.092)
  s.drum(cream,0,2.106,0,.942,.089)
  for (const z of [-.433,.433]) {
    for (const x of [.37,.668]) s.box(ink,x,1.853,z,.048,1.481,.061)
    for (let i=0;i<6;i++) s.box(ink,.517,1.31+.236*i,z,.298,.043,.05)
  }
}

function arch(s:Shapes, color:number) {
  for (const side of [-1,1]) s.box(color,side*.954,.78,-.211,.185,1.568,.194)
  s.box(color,0,1.576,-.211,2.149,.257,.201)
  s.box(cream,0,1.734,-.211,2.258,.075,.277)
}

export function landmark(parent:Group, sign:District['signs'][number], mapId:string) {
  const site = new Group(), s = new Shapes()
  const {icon,x,y:z,label} = sign
  const yaw = mapId==='bazaar' && icon==='laundry' ? -front : x===5 ? front : z>14 ? Math.PI : 0
  const offset = icon==='fish' && mapId==='twin' ? -.97 : mapId.startsWith('gen-') && z>14 ? -.39 : 0
  site.position.set(x+offset,0,z)
  site.rotation.y = yaw
  parent.add(site)
  let height = 2.4, accent = '#ffd559'
  switch (icon) {
    case 'tank':
    case 'fish':
      arch(s,jade)
      stall(s,jade)
      if (icon==='tank') {
        tank(s)
        height=2.792
      } else {
        s.box(0x3877af,0,2.048,0,1.47,.709,.197)
        for (const dx of [-1,1]) {
          s.ball(sky,0,2.054,dx*.109,.799,.452,.097)
          s.cone(sky,.452,2.054,dx*.11,.389,.398,0,front)
          s.ball(ink,-.24,2.09,dx*.167,.088)
        }
        height=2.706
      }
      break
    case 'bread':
      stall(s,red)
      s.ball(0xe67920,0,1.816,0,1.442,.549,.542,.229)
      for (const dx of [-.34,0,.34]) s.box(cream,dx,1.857+dx*.232,.232,.09,.34,.089,0,0,-.428)
      break
    case 'cross':
      s.box(cream,0,.987,0,1.34,1.976,.427)
      s.box(jade,0,1.487,0,1.06,.36,.453)
      s.box(jade,0,1.487,0,.36,1.064,.454)
      accent='#ff7d6c'
      break
    case 'bus':
      s.box(ink,0,.876,0,.086,1.766,.087)
      s.box(0x1879bd,0,1.415,0,1.042,.678,.167)
      s.box(cream,0,1.414,0,.833,.406,.18)
      for (const x of [-.286,0,.286]) s.box(ink,x,1.475,0,.221,.164,.187)
      for (const x of [-.26,.26]) s.drum(ink,x,1.192,0,.164,.198,front)
      height=2.037
      accent='#63e7ff'
      break
    case 'tree':
      s.drum(0x994831,0,.951,0,.231,1.899)
      for (let i=0;i<8;i++) {
        const yaw=i*tau/8
        s.box(i%2 ? mint : jade,Math.sin(yaw)*.456,1.82,Math.cos(yaw)*.456,.316,.104,1.079,.184,yaw)
      }
      for (const x of [-.134,.134]) s.ball(0x8b4932,x,1.59,0,.244)
      break
    case 'clock':
    case 'cart':
      stall(s,red)
      for (const x of [-.651,.651]) s.ring(ink,x,.257,.351,.495)
      s.drum(ink,.326,.986,0,.446,.306)
      s.drum(cream,.326,1.102,0,.504,.075)
      if (icon==='clock') {
        s.drum(ink,0,1.951,0,.941,.227,front)
        s.drum(cream,0,1.951,0,.804,.25,front)
        s.box(ink,0,2.087,0,.069,.334,.291)
        s.box(ink,.093,1.896,0,.25,.069,.282,0,0,-.531)
        height=2.762
      } else height=1.858
      break
    case 'bike':
      s.box(jade,0,.667,0,1.471,.724,.28)
      bicycle(s)
      height=2.235
      break
    case 'laundry':
      s.box(cream,0,.942,0,1.384,1.872,.643)
      s.drum(ink,0,.918,0,1.08,.696,front)
      s.drum(sky,0,.918,0,.814,.739,front)
      s.box(red,.438,1.662,0,.236,.129,.687)
      height=2.223
      break
    case 'bell':
    case 'fan':
      arch(s,0x467bc3)
      if (icon==='bell') {
        s.cone(sun,0,1.056,0,.721,1.107)
        s.drum(0xf88026,0,.611,0,.816,.16)
        s.ball(ink,0,.499,0,.255)
      } else {
        s.ring(ink,0,.959,0,1.214)
        for (let i=0;i<3;i++) {
          const angle=tau*i/3
          s.ball(sky,.301*Math.cos(angle),.959+.301*Math.sin(angle),0,.481,.238,.251,angle)
        }
        s.drum(ink,0,.959,0,.218,.34,front)
      }
      height=2.057
      accent='#73e1ff'
      break
    case 'suitcase':
      s.box(ink,0,1.352,0,.48,.492,.142)
      s.box(red,0,.842,0,1.354,.976,.627)
      for (const side of [-1,1]) {
        s.box(cream,.411*side,.842,0,.155,.992,.653)
        s.ball(ink,.411*side,.247,0,.271)
      }
      height=1.96
      break
    case 'news':
      stall(s,0x456e97)
      for (const side of [-1,1]) for (const x of [-.449,0,.449]) {
        s.box(cream,x,.634,.397*side,.373,.657,.103)
        for (let i=0;i<4;i++) s.box(ink,x,.498+i*.087,.453*side,.295,.051,.032)
      }
      height=1.875
      break
    case 'bridge':
      arch(s,orange)
      for (let i=0;i<4;i++) {
        const angle=i*.179-.264
        s.box(cream,(i-1.5)*.429,.899,0,.065,.957,.064,0,0,angle)
      }
      height=2.037
  }
  const steam = ['clock','cart','tank','fish'].includes(icon) ? [0,1,2].map(() => {
    const puff = new Shapes()
    puff.ball(cream,0,0,0,.155,.193,.154)
    const mist = new MeshBasicMaterial({ color:cream,transparent:true,depthWrite:false })
    return { mesh:puff.mesh(site,0,0,0,0,mist), mist }
  }) : []
  const material = paint.clone()
  material.transparent=true
  s.mesh(site,0,0,0,0,material)
  const badge = board(site,label,height,accent)
  return { site, material, badge, sign, steam }
}
