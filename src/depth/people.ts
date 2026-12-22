import { Group, Mesh, MeshBasicMaterial, CircleGeometry, RingGeometry, type Object3D } from 'three'
import { Shapes, cream, ink, mint, orange, sun, tau } from './shapes'

const skin = 0xd78a62, jade = 0x168578, coral = 0xe34430, peach = 0xffbf8c

function shadow(parent: Object3D, size: number, length: number) {
  const shade = new Mesh(new CircleGeometry(size, 20), new MeshBasicMaterial({
    color: 0x211733, transparent: true, opacity: .43, depthWrite: false,
  }))
  shade.position.set(.025,.033,.045)
  shade.rotation.x = -Math.PI/2
  shade.scale.y = length
  parent.add(shade)
}

function face(s: Shapes, y: number, z: number, helmet: boolean) {
  s.ball(helmet ? ink : mint, 0,y,z, .68,.68,.64)
  s.ball(helmet ? 0x161d38 : jade, 0,y-.015,z+.1, .625,.57,.58)
  s.ball(peach, 0,y-.04,z+.18, .55,.5,.49)
  s.ball(skin, 0,y-.093,z+.425, .07,.055,.04)
  for (const side of [-1,1]) {
    s.ball(ink, .107*side,y-.05,z+.399, .048,.09,.04)
    s.ball(0xec806c, .166*side,y-.105,z+.365, .061,.034,.04)
  }
  if (helmet) {
    s.ball(ink, 0,y+.15,z+.226, .72,.145,.6)
    s.ball(sun, 0,y+.25,z+.205, .17,.145,.095)
    for (const side of [-1,1]) s.drum(orange,.316*side,y,z,.135,.045,0,Math.PI/2)
  } else {
    for (let i = 0; i < 4; i++) s.ball(0x392138, (i-1.5)*.105,y+.118,z+.321, .144,.143,.112)
    s.ball(jade, 0,y-.21,z-.18, .59,.32,.41)
  }
}

export function customer() {
  const root = new Group(), coat = new Shapes()
  shadow(root,.37,.82)
  const halo = new Mesh(new RingGeometry(.39,.428,36),new MeshBasicMaterial({ color: 0x94ffcd }))
  halo.rotation.x = -Math.PI/2
  halo.position.y = .034
  root.add(halo)
  coat.ball(ink, 0,.355,0, .43,.26,.345)
  coat.ball(mint, 0,.59,0, .512,.62,.447)
  coat.drum(jade, 0,.42,0,.46,.07)
  coat.ball(0x31c09c, 0,.526,.172, .33,.17,.135)
  coat.ball(mint, 0,.542,.188, .306,.15,.117)
  face(coat,1.022,0,false)
  for (const side of [-1,1]) {
    coat.box(cream, .064*side,.69,.232, .02,.13,.025)
    coat.ball(sun, .064*side,.62,.232,.046)
  }
  const torso = coat.mesh(root)
  const limbs = [-1,1].map(side => {
    const boots = new Shapes(), sleeve = new Shapes()
    boots.drum(ink, 0,-.146,0,.143,.273)
    boots.ball(0xffad2c, 0,-.255,.056,.212,.15,.313)
    boots.ball(cream, 0,-.214,.085,.223,.104,.206)
    sleeve.ball(0x38cda7, 0,-.127,0, .163,.34,.185)
    sleeve.ball(peach, 0,-.288,.02,.147,.148,.134)
    if (side === 1) {
      sleeve.box(ink,.03,-.24,.099,.146,.233,.049,-.48)
      sleeve.box(0xabfaff,.03,-.236,.119,.112,.173,.049,-.48)
    }
    return { side, foot: boots.mesh(root,.126*side,.34,0), arm: sleeve.mesh(root,.263*side,.743,0) }
  })
  return {
    root,
    stride(distance: number, moving: boolean, ms: number, running=false) {
      const phase = distance*tau*.9
      const sprint = running && moving
      torso.rotation.x = sprint ? .15 : 0
      torso.position.y = ms ? (moving ? (sprint ? .09 : .046)*Math.abs(Math.sin(phase)) : .016*Math.sin(ms/430)) : 0
      for (const {side,foot,arm} of limbs) {
        const swing = moving ? Math.sin(phase)*side : 0
        foot.rotation.x = swing*(sprint ? 1.14 : .78)
        arm.rotation.x = -swing*(sprint ? .91 : .52) - (side > 0 ? .7 : .13)
        arm.rotation.z = side*.14
        arm.position.y = .743 + torso.position.y
      }
    },
  }
}

export function scooter() {
  const root = new Group(), bike = new Shapes(), driver = new Shapes(), parcel = new Shapes()
  shadow(root,.4,1.8)
  for (const wheel of [-1,1]) {
    bike.drum(0x161932, 0,.211,wheel*.441, .422,.155,0,Math.PI/2)
    bike.drum(0xe9e3d0, 0,.211,wheel*.441, .295,.166,0,Math.PI/2)
    bike.drum(ink, 0,.211,wheel*.441, .166,.18,0,Math.PI/2)
  }
  bike.box(ink, 0,.258,-.03, .385,.092,.775)
  bike.ball(orange, 0,.423,-.245, .531,.418,.797)
  bike.ball(ink, 0,.605,-.251, .465,.125,.664)
  bike.ball(coral, 0,.466,.377, .42,.509,.285)
  bike.ball(orange, 0,.387,.465, .31,.143,.478)
  bike.box(ink, 0,.69,.369, .087,.436,.083,-.18)
  bike.box(ink, 0,.85,.33, .693,.056,.072)
  bike.ball(orange, 0,.829,.381, .391,.292,.321)
  bike.drum(cream, 0,.829,.528, .198,.067,Math.PI/2)
  for (const side of [-1,1]) {
    bike.box(ink, .24*side,.964,.328, .021,.216,.023,0,0,-side*.31)
    bike.ball(ink, .286*side,1.074,.328, .159,.1,.064)
    bike.ball(sun, .17*side,.819,.441, .075)
    driver.box(ink, .22*side,.525,.108, .13,.392,.129,-.27)
    driver.ball(cream, .224*side,.352,.172,.17,.134,.248)
    driver.box(0x3a4771, .232*side,.849,.125,.16,.168,.437,.41)
    driver.ball(ink, .261*side,.811,.322,.135)
  }
  driver.ball(0x394462, 0,.832,-.092,.477,.559,.404)
  face(driver,1.313,-.025,true)
  parcel.box(coral, 0,0,0, .53,.514,.432)
  parcel.box(orange, 0,.018,0, .54,.467,.436)
  parcel.box(ink, 0,.182,0, .559,.046,.449)
  parcel.box(orange, 0,.237,0, .563,.072,.453)
  for (const y of [-.083,.043]) parcel.box(cream, 0,y,0, .551,.055,.444)
  bike.mesh(root)
  return { root, driver: driver.mesh(root), bag: parcel.mesh(root,0,.921,-.529) }
}
