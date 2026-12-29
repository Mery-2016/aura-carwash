/** Общая для кузова, пены и брызг функция: где по длине машины сейчас грязь, пена, вода и сухой лак */
export const COMMON = /* glsl */ `
uniform float uTime, uDirt, uFoam, uRinse, uDry;
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){ return vn(p)*.53 + vn(p*2.03+7.1)*.27 + vn(p*4.1+3.7)*.14 + vn(p*8.3)*.06; }
/* 1 там, где арка уже прошла: идём от носа (+z) к корме */
float swept(vec3 p, float front, float ragged){ return smoothstep(0., .12, p.z - front + (vn(p*5.)-.5)*ragged); }
float dirtMask(vec3 p){
  float low = 1. - smoothstep(.12, .95, p.y);
  float splash = fbm(vec3(p.x*2.2, p.y*3.1, p.z*2.2));
  float streak = vn(vec3(p.x*14., p.y*1.3, p.z*11.));
  float grit = vn(p*46.);
  float cover = low*.8 + splash*.85 + streak*.2 + grit*.18;
  return smoothstep(1.12 - .65*uDirt, 1.72 - .65*uDirt, cover) * smoothstep(0., .25, uDirt);
}
`;

const VERT_HEAD = /* glsl */ `varying vec3 vP; varying vec3 vN0;\n`;
const FRAG_HEAD = /* glsl */ `
varying vec3 vP; varying vec3 vN0; uniform mat3 normalMatrix;
${COMMON}
/* Капли: шаровые бугорки в случайных ячейках; w — насколько это капля, xyz — наклон поверхности */
vec4 beads(vec3 p, float scale, float fill){
  vec3 q = p*scale, i = floor(q), best = vec3(0.); float w = 0.;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
    vec3 c = i + vec3(x,y,z), r = h33(c);
    if(r.x > fill) continue;
    vec3 d = q - (c + .2 + r*.6); float R = .16 + .3*r.y*r.y, L = length(d);
    if(L < R){ float k = 1. - L/R; if(k > w){ w = k; best = d/R; } }
  }
  return vec4(best, smoothstep(0., .18, w));
}
`;

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, unknown> };

/** Лак, стекло и диски: грязь ложится поверх, вода собирается каплями, после сушки остаётся чистый блеск */
export function washable(uniforms: Record<string, unknown>, coat: boolean) {
  return (s: Shader) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = VERT_HEAD + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position; vN0 = normal;");
    s.fragmentShader = FRAG_HEAD + s.fragmentShader
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
        float rinsed = swept(vP, uRinse, .35), dried = swept(vP, uDry, .1);
        float dirt = dirtMask(vP) * (1. - rinsed);
        float wet = max(rinsed * (1. - dried), .0);
        float tone = fbm(vP*9.);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.075,.056,.04), vec3(.2,.158,.112), tone), dirt*.96);
        diffuseColor.a = mix(diffuseColor.a, 1., dirt*.9);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .97, dirt);")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - dirt;")
      .replace("#include <normal_fragment_maps>", /* glsl */ `#include <normal_fragment_maps>
        if(wet > .01){
          vec4 b = beads(vP, 26., .5), b2 = beads(vP + 3.7, 58., .55);
          /* тонкая плёнка воды стекает по бортам */
          float side = 1. - smoothstep(.35, .8, vN0.y);
          float run = vn(vec3(vP.x*22., vP.y*3. + uTime*1.1, vP.z*22.));
          vec3 film = vec3(run-.5, 0., vn(vec3(vP.z*22., vP.y*3. + uTime*1.1, 4.))-.5) * side * .35;
          normal = normalize(normal + normalize(normalMatrix * vec3(0.,1.,0.))*0. + normalMatrix * (b.xyz*b.w*.75 + b2.xyz*b2.w*.55 + film) * wet);
        }`)
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>" + (coat ? "\nmaterial.clearcoat *= 1. - dirt; material.clearcoatRoughness = mix(material.clearcoatRoughness, .5, dirt);" : ""))
      .replace("#include <clearcoat_normal_fragment_maps>", "#include <clearcoat_normal_fragment_maps>" + (coat ? "\nclearcoatNormal = normal;" : ""));
  };
}

/** Пена: отдельная оболочка поверх кузова. Толщина и рваный край из шума, медленно сползает */
export function foamy(uniforms: Record<string, unknown>) {
  const FOAM = /* glsl */ `
    float foamAmount(vec3 p){
      float slide = uTime*.018;
      float on = swept(p, uFoam, .5) * (1. - swept(p, uRinse, .5));
      float body = fbm(vec3(p.x*3.4, p.y*2.4 + slide, p.z*3.4));
      float top = smoothstep(.1, .75, p.y);
      return on * smoothstep(.2, .62, body + top*.32);
    }
`;
  return (s: Shader) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = VERT_HEAD + COMMON + FOAM + s.vertexShader.replace("#include <begin_vertex>", /* glsl */ `#include <begin_vertex>
      vP = position; vN0 = normal;
      float th = foamAmount(position);
      float lump = fbm(position*vec3(8.,8.,8.) + vec3(0., uTime*.05, 0.));
      transformed += normalize(normal) * th * (.012 + .05*lump*lump*2.);`);
    s.fragmentShader = "varying vec3 vP; varying vec3 vN0; uniform mat3 normalMatrix;\n" + COMMON + FOAM + s.fragmentShader
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
        float th = foamAmount(vP);
        vec3 q = vP + vec3(0., uTime*.018, 0.);
        float fine = vn(q*70.)*.5 + vn(q*150.)*.5;
        if(th < .22 + fine*.4) discard;
        float cav = fbm(q*17.);
        diffuseColor.rgb = mix(vec3(.6,.68,.72), vec3(.97,.985,1.), smoothstep(.22,.62,cav)) * (.86 + .14*fine);`)
      .replace("#include <normal_fragment_maps>", /* glsl */ `#include <normal_fragment_maps>
        vec3 e = vec3(.012,0.,0.); vec3 q2 = q*1.;
        float c0 = fbm(q2*17.) + .35*vn(q2*70.);
        vec3 g = vec3(fbm((q2+e.xyy)*17.)+.35*vn((q2+e.xyy)*70.), fbm((q2+e.yxy)*17.)+.35*vn((q2+e.yxy)*70.), fbm((q2+e.yyx)*17.)+.35*vn((q2+e.yyx)*70.)) - c0;
        normal = normalize(normal - normalMatrix * g * 1.5);`);
  };
}

/** Струи из арки: каждая частица живёт на видеокарте, процессор двигает только арку */
export const SPRAY_VERT = /* glsl */ `
attribute vec4 seed; attribute vec4 seed2;
uniform float uTime, uZ, uPower, uSoft, uSize; varying vec2 vUv; varying float vA;
void main(){
  float life = fract(uTime*mix(1.5,.8,uSoft)*(.7+seed.w*.6) + seed.z);
  float a = seed.x*3.14159;
  vec3 from = vec3(cos(a)*1.42, .15 + sin(a)*1.5, 0.);
  from.y = min(from.y, 1.58);
  vec3 to = vec3(cos(a)*.55*(.4+seed2.x), .25 + sin(a)*.75*seed2.y, (seed.y-.5)*.9);
  vec3 p = mix(from, to, life); p.y -= life*life*.28*(1.-uSoft);
  /* отскок от кузова */
  float hit = smoothstep(.72, 1., life);
  p += normalize(vec3(cos(a), .7, seed.y-.5)) * hit * (.18+.3*seed2.z);
  vec3 dir = normalize(to - from + vec3(0., -.5*life, 0.));
  vec4 mv = modelViewMatrix * vec4(p + vec3(0.,0.,uZ), 1.);
  vec2 d2 = normalize((modelViewMatrix * vec4(dir, 0.)).xy + 1e-4);
  float len = mix(.26, .05, max(uSoft, hit)), wid = mix(.0065, .045, max(uSoft, hit*.6));
  vec2 o = d2*position.y*len + vec2(-d2.y,d2.x)*position.x*wid*(.6+seed2.w);
  mv.xy += o*uSize; gl_Position = projectionMatrix * mv; vUv = position.xy*2.;
  vA = uPower * smoothstep(0.,.08,life) * (1.-smoothstep(.86,1.,life)) * mix(.85,.5,uSoft) * mix(1.,.4,hit);
}`;
export const SPRAY_FRAG = /* glsl */ `
varying vec2 vUv; varying float vA; uniform vec3 uTint;
void main(){ float d = 1. - smoothstep(0., 1., length(vUv)); gl_FragColor = vec4(uTint, d*d*vA); }`;

/** Мокрый бетон: в лужах отражение видно, на сухих местах почти нет; к краям пол растворяется в темноте */
export const FLOOR_FRAG = /* glsl */ `
varying vec3 vW; uniform vec3 uBase; uniform float uGlow, uZ; ${COMMON}
void main(){
  float puddle = smoothstep(.36, .62, fbm(vec3(vW.x*.8, 0., vW.z*.8)));
  float grain = vn(vec3(vW.x*60., 1., vW.z*60.));
  vec3 c = uBase * (.75 + grain*.35);
  float r = length(vW.xz*vec2(.8,.62));
  c += vec3(.55,.66,.72) * .05 * exp(-r*r*.12);
  c += vec3(.8,.92,1.) * uGlow * .16 * exp(-pow(vW.z-uZ,2.)*2.2) * exp(-vW.x*vW.x*.22);
  /* тень под кузовом, чтобы машина стояла, а не висела */
  float under = smoothstep(1.35, .55, abs(vW.x)) * smoothstep(2.75, 1.9, abs(vW.z));
  c *= 1. - .85*under;
  float cover = mix(mix(.9, .66, puddle), .97, under*.8);
  gl_FragColor = vec4(c, cover * (1. - smoothstep(4.2, 8.5, r)));
  #include <colorspace_fragment>
}`;
export const FLOOR_VERT = /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
