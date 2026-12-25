import * as THREE from 'three';
THREE.ColorManagement.enabled = false; // colours below are authored as final screen values

const c = (h) => new THREE.Color(h);
const PAL = {
  day:   { light: c('#ffe6cc'), shade: c('#8f7597'), fog: c('#dd9a80'), top: c('#a86f90'), mid: c('#dc9088'), low: c('#f3a870'), cloud: c('#a5737a'), rim: c('#f2b98c'), road: c('#a37a6d'), roadHi: c('#d9a681') },
  night: { light: c('#a98db5'), shade: c('#51436f'), fog: c('#5c3f74'), top: c('#33265a'), mid: c('#4b3470'), low: c('#6d477f'), cloud: c('#412f66'), rim: c('#5d4580'), road: c('#7c5a66'), roadHi: c('#b98374') },
};
export const U = {
  uBend: { value: new THREE.Vector2() }, uNight: { value: 0 }, uDist: { value: 0 }, uSpeed: { value: 0 }, uHeading: { value: 0 },
  uSun: { value: new THREE.Vector3(-0.35, 0.62, 0.45).normalize() },
};
for (const k in PAL.day) U['u_' + k] = { value: PAL.day[k].clone() };
export function setNight(n) {
  U.uNight.value = n;
  for (const k in PAL.day) U['u_' + k].value.lerpColors(PAL.day[k], PAL.night[k], n);
}

const BEND = /* glsl */`
  uniform vec2 uBend;
  vec4 bend(vec4 w){ float d = -w.z; w.x += uBend.x*d*d; w.y += uBend.y*d*d; return w; }`;
const HASH = /* glsl */`
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

// One shader for every solid thing. aFx: 0 matte, 1 glows always, 2 glows at night, 3 building windows, 4 flat (unlit)
export function solid({ bend = 1, fog = 1, sun } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uSun: sun ? { value: sun.clone().normalize() } : U.uSun, uK: { value: new THREE.Vector2(bend, fog) } },
    vertexShader: /* glsl */`
      attribute vec3 color; attribute float aFx;
      #ifdef USE_INSTANCING
        attribute float aSeed;
      #endif
      uniform vec2 uK; varying vec3 vC, vN, vL; varying float vFx, vSeed, vD;
      ${BEND}
      void main(){
        vec4 p = vec4(position,1.); vec3 n = normal; vL = position; vSeed = 0.;
        #ifdef USE_INSTANCING
          vL = position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          p = instanceMatrix*p; n = mat3(instanceMatrix)*n; vSeed = aSeed;
        #endif
        vec4 w = modelMatrix*p; vN = normalize(mat3(modelMatrix)*n);
        if(uK.x > .5) w = bend(w);
        vC = color; vFx = aFx; vD = length(w.xyz-cameraPosition);
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun,u_light,u_shade,u_fog; uniform float uNight; uniform vec2 uK;
      varying vec3 vC, vN, vL; varying float vFx, vSeed, vD;
      ${HASH}
      void main(){
        float l = dot(normalize(vN),uSun);
        float k = smoothstep(-.05,.0,l)*.45 + smoothstep(.45,.5,l)*.55;   // two hard steps
        vec3 col = vC*mix(u_shade,u_light,k);
        if(vFx > 3.5) col = vC*mix(1.,.62,uNight);
        else if(vFx > 2.5){
          if(abs(vN.y) < .5){
            vec2 g = vec2(abs(vN.x)>.5 ? vL.z : vL.x, vL.y)/vec2(3.1,3.9);
            float bands = step(.72,fract(vSeed*7.31));                  // some towers have ribbon windows
            if(bands > .5) g.x *= .16;
            vec2 id = floor(g), f = fract(g), fw = fwidth(g);
            vec2 a = smoothstep(vec2(.2,.3)-fw,vec2(.2,.3)+fw,f)*(1.-smoothstep(vec2(.8,.74)-fw,vec2(.8,.74)+fw,f));
            float on = step(mix(.74,.42,uNight)-bands*.25, h21(id+floor(vSeed*91.)));
            float m = a.x*a.y*(1.-smoothstep(.5,1.1,max(fw.x,fw.y)));
            m += (1.-step(.0001,m))*.0;
            vec3 win = mix(col*.72, mix(vec3(1.,.85,.58),vec3(1.,.95,.86),h21(id+7.)), on);
            col = mix(col,win,m);
          }
        }
        else if(vFx > 1.5) col = mix(col, vC*1.12, max(uNight,.25));
        else if(vFx > .5) col = vC;
        float f = (1.-exp(-pow(vD*.0021,1.6)))*uK.y;
        gl_FragColor = vec4(mix(col,u_fog,f*(vFx>.5&&vFx<2.5?.45:1.)),1.);
      }`,
  });
}

export const LANE = 3.6, LANES = 4, WALL = 9.4;
export function roadMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec2 vP; varying float vD; ${BEND}
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xz; w = bend(w); vD = length(w.xyz-cameraPosition); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 u_road,u_roadHi,u_fog,u_shade; uniform float uDist,uSpeed,uNight; varying vec2 vP; varying float vD;
      ${HASH}
      float ln(float x,float c,float w){ float f=fwidth(x)*.8; return 1.-smoothstep(w-f,w+f,abs(x-c)); }
      void main(){
        float s = mod(uDist - vP.y, 1536.), x = vP.x, ax = abs(x);
        // painterly streaks pulled along the direction of travel, stronger with speed
        float st = vn(vec2(x*5.,s*.045))*.55 + vn(vec2(x*15.+9.,s*.09))*.45;
        float broad = vn(vec2(x*.9+3.,s*.02));
        float near = 1.-smoothstep(20.,170.,vD), amt = mix(.35,1.,clamp(uSpeed/55.,0.,1.));
        vec3 c = mix(u_road, u_roadHi, smoothstep(.52,.8,st)*.75*amt*mix(.5,1.,near) + broad*.22);
        c = mix(c, u_road*.72, smoothstep(.56,.8,1.-st)*.5*amt*near);
        c = mix(c, u_roadHi*1.08, smoothstep(30.,420.,vD)*.4*(1.-smoothstep(3.,11.,ax)));   // sun glare down the lanes
        float lamp = smoothstep(.55,1.,cos((s+8.)*6.28318/48.)*.5+.5)*uNight;
        c += vec3(.22,.14,.08)*lamp*(1.-smoothstep(4.,11.,ax));                               // street-lamp pools
        float dash = 1.-smoothstep(4.3,4.5,mod(s,12.));
        float mark = (ln(x,-3.6,.075)+ln(x,0.,.075)+ln(x,3.6,.075))*dash + ln(ax,7.35,.08);
        float ox = x+21.;                                                                       // oncoming side
        mark += (ln(ox,-3.6,.075)+ln(ox,0.,.075)+ln(ox,3.6,.075))*dash + ln(abs(ox),7.35,.08);
        c = mix(c, mix(vec3(1.,.93,.86),vec3(.86,.76,.86),uNight), clamp(mark,0.,1.)*.92);
        if(ax > 7.35 && ax < 9.6) c *= .9;
        if(x > 9.6 || x < -30.5) c = u_shade*.55;
        gl_FragColor = vec4(mix(c,u_fog,1.-exp(-pow(vD*.0021,1.6))),1.);
      }`,
  });
}

// Clouds and stars are expensive, so they are painted once into a texture.
export function bakeSky(renderer) {
  const rt = new THREE.WebGLRenderTarget(4096, 1024, { generateMipmaps: false, minFilter: THREE.LinearFilter, depthBuffer: false });
  rt.texture.wrapS = THREE.RepeatWrapping;
  const m = new THREE.ShaderMaterial({
    depthTest: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: /* glsl */`
      varying vec2 v; ${HASH}
      float puff(vec2 p){ vec2 i=floor(p),f=fract(p); float d=1.;           // rounded lobes from cell noise
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=vec2(h21(i+g),h21(i+g+31.7)); d=min(d,length(g+o-f)); } return 1.-d; }
      void main(){
        float az=(v.x-.5)*6.28318530718, el=v.y*1.5707963;
        vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
        vec2 p=d.xz/(d.y+.16)*vec2(2.1,2.5)+vec2(40.);
        p+= (vec2(vn(p*2.),vn(p*2.+17.))-.5)*.16;
        float cover=vn(p*.75)*.6+vn(p*1.7+5.)*.4;
        float n=cover*.60+puff(p*1.35)*.34+puff(p*3.1+9.)*.17;
        n-=.16*exp(-pow(length(vec2(az+.13,(el-.10)*1.6))/.2,2.));                // keep the sun clear
        vec2 q=vec2(az*90.,el*90.); vec2 i=floor(q),f=fract(q)-.5;
        float star=step(.972,h21(i+3.))*smoothstep(.16,.03,length(f-(vec2(h21(i),h21(i+9.))-.5)*.6));
        gl_FragColor=vec4(n,star,puff(p*3.1+9.)*.6+puff(p*1.35)*.4,1.);
      }`,
  });
  const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null);
  m.dispose(); q.geometry.dispose();
  return rt.texture;
}

export function skyMaterial(tex) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, uTex: { value: tex } },
    vertexShader: 'varying vec3 v; void main(){ v=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uTex; uniform vec3 u_top,u_mid,u_low,u_cloud,u_rim,u_shade,u_fog; uniform float uNight,uHeading; varying vec3 v;
      ${HASH}
      void main(){
        vec3 d=normalize(v); float az=atan(d.x,-d.z)+uHeading, el=asin(clamp(d.y,-1.,1.));
        vec3 c=mix(u_low,u_mid,smoothstep(0.,.24,el)); c=mix(c,u_top,smoothstep(.16,.75,el));
        // low sun, sinks as night comes
        vec2 sp=vec2(az+.13,el-.10+uNight*.32); float r=length(sp);
        float day=1.-uNight;
        c=mix(c,vec3(1.,.70,.42),smoothstep(.42,.0,r)*.45*day);
        c=mix(c,vec3(.98,.655,.36),(1.-smoothstep(.078,.081,r))*day);
        vec4 t=texture2D(uTex,vec2(az/6.28318530718+.5,clamp(el/1.5707963,.001,.999)));
        float n=t.r, th=.60, e=max(fwidth(n),.002);
        vec2 tx=vec2(1./4096.,1./1024.), tu=vec2(az/6.28318530718+.5,clamp(el/1.5707963,.001,.999));
        vec2 gr=vec2((texture2D(uTex,tu+vec2(tx.x*2.,0.)).r-n)*max(.3,1./max(cos(el),.2)),texture2D(uTex,tu+vec2(0.,tx.y*2.)).r-n)*.5;
        float px=(n-th)/max(length(gr),.0012);                               // distance inside the edge, in texels: even outline
        float body=smoothstep(th-e,th+e,n)*smoothstep(.02,.09,el);
        float rim=body*(1.-smoothstep(3.6,4.8,px)), pf=t.b, pe=max(fwidth(pf),.004);
        vec3 cl=mix(u_cloud*.88,mix(u_cloud,u_rim,.16),smoothstep(.60-pe,.60+pe,pf));  // rounded two-tone lumps
        cl=mix(cl,u_rim,.45*smoothstep(.60-pe,.60+pe,pf)*(1.-smoothstep(.612,.612+pe*2.,pf)));
        cl=mix(cl,u_rim,rim);
        c=mix(c,cl,body*mix(.9,.55,uNight));
        c+=t.g*uNight*(1.-body)*vec3(.95,.9,1.)*smoothstep(.05,.2,el);
        // hillside covered in city lights along the horizon
        float hill=.030+.022*vn(vec2(az*3.+4.,1.))+.006*vn(vec2(az*22.,3.));
        float h=1.-smoothstep(hill-.001,hill+.001,el);
        vec3 hc=mix(u_fog*.80,u_shade*.75,.45);
        vec2 q=vec2(az*190.,el*190.); vec2 id=floor(q); vec2 f=fract(q)-.5;
        float lit=step(mix(.76,.5,uNight),h21(id+50.))*smoothstep(.36,.16,length(f-(vec2(h21(id),h21(id+5.))-.5)*.4));
        hc=mix(hc,mix(vec3(1.,.86,.66),vec3(1.,.96,.92),h21(id+2.)),lit*mix(.6,1.,uNight));
        c=mix(c,hc,h);
        gl_FragColor=vec4(c,1.);
      }`,
  });
}
