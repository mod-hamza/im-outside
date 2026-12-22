// A slow renderer can lower only the backing store. Keep CSS pixels, camera
// projection, DOM labels, collision and input timing independent of quality.
export class Resolution {
  private previous=0
  private elapsed=0
  private frames=0
  private fast=0
  private level=0
  get scale(){return [1,.86,.74][this.level]}
  sample(now:number){
    const dt=now-this.previous
    this.previous=now
    if(dt<=0 || dt>200){
      this.frames=this.elapsed=this.fast=0
      return
    }
    this.elapsed+=dt
    this.frames++
    if(this.frames<36 || this.elapsed<1000)return
    const mean=this.elapsed/this.frames
    this.frames=this.elapsed=0
    this.fast=mean<21 ? this.fast+1 : 0
    if(mean>33.5 && this.level<2)this.level++
    // Recover more slowly than we reduce, to avoid repeated canvas allocation.
    if(this.fast>=6 && this.level>0){this.level--;this.fast=0}
  }
}
