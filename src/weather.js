/* Weather that falls around wherever the camera looks: rain streaks with splash rings for the monsoon,
   snowflakes for winter, tumbling leaves in autumn and petals in spring. All motion is in the shaders:
   each particle has a fixed seed and its position is a function of time, wrapped into a box around the view. */
import * as THREE from 'three';

const SIZE = 70, HEIGHT = 30;
/* position from a 0..1 seed, wrapped into a SIZE box centred on uC so the weather follows the view */
const WRAP = `vec2 wrapXZ(vec2 s){return uC.xz+(fract((s*${SIZE}.-uC.xz)/${SIZE}.)-.5)*${SIZE}.;}`;

function seeds(n, per) {
  const a = new Float32Array(n * per * 4);
  for (let i = 0; i < n; i++) { const s = [Math.random(), Math.random(), Math.random(), Math.random()]; for (let k = 0; k < per; k++) a.set(s, (i * per + k) * 4); }
  return a;
}

export function createWeather(scene) {
  const uT = { value: 0 }, uC = { value: new THREE.Vector3() }, uPR = { value: 1 };
  const uRain = { value: 0 }, uSnow = { value: 0 }, uFall = { value: 0 }, uPet = { value: 0 };
  const shared = { uT, uC, uPR };
  const objs = [];
  const add = (o) => { o.frustumCulled = false; o.renderOrder = 5; scene.add(o); objs.push(o); return o; };

  /* rain: one thin quad per drop, turned to face the camera, so a drop near the lens is a clear streak
     and a far one a fine line (never thinner than about a pixel) */
  {
    const n = 3000, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = n; g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds(n, 1), 4));
    add(new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...shared, uA: uRain },
      vertexShader: `attribute vec4 aSeed;uniform float uT,uA;uniform vec3 uC;varying float vA,vX;${WRAP}
void main(){vec3 d=normalize(vec3(.16,-1.,.06));float sp=20.+aSeed.w*8.;
vec2 w=wrapXZ(aSeed.xz);vec3 p=vec3(w.x,mod(aSeed.y*${HEIGHT}.-uT*sp,${HEIGHT}.),w.y);p.xz+=d.xz*(${HEIGHT}.-p.y)*.2;
float len=.55+aSeed.w*.4,dist=length(p-cameraPosition);p-=d*position.y*len;
vec3 side=normalize(cross(d,p-cameraPosition));p+=side*position.x*max(.009,dist*.0008);vX=position.x;
vA=uA*(.6-.45*position.y)*smoothstep(0.,1.2,p.y)*smoothstep(1.5,4.,dist);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'varying float vA,vX;void main(){float a=vA*(1.-vX*vX);if(a<.003)discard;gl_FragColor=vec4(.4,.48,.58,a);}',
    })));
  }
  /* splashes: flat rings on the ground that open and fade, landing somewhere new every cycle */
  {
    const n = 500, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    g.instanceCount = n; g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds(n, 1), 4));
    add(new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...shared, uA: uRain },
      vertexShader: `attribute vec4 aSeed;uniform float uT,uA;uniform vec3 uC;varying vec2 vUv;varying float vP,vA;${WRAP}
void main(){float c=uT*1.6+aSeed.z*10.,cy=floor(c);vP=fract(c);vUv=uv;
vec2 s=fract(aSeed.xy+cy*vec2(.3719,.7137));vec2 w=wrapXZ(s);vec3 p=vec3(w.x,.16,w.y)+position*(.06+vP*.3);
vA=uA*(1.-vP);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 vUv;varying float vP,vA;void main(){float d=length(vUv-.5)*2.;float r=smoothstep(.62,.8,d)*(1.-smoothstep(.85,1.,d));
if(r*vA<.004)discard;gl_FragColor=vec4(.5,.57,.65,r*vA*.55);}`,
    })));
  }
  /* points that drift down: snow (soft discs with a faint edge so they read on white) or leaves and petals */
  const points = (n, uA, vs, fs) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seeds(n, 1), 4));
    add(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, uA, uPet }, vertexShader: vs, fragmentShader: fs })));
  };
  points(3200, uSnow,
    `attribute vec4 aSeed;uniform float uT,uA,uPR;uniform vec3 uC;varying float vA;${WRAP}
void main(){vec2 w=wrapXZ(aSeed.xz);vec3 p=vec3(w.x,mod(aSeed.y*${HEIGHT}.-uT*(.9+aSeed.w*.7),${HEIGHT}.),w.y);
p.x+=sin(uT*.7+aSeed.w*30.)*.7;p.z+=cos(uT*.5+aSeed.x*30.)*.5;vec4 mv=viewMatrix*vec4(p,1.);
gl_PointSize=(2.5+aSeed.w*3.5)*uPR*clamp(40./-mv.z,.4,3.);vA=uA*smoothstep(0.,1.,p.y);gl_Position=projectionMatrix*mv;}`,
    `varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5||vA<.003)discard;
gl_FragColor=vec4(mix(vec3(.72,.78,.86),vec3(1.),smoothstep(.48,.22,d)),vA*smoothstep(.5,.36,d));}`);
  points(420, uFall,
    `attribute vec4 aSeed;uniform float uT,uA,uPR,uPet;uniform vec3 uC;varying float vA,vR;varying vec3 vCol;${WRAP}
void main(){float sp=.7+aSeed.w*.6;vec2 w=wrapXZ(aSeed.xz);vec3 p=vec3(w.x,mod(aSeed.y*18.-uT*sp,18.),w.y);
p.x+=sin(uT*1.1+aSeed.w*20.)*1.2;p.z+=sin(uT*.8+aSeed.x*20.)*.8+uT*.25;p.xz=wrapXZ(p.xz/${SIZE}.);
vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=(9.+aSeed.w*7.)*uPR*clamp(40./-mv.z,.4,3.);
vR=uT*(1.5+aSeed.x*2.)+aSeed.y*20.;float h=fract(aSeed.w*7.3);
vec3 au=h<.4?vec3(.86,.42,.12):h<.75?vec3(.9,.66,.18):vec3(.7,.2,.12);vec3 pe=h<.5?vec3(.97,.78,.84):vec3(1.,.93,.95);
vCol=mix(au,pe,uPet);vA=uA*smoothstep(0.,.6,p.y);gl_Position=projectionMatrix*mv;}`,
    `varying float vA,vR;varying vec3 vCol;void main(){vec2 q=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);q=mat2(c,s,-s,c)*q;
float sq=abs(sin(vR*.7));q.x/=max(.25,sq);float l=length(vec2(q.x*2.4,q.y*1.25));if(l>.5||vA<.003)discard;
gl_FragColor=vec4(vCol*(.85+.3*q.y),vA);}`);

  return {
    /* rain, snow, fall: 0..1 strength of each; petals: 0 autumn leaves, 1 spring petals */
    update(dt, centre, s) {
      uT.value += dt; uC.value.copy(centre);
      uRain.value = s.rain; uSnow.value = s.snow; uFall.value = s.fall; uPet.value = s.petals;
      for (const o of objs) o.visible = (o.material.uniforms.uA.value > 0.004);
    },
    setPixelRatio(pr) { uPR.value = pr; },
    dispose() { for (const o of objs) { scene.remove(o); o.geometry.dispose(); o.material.dispose(); } },
  };
}
