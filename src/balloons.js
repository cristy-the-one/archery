import * as T from 'three'

const { sin, cos, PI }=Math
const palettes={
  rainbow:['#ffd69a','#ff805b','#fe3962','#b11366','#ff8294'],
  frost:  ['#c5fffa','#3cf5ff','#00abed','#2f37b9','#74f1ff'],
  sparkle:['#ffd6fc','#ea8dff','#ac46fa','#56119c','#e48fff'],
}
const rainbow=['#ff527a','#ff9d39','#ffea58','#66ee95','#61ebff','#b887ff']
const gold=['#fffdbc','#ffc336','#fff0a0','#ec8332','#ffe16f']

// Coordinates run from -100 to 100. The paint is projected onto both
// hemispheres, so the sheen follows the balloon when it rocks in the breeze.
function paint(draw,size=384){
  const c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d')
  ctx.translate(size/2,size/2)
  ctx.scale(size/200,size/200)
  ctx.lineJoin=ctx.lineCap='round'
  draw(ctx)
  const texture=new T.CanvasTexture(c)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}

function gradient(g,colors){
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}

function star(c,x,y,size,fill){
  c.beginPath()
  for(let i=0;i<10;i++){
    const r=size*(i%2 ? .54 : 1)
    c.lineTo(x+r*sin(i*PI/5),y-r*cos(i*PI/5))
  }
  c.closePath()
  c.fillStyle=fill
  c.fill()
}

function balloonPaint(colors){
  return paint(c=>{
    const gilding=gradient(c.createLinearGradient(0,-84,14,87),gold)
    c.fillStyle=gradient(c.createRadialGradient(-39,-58,1,0,0,102),colors)
    c.fillRect(-101,-101,202,202)
    const ellipse=(x,y,w,h,angle,fill)=>{
      c.fillStyle=fill
      c.beginPath()
      c.ellipse(x,y,w,h,angle,0,2*PI)
      c.fill()
    }
    // Broad curved reflected sky, double glint and a soft lower bounce.
    ellipse(0,-49,71,41,-.09,'#fff6fb40')
    ellipse(-46,-58,24,10,-.62,'#fffeed')
    ellipse(-71,-34,6,8,.35,'#ffffffcd')
    c.fillStyle='#fffded8b'
    c.fill(new Path2D('M82 -25 Q99 13 61 46 Q82 13 82 -25'))
    c.fill(new Path2D('M-86 -3 Q-81 41 -52 47 Q-79 14 -86 -3'))
    const swag=new Path2D('M-99 4 Q-79 60 -49 48 Q-27 79 0 64 Q27 79 49 48 Q79 60 99 4')
    c.lineWidth=7
    c.strokeStyle='#59134199'
    c.stroke(swag)
    c.lineWidth=4
    c.strokeStyle=gilding
    c.stroke(swag)
    for(const sign of [-1,1]){
      star(c,sign*49,47,10,gilding)
      star(c,sign*63,9,10,'#fff6bf')
    }
    star(c,0,67,13,gilding)
    const mystery=new Path2D('M-26 -21 C-23 -56 29 -55 27 -23 C26 -5 -1 -6 -1 15 M-1 40 L-1 41')
    for(const [color,width] of [['#571441b3',31],['#ffcd49',25],['#ffffed',18]]){
      c.strokeStyle=color
      c.lineWidth=width
      c.stroke(mystery)
    }
  })
}

function envelope(){
  const geo=new T.SphereGeometry(1,36,26)
  const {position,uv}=geo.attributes
  for(let i=0; i<position.count; i++){
    const y=position.getY(i)
    const taper=1+.09*y-.19*Math.min(0,y)**2
    const x=position.getX(i)*taper
    position.setXYZ(i,x,y*1.14,position.getZ(i)*taper)
    uv.setXY(i,.5+.5*x,.5+.5*y)
  }
  return geo
}

function makeBalloon(scene,geometry,materials,satin){
  const group=new T.Group()
  const globe=new T.Mesh(geometry,materials.rainbow)
  const knot=new T.Mesh(new T.ConeGeometry(.145,.26,12),new T.MeshStandardMaterial({
    color:0xffbe41,metalness:.27,roughness:.4
  }))
  knot.position.y=-1.18
  const tail=new T.PlaneGeometry(1,1,1,26)
  const positions=tail.attributes.position.setUsage(T.DynamicDrawUsage)
  const ribbon=new T.Mesh(tail,satin)
  ribbon.frustumCulled=false
  group.add(globe,knot,ribbon)
  scene.add(group)
  group.visible=false
  function update({kind,x,y,distance,radius,scale,id},time){
    const t=time+id*3
    group.visible=true
    group.position.set(x,y,-distance)
    // Turn the motif towards the eye, compensating the extra magnification
    // at the edges of a wide view so the painted size matches the hit area.
    const yaw=-Math.atan2(x,distance)
    const pitch=Math.atan2(y,Math.hypot(x,distance))
    group.rotation.set(pitch,yaw,.084*sin(t*2.7),'YXZ')
    group.scale.set(cos(yaw),cos(pitch),.86).multiplyScalar(radius*scale)
    globe.material=materials[kind]
    // A curled streamer twists in the breeze, anchored at the knot.
    for(let i=0;i<positions.count;i++){
      const u=Math.floor(i/2)/26
      const turn=u*12-3.1*t
      const dx=u*(.33*sin(t*1.6-u*3)+.19*cos(turn))
      const w=(i%2?1:-1)*.092*(1-u*.52)
      positions.setXYZ(i,dx+w*cos(turn),-1.23-1.32*u,.12*u*sin(turn)+w*sin(turn))
    }
    positions.needsUpdate=true
  }
  return {group,update}
}

function rewardPaint(kind,c){
  if(kind==='rainbow'){
    c.lineWidth=10
    rainbow.forEach((color,i)=>{
      c.strokeStyle=color
      c.beginPath()
      c.arc(0,34,94-9*i,PI,2*PI)
      c.stroke()
    })
    for(const x of [-69,69]){
      c.fillStyle='#fffef4'
      for(const j of [-1,0,1]){
        c.beginPath()
        c.arc(x+14*j,34+7*Math.abs(j),16,0,PI*2)
        c.fill()
      }
    }
  }else if(kind==='frost'){
    for(let i=0;i<6;i++){
      c.rotate(PI/3)
      const arm=new Path2D('M0 0V-87 M-20 -72 L0 -53 L20 -72 M-27 -20 L0 -36 L27 -20')
      c.strokeStyle='#2199fb'
      c.lineWidth=17
      c.stroke(arm)
      c.lineWidth=10
      c.strokeStyle='#f2ffff'
      c.stroke(arm)
    }
  }else{
    star(c,0,0,99,'#f7921f')
    star(c,0,0,89,gradient(c.createLinearGradient(0,-75,0,92),gold))
    star(c,0,0,58,'#fffcd7')
  }
}

// The two balloon lanes can both pop in one volley. Each has a separate
// fading reward and one batch of tumbling, gravity-driven particles.
function makeBurst(scene,softMap,prizes,flake){
  const group=new T.Group()
  const reward=new T.Sprite(new T.SpriteMaterial({depthWrite:false}))
  const glow=new T.Sprite(new T.SpriteMaterial({
    map:softMap,depthWrite:false,blending:T.AdditiveBlending
  }))
  const sparks=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshBasicMaterial({map:flake,transparent:true,depthWrite:false}),38)
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  sparks.frustumCulled=false
  group.add(glow,reward,sparks)
  scene.add(group)
  group.visible=false
  const stamp=new T.Object3D()
  let age=0
  return {
    group,
    pop(kind,position,radius,reduced){
      age=0
      group.visible=true
      group.position.copy(position)
      group.scale.setScalar(radius)
      reward.material.map=prizes[kind]
      glow.material.color.set(palettes[kind][1])
      const colors=kind==='rainbow'?rainbow:kind==='frost'?['#afffff','#64d8ff','#ffffff']:gold
      sparks.visible=!reduced
      sparks.material.map=kind==='frost'?prizes.frost:flake
      for(let i=0;i<sparks.count;i++)sparks.setColorAt(i,new T.Color(colors[i%colors.length]))
      sparks.instanceColor.needsUpdate=true
    },
    update(dt,reduced){
      if(!group.visible)return
      age+=dt
      if(age>=1){group.visible=false;return}
      const fade=1-T.MathUtils.smoothstep(age,.46,1)
      const size=reduced?1:T.MathUtils.smoothstep(age,0,.16)
      reward.scale.setScalar(size*2.7)
      reward.material.opacity=fade
      reward.position.y=reduced?0:age*.86
      glow.scale.setScalar(4.5)
      glow.material.opacity=fade*.67
      if(reduced)sparks.visible=false
      if(!sparks.visible)return
      for(let i=0;i<sparks.count;i++){
        const a=i*2.4, speed=1+.49*sin(37*i)
        const r=speed*(.6+3.45*(1-Math.exp(-4*age)))
        stamp.position.set(cos(a)*r,sin(a)*r+2.6*age-4.9*age*age,.46*cos(i))
        stamp.scale.setScalar((.32+.18*sin(i*2))*fade)
        stamp.rotation.z=a+age*7
        stamp.updateMatrix()
        sparks.setMatrixAt(i,stamp.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
  }
}

export function createBalloons(scene,softMap){
  const geometry=envelope()
  const materials={}, prizes={}
  for(const [kind,colors] of Object.entries(palettes)){
    materials[kind]=new T.MeshBasicMaterial({map:balloonPaint(colors)})
    prizes[kind]=paint(c=>rewardPaint(kind,c),192)
  }
  const flake=paint(c=>star(c,0,0,98,'white'),64)
  const satin=new T.MeshBasicMaterial({side:T.DoubleSide,map:paint(c=>{
    c.fillStyle=gradient(c.createLinearGradient(-100,0,100,0),
      ['#992358','#ffc838','#fffdda','#ffcb5c','#8e224d'])
    c.fillRect(-101,-101,202,202)
  },64)})
  const lanes=Array.from({length:2},()=>makeBalloon(scene,geometry,materials,satin))
  const bursts=Array.from({length:2},()=>makeBurst(scene,softMap,prizes,flake))
  let next=0
  return {
    update({balloons=[],time,dt,reduced}){
      for(const lane of lanes)lane.group.visible=false
      for(const balloon of balloons)lanes[balloon.id].update(balloon,reduced?0:time)
      for(const burst of bursts)burst.update(dt,reduced)
    },
    pop(...args){
      bursts[next].pop(...args)
      next=1-next
    },
    reset(){
      for(const burst of bursts)burst.group.visible=false
      for(const lane of lanes)lane.group.visible=false
    }
  }
}
