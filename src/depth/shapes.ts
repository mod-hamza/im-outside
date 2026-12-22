import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute,
  IcosahedronGeometry, Matrix3, Matrix4, Mesh, ShaderMaterial, Object3D,
  Quaternion, TorusGeometry, Vector3, UniformsLib, UniformsUtils, type Material,
} from 'three'

export const ink = 0x252549, cream = 0xffedc2, orange = 0xff683d, sun = 0xffbe28, mint = 0x56eab0
export const tau = Math.PI * 2
const cube = new BoxGeometry()
const tube = new CylinderGeometry(.5, .5, 1, 12)
const tip = new CylinderGeometry(.04, .5, 1, 10)
const round = new IcosahedronGeometry(.5, 1)
const hoop = new TorusGeometry(.445, .055, 5, 16)
const point = new Vector3(), normal = new Vector3(), color = new Color()
const transform = new Matrix4(), normals = new Matrix3()
const angles = new Euler(), turn = new Quaternion(), size = new Vector3()
// One warm key light and a cool fill. Bake their response per vertex instead
// of running a lighting and gamma pass on every pixel of the phone display.
export const paint = new ShaderMaterial({
  vertexColors:true, fog:true,
  uniforms: UniformsUtils.merge([UniformsLib.fog,{fade:{value:1}}]),
  vertexShader: `
    uniform vec3 fogColor;
    uniform float fogNear, fogFar;
    varying vec3 tint;
    void main() {
      vec4 view = modelViewMatrix * vec4(position,1.);
      vec3 n = normalize(normalMatrix * normal);
      float key = max(0.,dot(n,vec3(-.59,.76,.27)));
      float day = step(fogColor.b,fogColor.r);
      vec3 fill = mix(vec3(.60,.55,.94),vec3(.69,.71,.90),day);
      vec3 diffuse = fill + key * vec3(.49,.38,.12);
      // Make cutaway roofs recede. Keep the actual walkable surface bright.
      float scale = length(modelMatrix[1].xyz);
      float cut = smoothstep(.04,.65,scale);
      vec3 base = sqrt(color);
      vec3 lit = base * diffuse + vec3(.025,.012,.04);
      float lamp = (1.-day)*step(.79,base.r)*step(.45,base.g);
      lit += lamp*vec3(.23,.18,.02);
      lit = mix(lit*vec3(.48,.53,.68),lit,cut);
      tint = mix(lit,sqrt(fogColor),smoothstep(fogNear,fogFar,-view.z));
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: `
    uniform float fade;
    varying vec3 tint;
    void main() { gl_FragColor = vec4(tint, fade); }
  `,
})

// Combine each moving part or city block into one indexed mesh. Geometry is
// assembled once, then the entire part can pivot or fold without new buffers.
export class Shapes {
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private indices: number[] = []

  private add(shape: BufferGeometry, tint: number, x: number, y: number, z: number,
    w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    const start = this.positions.length / 3
    const { position, normal: axis } = shape.attributes
    transform.compose(point.set(x,y,z), turn.setFromEuler(angles.set(rx,ry,rz)), size.set(w,h,d))
    normals.getNormalMatrix(transform)
    color.setHex(tint)
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position,i).applyMatrix4(transform)
      normal.fromBufferAttribute(axis,i).applyNormalMatrix(normals)
      this.positions.push(point.x,point.y,point.z)
      this.normals.push(normal.x,normal.y,normal.z)
      this.colors.push(color.r,color.g,color.b)
    }
    if (shape.index) {
      for (const index of shape.index.array) this.indices.push(start + index)
    } else {
      for (let i = 0; i < position.count; i++) this.indices.push(start + i)
    }
  }

  box(c:number, x:number,y:number,z:number, w:number,h:number,d:number, rx=0,ry=0,rz=0) {
    this.add(cube,c,x,y,z,w,h,d,rx,ry,rz)
  }

  drum(c:number, x:number,y:number,z:number, diameter:number,h:number, rx=0,rz=0) {
    this.add(tube,c,x,y,z,diameter,h,diameter,rx,0,rz)
  }

  cone(c:number, x:number,y:number,z:number, diameter:number,h:number, rx=0,rz=0) {
    this.add(tip,c,x,y,z,diameter,h,diameter,rx,0,rz)
  }

  ball(c:number, x:number,y:number,z:number, w:number,h=w,d=w, rz=0) {
    this.add(round,c,x,y,z,w,h,d,0,0,rz)
  }

  ring(c:number, x:number,y:number,z:number, diameter:number, rx=0,ry=0) {
    this.add(hoop,c,x,y,z,diameter,diameter,diameter,rx,ry)
  }

  mesh(parent: Object3D, x=0,y=0,z=0, yaw=0, material: Material=paint) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions,3))
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals,3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors,3))
    geometry.setIndex(this.indices)
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x,y,z)
    mesh.rotation.y = yaw
    parent.add(mesh)
    return mesh
  }
}
