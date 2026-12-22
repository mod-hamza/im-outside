import type { Brush } from './pixels'

const ink='201b36', gold='ffdf77'

function skyline({box,line,random,glow}: Brush) {
  const sky=['7955b9','9665c3','b373c7','c97cc3','e88fbc','ff9da6','ffba8c','ffce86']
  sky.forEach((color,i)=>box(color,0,i*12,480,150))
  glow(221,55,115,'ff948da0')
  for(let i=0;i<32;i++) {
    const x=random(480),y=10+random(66)
    box('ffacbc',x-13,y,24+random(42),2)
    box('ff9ebc',x-2,y-2,23,2)
    box('ff9ebc',x+4,y-4,12,2)
  }
  for(let i=0;i<25;i++) box('ffe4b2',random(480),random(32))
  for(let i=0;i<19;i++) {
    const x=10*i,y=60+random(42)
    box('725589',x,y,18,107)
    box('694c7f',x,y,2,110)
    box('694c7f',x+9,y-7,1,9)
    for(let k=0;k<5;k++) box(random(3)?'ffb67c':'b67c8c',x+4,y+4+k*8,3,4)
  }
  glow(165,57,71,'ff9f7077')
  // Power lines over the alley.
  box('392c55',145,49,4,110)
  for(const y of [54,59]) {
    box('392c55',138,y,19,2)
    line('392c55',1,82,76,105,72,122,68,146,y,166,y+4,188,y+1,203,46)
  }
  for(const [x,y,w] of [[18,38,74],[87,85,35],[116,109,26]]) {
    box('372858',x+w,y+4,8,136)
    box('433467',x,y,w,139)
    box('271f4a',x-3,y-2,w+6,5)
    box('81507b',x-3,y-2,w+6,1)
    box('eda97a',x+w+2,y-2,1,3)
    box('97628c',x+w+6,y+5,1,131)
    for(let k=0;k<2;k++) {
      box('231d41',x+9,y+13+k*30,14,20)
      box('f09761',x+11,y+15+k*30,10,16)
      box('5e4052',x+15,y+15+k*30,2,16)
      box('5e4052',x+11,y+22+k*30,10,2)
    }
  }
  for(const [x,y,size] of [[258,35,35],[156,95,21],[465,28,26]]) {
    line('492e58',4,x,y,x-3,y+18,x+2,y+69)
    for(const side of [-1,1]) for(let j=0;j<4;j++) {
      const w=size*[1,.93,.79,.35][j]
      let previousY=y
      for(let d=0;d<w;d++) {
        const s=d/w
        const h=y+[13,3,-9,-19][j]*s-8*Math.sin(s*Math.PI)
        const color=j===0?'382748':'4a2d58'
        line(color,2,x+(d-1)*side,previousY,x+d*side,h)
        box(color,x+d*side,h,1,2+(d%4===0?0:2+random(4))*(1-s*.4))
        previousY=h
      }
    }
  }
}

function homes(b: Brush) {
  const {box,line,glow,random,oval}=b
  function vine(x:number,y:number,n:number) {
    for(let a=0;a<n;a++) {
      x+=random(3)-1
      box('4c3540',x,y+a,3,4)
      box(['373b40','606039','88923f','dbcc45'][random(4)],x+random(6)-3,y+a,2+random(2),3)
    }
  }
  // Rooftop tank and service ladder.
  line(ink,2,385,47,385,18,387,16,393,16)
  for(let i=0;i<5;i++) box(ink,381,21+i*5,8,1)
  box(ink,400,6,17,7)
  box('ee8b35',402,7,12,4)
  oval(ink,408,16,17,7)
  box(ink,391,16,35,31)
  oval('ffc14b',408,17,15,6)
  box('f99b29',393,17,31,27)
  box('ffbe33',396,14,14,28)
  box('ad512a',418,14,6,31)
  for(const y of [18,25,32]) {
    box('be5427',393,y,31)
    box('ffe182',394,y-1,18)
    box('ffdf70',396,y+1,2,4)
  }
  for(const [x,y,w] of [[184,62,126],[292,40,202]]) {
    box('b65a63',x,y,w,101)
    box('fab278',x,y,7,102)
    box('d98272',x+8,y,w-8,97)
    box('8b4657',x+8,y+55,w,46)
    for(let v=x+13;v<x+w-17;v+=36) {
      box('522e4a',v,y+62,22,25)
      for(const a of [0,9])box('ffab52',v+a+2,y+64,8,21)
      box('754054',v,y+70,21,2)
      glow(v+10,y+74,18,'ffb35281')
    }
    box('934a61',x+8,y+3,w,15)
    box('763b55',x,y+7,w,5)
    box('e99575',x-4,y,w+8,8)
    box('ffd593',x-4,y,w+8,2)
    box('623248',x-4,y-2,w+8,2)
    for(let i=0;i<45;i++) box('b55d60',x+random(w),y+random(69),1+random(4),1+random(2))
    for(let i=0;i<(w>150?4:2);i++) {
      const a=x+18+41*i,k=y+17
      box('f9aa7a',a-2,k-2,31,40)
      box('5c324d',a,k,29,36)
      box('3e223c',a+2,k+2,25,32)
      for(let j=0;j<3;j++) for(let z=0;z<3;z++)
        box(i===1?'296071':z===0?'ffa745':'ffe586',a+5+j*7,k+5+z*10,5,8)
      if(i!==1)glow(a+14,k+18,26,'ff902066')
      box('5f324b',a-2,k+35,32,3)
    }
    for(const ry of [y-12,y+39]) {
      const rail=ry<y?x+3:x+12, width=w-22
      box(ink,rail,ry,width,2)
      for(let k=0;k<width;k+=7) box('263644',rail+k,ry,2,11)
      box('3f7c65',rail,ry+2,width)
      box(ink,rail,ry+10,width,2)
    }
    box('703247',x,y+56,w,7)
    box('fbb077',x-2,y+51,w+2,6)
    box('ffca8b',x-2,y+51,w+2,2)
    for(const a of [x+9,x+w-29]) {
      for(let k=0;k<6;k++)vine(a+random(16),y-4-random(3),8+random(20))
      box('6a2939',a+2,y+43,9,8)
      box('ea6946',a+3,y+43,6,7)
      for(let k=0;k<5;k++)vine(a+random(13),y+36-random(3),5+random(6))
    }
  }
  // Washing line.
  line(ink,1,311,57,339,63,372,66,409,64,449,58)
  for(const [x,y,color,w] of [[326,61,'ef5178',23],[352,65,'ffddac',20],[377,66,'577cb1',16],[400,64,'ff9835',19]] as const) {
    const h=w+2
    box('713552',x,y,w+2,h+1)
    box(color,x+1,y,w,h)
    box('fff3ce66',x+4,y,2,h-2)
    box('441b4655',x+w-4,y,3,h)
    for(let j=0;j<2;j++) {
      box('ffdeb5',x+1,y+h-6+3*j,w,1)
      box(ink,x+2+j*(w-5),y-2,2,4)
    }
    if(w===23) for(let i=0;i<6;i++) oval(gold,x+5+(i%3)*6,y+6+Math.floor(i/3)*7,1)
    if(w===16) for(let i=0;i<3;i++) box('a3cbed',x+1,y+2+i*4,w,1)
  }
  box('704059',255,80,27,19)
  box('efceaf',256,81,24,15)
  oval('776479',264,88,6)
  oval('3c2d49',264,88,4)
  box('776479',272,91,6,1)
  box('776479',272,93,6,1)
}

function paving(b:Brush) {
  const {box,fill,line,random,glow}=b
  box('573766',0,155,480,115)
  fill('774570',160,170,273,167,480,219,480,270,0,270,0,228)
  fill('bc6667',181,219,480,216,480,254,0,254)
  box('9d5865',0,253,480,17)
  glow(312,231,116,'ffbd68bb')
  glow(445,229,87,'ffaf58aa')
  for(let y=0;y<5;y++){
    const k=224+y*9
    box('482b545c',146,k,364,1)
    for(let j=0;j<8;j++) {
      const x=108+53*j+(y%2)*27
      line('5728518a',1,x,k,x+(x-286)/26,k+8)
    }
  }
  for(let i=0;i<1040;i++) {
    const y=167+random(103)
    box(random(2)?'ffd4794d':'32134542',random(480),y,1+random(9),1+random(2))
  }
  // Receding courses in the shaded alley.
  fill('35264b',0,103,184,151,184,177,0,245)
  for(let x=0;x<184;x++) {
    const h=(210-x)*.53
    for(let j=0;j<8;j++) {
      const k=104+x*.26+j*h/8
      box(j===0?'865284':'553564',x,k,1,Math.max(1,h/8-1))
      if(Math.round(65*Math.log(225-x)+j*7)%17===0)box('382549',x,k,1,h/8)
    }
  }
  box('603346',174,128,306,95)
  box('ee8762',178,130,302,88)
  box('a54c59',178,210,302,8)
  box('ffb077',177,127,303,4)
  for(let i=0;i<174;i++)box('b9525555',179+random(301),137+random(80),random(5),random(5))
  box('774053',176,219,304,6)
  box('ffba7a',176,218,304,3)
  for(let i=0;i<16;i++)box('994451',176+i*20,218,1,5)
}

function gate({box,fill,line,oval,glow}:Brush,x:number) {
  const w=94
  box(ink,x,128,w,91)
  for(let i=0;i<10;i++) {
    const a=x+2+9*i
    box('184544',a,130,8,87)
    box('225f52',a+1,133,7,78)
    box('327053',a+1,135,1,76)
    box('123335',a+7,130,1,86)
    line(ink,2,a+3,119,a+3,130)
    fill('132a35',a,120,a+3,113,a+6,120)
    box('529363',a+3,116,1,3)
  }
  for(const y of [129,174,213]){
    box('102736',x,y,w,4)
    box('306f52',x+1,y,w-2,2)
    box('7c9951',x+1,y,w-2)
  }
  for(let i=0;i<12;i++){
    const a=x+1+i*8
    line('163033',1,a,125,a+4,121,a+8,125,a+4,129,a,125)
    box('8eac62',a+3,124,2,2)
  }
  for(let i=0;i<w;i++) {
    const h=119-Math.sin(i*Math.PI/w)*6
    box('102936',x+i,h,1,4)
    box('4a9461',x+i,h+1)
  }
  box(ink,x+44,112,6,106)
  box('336752',x+45,114,3,102)
  box('ffdb69',x+41,175,5,1)
  box('b7ac5c',x+41,176,1,4)
  // Enamel number mounted on the inner door.
  const n=x+(x<300?62:11)
  box('112633',n-4,132,30,31)
  box('ca874f',n-3,132,28,29)
  box('18423f',n-2,133,26,27)
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)box(gold,n-1+i*23,134+j*24)
  const two=['011110','110011','000011','000110','001100','011000','111111']
  two.forEach((row,j)=>[...row].forEach((bit,i)=>{
    if(bit==='1') box('ffe6ae',n+2+i*3,136+j*3,3,3)
  }))
  const s=x+(x<300?-14:108)
  box('783749',s-12,114,24,106)
  box('eb8362',s-10,117,19,99)
  box('ffab75',s-10,117,2,99)
  box('623049',s-14,109,28,9)
  box('ffab76',s-13,110,26,5)
  box('ffda8b',s-13,110,26)
  box('572340',s-7,154,14,18)
  box('ae4a42',s-6,155,12,15)
  box('592339',s-5,157,10,2)
  box('ffd586',s-3,162,6,3)
  fill('ffd54765',s-4,132,s+4,132,s+18,150,s-16,150)
  glow(s,135,21,'ffb73db5')
  oval('fffaca',s,133,4)
  line(ink,2,s-6,129,s-6,124,s-3,121,s,123,s,127)
  fill(ink,s-9,132,s-2,126,s+2,126,s+9,132)
  box('fd9c3d',s-8,131,16)
}

function wall({box,fill,random}:Brush) {
  fill(ink,299,115,323,96,343,96,343,239,323,239,299,219)
  for(let x=301;x<324;x++) {
    const t=(x-301)/23
    box('94424b',x,117-t*18,1,100+t*38)
    for(let k=0;k<17;k++){
      const h=(100+t*38)/17
      const y=118-t*18+h*k
      box((x+k*6)%12?'e67954':'9a3842',x,y,1,h-1)
      box('ffb567',x,y)
    }
  }
  box('6f3047',324,98,17,139)
  for(let k=0;k<17;k++){
    const y=100+k*8
    box('aa4150',325,y,16,7)
    box('ce5650',325,y,15,5)
    box('f39060',325,y,14,1)
    box('77304b',329+(k%2)*7,y,1,7)
    box('9b3a47',327+random(10),y+3,2,1)
  }
  box('ffbb74',323,98,1,138)
}

function plants({box,oval,line,random,glow}:Brush) {
  function leaves(x:number,y:number,n:number,flower:boolean,shade=false) {
    for(let i=0;i<n;i++){
      const a=x+random(21)-10,b=y+random(18)-9
      const colors=shade?['1a1d3f','272657','273962']:['263640','3b5537','6c8032','bfd039']
      const index=random(colors.length)
      box(colors[index],a,b,random(4)+2,4)
      box(colors[0],a-1,b+4,3,2)
      if(flower&&random(7)===0){
        oval('e73b61',a,b,3,2)
        box('ff7390',a-2,b-2,3,2)
        box('ffd46a',a,b)
      }
    }
  }
  for(const [x,y] of [[193,218],[310,227],[469,218]]) {
    oval('73344a',x+2,y,13,2)
    box('5b2a39',x-9,y-18,18,19)
    box('e86944',x-7,y-15,12,14)
    box('ab3841',x+2,y-15,5,14)
    box(ink,x-11,y-19,22,6)
    box('ff8c4c',x-10,y-18,20,3)
    for(let i=0;i<7;i++)line('354833',2,x,y-18,x+random(18)-9,y-35)
    leaves(x,y-35,34,false)
    leaves(x,y-27,30,false)
  }
  for(let i=0;i<5;i++) leaves(178+random(13),105+i*3,50,true)
  leaves(472,119,58,true)
  // Deep foreground forms a frame for the controls on the left.
  for(let i=0;i<5;i++) leaves(87+i*18,108+i*4,65,false,true)
  line('161934',22,-5,202,3,87,21,59,84,17,136,2)
  line('44305b',6,10,135,15,95,38,62,118,5)
  line('161934',9,20,62,48,12,80,-3)
  line('151732',5,78,17,110,37,146,35)
  for(let i=0;i<6;i++) leaves(96+i*10,31+i%2*5,26,false,true)
  line('151732',4,189,6,193,19,204,29)
  for(let i=0;i<3;i++) leaves(187+i*9,21+i*4,39,false,true)
  for(let i=0;i<122;i++) {
    const x=random(222)
    const y=random(80/(1+x*.017))
    oval('171936',x,y,13,11)
    leaves(x,y-6,14,false,true)
  }
  for(let i=0;i<23;i++)leaves(random(100),253+random(23),36,false,true)
  for(let i=0;i<6;i++)leaves(random(40),209+random(47),48,true,true)
  glow(45,125,182,'10132bd2')
  // Leaves against the frame and creeping over the kerb.
  function frond(x:number,y:number,d:number,height:number,color:string) {
    for(let k=0;k<Math.abs(d);k++){
      const t=k/Math.abs(d)
      const h=Math.sin(t*2.5)*height
      const f=Math.sin(t*Math.PI)*Math.abs(d)/3
      const px=x+k*Math.sign(d)
      box('131c32',px,y-h,1,f+2)
      box(color,px,y-h,1,f*(k%6===5?.5:.87))
      box('6a966d',px,y-h,1,1)
    }
  }
  for(let i=0;i<4;i++) {
    const x=11+i*17,y=210+i*20
    frond(x,y,36-i*2,25,'304a51')
    frond(x,y,-27,38,'254353')
    frond(x,y,28,11,'2a4358')
  }
  for(const [x,y] of [[23,216],[53,237]]) {
    for(let i=0;i<5;i++) oval(i%2?'fa5a66':'de395f',x+Math.cos(1.25*i)*4,y+Math.sin(1.25*i)*4,3)
    oval('ffd36a',x,y,2)
  }
  for(const [x,y] of [[202,216],[308,222],[318,233],[338,237],[173,216],[462,215]]) {
    for(let i=0;i<18;i++) box(['39412e','a08029','efd552'][random(3)],x+random(11)-5,y+random(7)-4,2,2)
  }
}

export function street(b:Brush) {
  skyline(b)
  homes(b)
  paving(b)
  gate(b,209)
  gate(b,342)
  wall(b)
  plants(b)
  // Blue-hour key light, with the hottest highlights reserved for the subjects.
  b.box('23083b32',0,0,480,270)
  b.c.globalCompositeOperation='lighter'
  b.glow(250,66,89,'ff72472f')
  b.glow(382,64,125,'ec3d8840')
  for(const x of [195,450]) {
    b.glow(x,135,24,'ff9f3136')
    b.glow(x,134,8,'ffd13870')
    b.oval('fff5b5',x,134,3,2)
  }
  for(const x of [281,364]) b.glow(x,146,21,'ffb8482d')
  b.glow(326,236,146,'ffae4a26')
  b.c.globalCompositeOperation='source-over'
}
