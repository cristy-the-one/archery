import * as T from 'three'

// Draw a small animated flame in the camera plane, anchored to a 3D tip.
// The same silhouette works in the millimetre bow scene and the metre range.
export function createFlame(scene){
  const clock={value:0}, sparks={value:1}
  const flame=new T.Mesh(new T.PlaneGeometry(2.4,2.7).translate(0,.52,0),new T.ShaderMaterial({
    uniforms:{clock,sparks},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float clock, sparks;

      // Positive inside each tongue. Wobbles travel upwards with the heat.
      float tongue(float base, float lean, float width, float height, float phase){
        float y=(p.y+.24)/(height+.24);
        float curve=.15*sin(phase+clock*6.-y*7.)+.08*sin(clock*9.-y*11.);
        float x=p.x-base-lean*y-y*curve;
        float radius=width*sqrt(max(0.,3.4*y))*(1.-y);
        return (radius-abs(x))*(1.-smoothstep(.85,1.,y))-.4*max(0.,y-.94);
      }

      void main(){
        float heat=tongue(.0,-.08,.38,1.14+.15*sin(clock*5.),.5);
        heat=max(heat,tongue(-.15,-.25,.18,.59+.13*sin(clock*7.),2.));
        heat=max(heat,tongue(.16,.19,.19,.74+.16*cos(clock*6.),4.));
        float glow=exp(-3.9*dot(p-vec2(0.,.16),p-vec2(0.,.16)));
        float edge=max(.01,.65*fwidth(heat));
        float body=smoothstep(-edge,edge,heat)*smoothstep(-.26,-.12,p.y);
        vec3 color=mix(vec3(1.,.011,.14),vec3(1.,.16,.007),smoothstep(.025,.065,heat));
        color=mix(color,vec3(1.,.65,.012),smoothstep(.085,.12,heat));
        color=mix(color,vec3(1.,1.,.68),smoothstep(.136,.17,heat));
        color=mix(vec3(1.,.035,.18),color,body);
        float alpha=max(.6*glow,.96*body);
        // Little drifting cinders above and beside the three main flames.
        for(int i=0;i<10;i++){
          float k=float(i);
          float t=fract(clock*(.63+.2*sin(k))+.618*k);
          vec2 pos=vec2((.46+.33*t)*sin(k*4.5+1.)+.07*sin(8.*t+k),.02+t*(1.55+.18*cos(k)));
          vec2 v=(p-pos)*vec2(1.,.55);
          float ember=sparks*sin(t*3.14159)*(1.-smoothstep(.014,.047,length(v)));
          color=mix(color,vec3(1.,.94,.37),ember);
          alpha=max(alpha,ember);
        }
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  }))
  flame.visible=false
  scene.add(flame)
  return function update(position, size, time, reduced, angle=0, depth=1) {
    flame.visible=size>0
    if(!flame.visible)return
    flame.position.copy(position).multiplyScalar(depth)
    flame.rotation.z=angle
    flame.scale.setScalar(size*depth)
    clock.value=reduced ? .7 : time
    sparks.value=reduced?0:1
  }
}
