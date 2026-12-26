// Sky, clouds and the light that belongs to each time of day and season.
import * as THREE from 'three';
import { G } from './render.js';

const TIMES = {
  day: {
    sun: [0.42, 0.8, 0.55],
    c: '#fff1dc',
    i: 4.1,
    top: '#2a66b4',
    hor: '#bcd3e4',
    glow: '#fff0d0',
    hemi: 0.72,
    hs: '#dbe6f2',
    hg: '#8b8464',
    env: 0.72,
    exp: 0.74,
    cloud: 0.5,
    star: 0,
    lamp: 0.1,
    pool: 0,
    win: 0,
  },
  gold: {
    sun: [-0.86, 0.3, 0.42],
    c: '#ffb468',
    i: 4.6,
    top: '#3b68a4',
    hor: '#edc8a2',
    glow: '#ff9a45',
    hemi: 0.72,
    hs: '#c3d0ea',
    hg: '#8a6f4e',
    env: 0.72,
    exp: 1,
    cloud: 0.52,
    star: 0,
    lamp: 0.9,
    pool: 0.35,
    win: 0.55,
  },
  night: {
    sun: [-0.45, 0.65, -0.35],
    c: '#9db4e6',
    i: 0.62,
    top: '#0a1530',
    hor: '#263150',
    glow: '#202c4c',
    hemi: 0.62,
    hs: '#6f82b4',
    hg: '#33313a',
    env: 0.5,
    exp: 1.25,
    cloud: 0.4,
    star: 1,
    lamp: 3.4,
    pool: 5.2,
    win: 1.5,
  },
};
const WARM = new THREE.Color('#fff0da'),
  WARM2 = new THREE.Color('#c2ab8c');

const NOISE = `
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

// Uniforms read by the sky, foliage and ground shaders.
export const skyUniforms = (U) =>
  Object.assign(U, {
    uTop: { value: new THREE.Color() },
    uHor: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uCloud: { value: 0.5 },
    uStar: { value: 0 },
    uSunC: { value: new THREE.Color() },
    uSkyC: { value: new THREE.Color() },
    uGndC: { value: new THREE.Color() },
    uFogC: { value: new THREE.Color() },
    uWarm: { value: 0 },
  });

export function skyLight(renderer, scene, U, sun, coarse) {
  // The clouds are ray-marched once into a picture whenever the light changes, then only looked up.
  const pic = new THREE.WebGLRenderTarget(coarse ? 2048 : 4096, coarse ? 512 : 1024, {
    type: THREE.HalfFloatType,
    wrapS: THREE.RepeatWrapping,
    depthBuffer: false,
  });
  const paint = new THREE.ShaderMaterial({
    uniforms: U,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v; uniform vec3 uSun,uTop,uHor,uGlow,uSunC; uniform float uCloud,uStar,uWarm;${NOISE}
float cover(vec2 p){return n3(vec3(p*.55,3.))*.55+n3(vec3(p*1.25,7.))*.3+n3(vec3(p*2.7,1.))*.15;}
float dens(vec3 p,float lo,float hi){float h=(p.y-lo)/(hi-lo); if(h<0.||h>1.) return 0.;
  float c=cover(p.xz*1.7)-(.66-uCloud*.3); if(c<-.02) return 0.;
  float shape=smoothstep(0.,.12,h)*(1.-smoothstep(.25,1.,h-c*2.2));
  float d=c*3.4*shape; vec3 q=p*vec3(9.,11.,9.); d-=(n3(q)*.5+n3(q*2.1+4.)*.27+n3(q*4.3+9.)*.15+n3(q*8.7)*.08)*.8*(.45+h); return clamp(d*2.6,0.,1.);}
void main(){ float az=v.x*6.28318, el=v.y*v.y*1.5708; vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
  float y=d.y, s=max(dot(d,uSun),0.);
  vec3 c=mix(uHor,uTop,1.-pow(1.-y,2.6)); c=mix(c,uTop*.72,smoothstep(.45,1.,y));
  vec2 az2=normalize(d.xz+1e-5); float side=max(dot(az2,normalize(uSun.xz)),0.);
  c+=uGlow*(pow(s,6.)*.22+pow(s,40.)*.35+uWarm*pow(side,3.)*pow(1.-y,7.)*.4);
  float a=0.; vec3 k=vec3(0.);
  if(y>.012){
    float R=90.,lo=1.,hi=1.55,b=R*y,t0=sqrt(b*b+2.*R*lo+lo*lo)-b,t1=sqrt(b*b+2.*R*hi+hi*hi)-b; const int N=${coarse ? 14 : 26};
    float dt=(t1-t0)/float(N),T=1.; vec3 o=vec3(4.3,0.,8.1);
    float cs=dot(d,uSun),ph=.7+.9*pow(max(cs,0.),8.)+.25*cs;
    for(int i=0;i<N;i++){ float t=t0+dt*(float(i)+h3(vec3(gl_FragCoord.xy,1.))*.8); vec3 p=d*t; p.y=length(p+vec3(0.,R,0.))-R; p+=o;
      p.xz*=.62; float q=dens(p,lo,hi); if(q>.004){
        float l=0.; for(int j=1;j<4;j++) l+=dens(p+uSun*.07*float(j),lo,hi);
        float lit=mix(exp(-l*1.1),exp(-l*.25),.35)*(1.-.3*exp(-q*6.)), hh=(p.y-lo)/(hi-lo);
        vec3 col=uSunC*.3*lit*ph+mix(uHor,uTop,.25)*(.62+.45*hh);
        float e=exp(-q*dt*14.); k+=T*(1.-e)*col; T*=e; if(T<.02) break; } }
    a=(1.-T)*smoothstep(.012,.12,y); k*=smoothstep(.012,.12,y);
    // high thin streaks
    vec2 w=d.xz/(y+.18); float ci=n3(vec3(w*vec2(1.1,3.2),2.))*.5+n3(vec3(w*vec2(2.7,7.),5.))*.3+n3(vec3(w*vec2(6.,17.),8.))*.2;
    c+=(uSunC*.1+uHor*.25)*smoothstep(.5,.85,ci)*.4*smoothstep(.03,.25,y);
    k=mix(k,uHor*a,.55*(1.-smoothstep(.02,.3,y)));
    c=c*(1.-a)+k;
  }
  gl_FragColor=vec4(c,a); }`,
  });
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { ...U, tSky: { value: pic.texture } },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d; uniform sampler2D tSky; uniform vec3 uSun,uFogC,uSunC; uniform float uStar;${NOISE}
void main(){ vec3 v=normalize(d); float el=asin(clamp(v.y,0.,1.));
  vec4 t=textureLod(tSky,vec2(atan(v.z,v.x)/6.28318,sqrt(el/1.5708)),0.); vec3 c=mix(uFogC,t.rgb,smoothstep(0.,.055,v.y));
  float s=dot(v,uSun),o=1.-t.a;
  c+=mix(vec3(9.,8.,6.5)*smoothstep(.99985,.99995,s)+vec3(1.,.85,.6)*pow(max(s,0.),900.)*.8,vec3(.85,.9,1.)*(smoothstep(.99990,.99994,s)*1.6+pow(max(s,0.),1500.)*.35),uStar)*o;
  if(uStar>0.&&v.y>.02){vec3 q=v*190.,i=floor(q);float r=h3(i);c+=vec3(.8,.88,1.)*smoothstep(.22,.0,length(fract(q)-.5))*step(.988,r)*(.35+2.2*fract(r*777.))*o*smoothstep(.02,.3,v.y);}
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
}`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 10; // after solid things, so hidden sky costs nothing
  scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x777766, 1),
    room = new THREE.PointLight('#fff3df', 0, 14, 1.2);
  scene.add(hemi, room);
  const pm = new THREE.PMREMGenerator(renderer),
    envS = new THREE.Scene(),
    quad = new THREE.Scene(),
    cam = new THREE.Camera();
  {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paint);
    q.frustumCulled = false;
    quad.add(q);
  }
  let envRT,
    env = 0.72,
    now = TIMES.day,
    snowy = false,
    soft = 1,
    inK = 0;
  const v = new THREE.Color();
  return {
    set(time, season, weather = 'clear') {
      const t = (now = TIMES[time]),
        w = (snowy = season === 'winter'),
        day = time === 'day';
      U.uSun.value.set(...t.sun).normalize();
      if (w && day) U.uSun.value.set(0.55, 0.5, 0.6).normalize();
      const grey = { clear: 0, cloudy: 0.8, wet: w ? 0.45 : 1, fog: 0.9 }[weather],
        fog = weather === 'fog';
      U.uTop.value.set(t.top);
      U.uHor.value.set(t.hor);
      if (w) {
        U.uTop.value.lerp(v.set(day ? '#6d8fb4' : t.hor), day ? 0.55 : 0.15);
        if (day) U.uHor.value.set('#ccd6de');
      }
      if (grey) {
        // under a closed cover the sky is one soft grey
        U.uTop.value.lerp(v.set(time === 'night' ? '#12161f' : day ? '#8b97a3' : '#7d7f8a'), grey);
        U.uHor.value.lerp(v.set(time === 'night' ? '#1f2530' : day ? '#b9c1c8' : '#b5a79c'), grey);
      }
      U.uGlow.value.set(t.glow).multiplyScalar(1 - grey * 0.9);
      U.uCloud.value = w ? 0.78 : season === 'fall' ? t.cloud + 0.06 : t.cloud;
      if (weather === 'clear' && w) U.uCloud.value = 0.5;
      if (grey) U.uCloud.value = 0.95 + grey * 0.5;
      U.uStar.value = t.star * (1 - Math.min(1, grey * 1.2));
      U.uWarm.value = time === 'gold' ? 1 - grey : 0;
      sun.color.set(t.c);
      sun.intensity = t.i * (w ? 0.78 : 1) * (1 - grey * 0.84);
      hemi.color.set(t.hs);
      hemi.groundColor.set(w ? '#b9c0ca' : t.hg);
      env = t.env * (1 + grey * 0.25);
      soft = 1 + grey * 0.35;
      renderer.toneMappingExposure = t.exp * (w && day ? 0.92 : 1);
      U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity);
      // what the environment map adds, for materials and foliage that do not read it
      const e = env * 0.55 * Math.PI;
      const sE = v.copy(U.uTop.value).lerp(U.uHor.value, 0.62).multiplyScalar(e);
      G.wSkyE.value.set(sE.r, sE.g, sE.b);
      U.uSkyC.value.copy(hemi.color).multiplyScalar(t.hemi).add(sE);
      const gE = v.set(w ? '#c4ccd6' : '#6d7050').multiplyScalar(e * (time === 'night' ? 0.04 : 0.55));
      G.wGndE.value.set(gE.r, gE.g, gE.b);
      U.uGndC.value.copy(hemi.groundColor).multiplyScalar(t.hemi).add(gE);
      const f = scene.fog;
      f.color.copy(U.uHor.value).multiplyScalar(time === 'night' ? 0.55 : 0.95);
      U.uFogC.value.copy(f.color);
      f.density = fog ? 0.016 : (w ? 0.0021 : time === 'gold' ? 0.0016 : 0.00135) * (1 + grey * (weather === 'wet' ? 1.6 : 0.3));
      const p = v.set('#ffbf78').multiplyScalar(t.pool);
      G.wLamp.value.set(p.r, p.g, p.b, G.wLamp.value.w);
      const old = renderer.getRenderTarget();
      renderer.setRenderTarget(pic);
      renderer.render(quad, cam);
      renderer.setRenderTarget(old);
      envS.add(sky);
      const o = envRT;
      envRT = pm.fromScene(envS, 0, 0.1, 10);
      scene.add(sky);
      scene.environment = envRT.texture;
      o?.dispose();
      return t;
    },
    // Each frame: ease between outdoor light and the warmer, flatter light of a room (inside = 0 to 1).
    // lamp: [x, y, z, strength], a lantern outside at night
    frame(dt, inside, x, y, z, lamp) {
      inK += (inside - inK) * Math.min(1, dt * 4);
      const night = now === TIMES.night;
      hemi.intensity = now.hemi * soft * (1 + inK * (night ? 3.6 : 1.3));
      hemi.color.set(now.hs).lerp(WARM, inK);
      hemi.groundColor.set(snowy ? '#b9c0ca' : now.hg).lerp(WARM2, inK);
      scene.environmentIntensity = env * (1 - inK * 0.72);
      room.color.set('#fff3df');
      room.intensity = inK * (night ? 9 : 5);
      room.position.set(x, y + 0.75, z);
      if (lamp && night && inK < 0.1) room.color.set('#ffc27a'), (room.intensity = lamp[3]), room.position.set(lamp[0], lamp[1], lamp[2]);
    },
  };
}
