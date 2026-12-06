// Ciel en shader WebGL : dégradé physique selon la hauteur du soleil, halo, nuages volumétriques,
// étoiles scintillantes et lune. Rendu à mi-résolution (le ciel est doux, le GPU respire).
import { DAY_LEN, NEON } from './config.js';
import { clamp } from './util.js';

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision mediump float;
uniform vec2 uRes;uniform float uT,uHor,uE,uCam;uniform vec2 uSun,uMoon;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
void main(){
  vec2 p=gl_FragCoord.xy;float y=(p.y-uHor)/uRes.y;
  float day=smoothstep(-.06,.32,uE),night=smoothstep(.04,-.28,uE),set=exp(-pow((uE-.03)/.17,2.));
  vec3 zen=mix(vec3(.02,.03,.09),vec3(.2,.47,.86),day);zen=mix(zen,vec3(.27,.27,.55),set*.55);
  vec3 hor=mix(vec3(.07,.09,.19),vec3(.72,.87,.96),day);hor=mix(hor,vec3(1.,.55,.3),set*.9);
  vec3 col=mix(hor,zen,pow(clamp(y*1.5,0.,1.),.6));
  float vis=smoothstep(-.14,.02,uE);
  vec3 sunC=mix(vec3(1.,.5,.22),vec3(1.,.95,.84),day);
  float d=length(p-uSun)/uRes.y;
  col+=sunC*(exp(-d*6.)*.32+exp(-d*24.)*.45)*vis;
  col+=sunC*exp(-abs(y)*8.)*.2*vis*(set+.25);
  col=mix(col,vec3(1.,.98,.9),smoothstep(.03,.024,d)*vis);
  // Étoiles.
  vec2 g=floor(p/2.5);float st=step(.9965,h(g))*(.55+.45*sin(uT*2.+h(g+3.)*40.));
  col+=vec3(.9,.95,1.)*st*night*smoothstep(.02,.15,y);
  // Lune.
  float dm=length(p-uMoon)/uRes.y;
  col+=vec3(.75,.82,1.)*exp(-dm*14.)*.22*night;
  if(dm<.025&&night>0.){float moon=smoothstep(.022,.018,dm);float crater=n((p-uMoon)/uRes.y*70.)*.6+n((p-uMoon)/uRes.y*160.)*.4;col=mix(col,vec3(.92,.94,1.)*(.78+.3*crater),moon*night);}
  // Nuages.
  vec2 cp=vec2(p.x/uRes.y*1.5+uT*.006,(p.y-uHor)/uRes.y*4.8+uCam);
  float c=fbm(cp),c2=fbm(cp*1.9+vec2(uT*.01,0.));
  float band=smoothstep(.03,.16,y)*smoothstep(.95,.3,y);
  float cov=smoothstep(.44,.72,c*.75+c2*.35)*band;
  float lit=clamp((c-n(cp*2.+vec2(.04,.18))*.5-.25)*3.+.55,0.,1.);
  vec3 cl=mix(vec3(.5,.56,.7),vec3(1.),day*.85+.15);cl=mix(cl,vec3(1.,.7,.5),set*.85);cl=mix(cl,vec3(.1,.12,.22),night*.9);
  vec3 cc=cl*(.72+.38*lit)+sunC*exp(-d*4.)*.3*vis;
  col=mix(col,cc,cov*.9);
  gl_FragColor=vec4(col,1.);
}`;

// Nuit cosmique : nébuleuse en volutes (bruit déformé), voie lactée, étoiles de tailles variées avec aigrettes,
// lueur rose-orangée au ras de l'horizon. Tout est calculé ici : le canvas du jeu peint montagnes et brume par-dessus.
const FSN = `precision mediump float;
uniform vec2 uRes;uniform float uT,uHor,uE,uCam;uniform vec2 uSun,uMoon;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
void main(){
  vec2 p=gl_FragCoord.xy;float ar=uRes.x/uRes.y;float x=p.x/uRes.x;float y=(p.y-uHor)/uRes.y+uCam*.02;
  // Bleu profond saturé, plus sombre vers le zénith et sur les bords.
  vec3 col=mix(vec3(.07,.13,.48),vec3(.0,.13,.46),smoothstep(.0,.07,y));
  col=mix(col,vec3(.0,.05,.22),smoothstep(.08,.36,y));
  col*=mix(1.,.3,pow(min(1.,abs(x-.5)*2.),1.8));
  // Couchant : petit soleil blanc rosé dans la vallée, halo lavande.
  vec2 sd=vec2((x-.66)*ar,y+.01);float r=length(sd);
  col+=vec3(.55,.35,.95)*exp(-r*13.)*.5+vec3(1.,.75,.85)*exp(-r*45.)*.8+vec3(1.,.95,.88)*smoothstep(.009,.004,r);
  col+=vec3(.5,.34,.9)*exp(-max(y,0.)*38.)*.4*exp(-abs(x-.66)*3.);
  // Nébuleuse : spirale violette au-dessus du centre, bras qui descend vers le couchant.
  vec2 u=vec2(x*ar,y),c0=vec2(.45*ar,.14),v=u-c0;float rr=length(v);
  float ang=atan(v.y,v.x)+1.9/(rr*9.+.5)+uT*.008;vec2 sw=vec2(cos(ang),sin(ang))*rr;
  float nf=fbm(sw*6.+vec2(3.,1.)),nf2=fbm(sw*21.+nf*3.+vec2(uT*.01,0.));
  vec2 ab=vec2(.66*ar,.03)-c0;float t=clamp(dot(v,ab)/dot(ab,ab),0.,1.);float arm=exp(-pow(length(v-ab*t)*(16.-t*5.),2.));
  float nm=max(exp(-pow(rr*8.,2.)),arm*.9);
  float dens=smoothstep(.48,.95,nf*.6+nf2*.6)*nm;dens*=.55+.9*smoothstep(.35,.75,nf2);
  vec3 nc=mix(vec3(.42,.16,1.),vec3(.85,.45,1.),smoothstep(.45,.85,nf2));
  col+=nc*dens*1.4;
  col+=vec3(.95,.8,1.)*pow(smoothstep(.62,.95,nf2),3.)*nm*.8;
  // Nuages fins éclairés par en dessous près de l'horizon.
  vec2 cq=vec2(x*ar*2.6+uT*.004,y*26.);float cl=fbm(cq+vec2(0.,fbm(cq*.6)*1.4));
  float cm=smoothstep(.5,.78,cl)*smoothstep(.01,.03,y)*smoothstep(.12,.04,y)*exp(-abs(x-.62)*1.4);
  vec3 cc=mix(vec3(.2,.22,.6),vec3(.92,.68,.95),exp(-abs(x-.64)*3.));
  col=mix(col,cc,cm*.85);
  // Étoiles : semis fin bleu-blanc, quelques éclats chauds, étoiles vives à aigrettes.
  vec2 g=floor(p/3.);float rd=h(g);float tw=.5+.5*sin(uT*(1.5+rd*3.)+rd*60.);float sd2=length(fract(p/3.)-.5);
  col+=mix(vec3(.75,.85,1.),vec3(1.,.7,.45),step(.8,h(g+5.)))*step(.985,rd)*smoothstep(.55,.1,sd2)*tw*smoothstep(.0,.04,y)*(1.-dens*.5);
  vec2 gb=floor(p/24.);vec2 cb=(gb+.5+(vec2(h(gb+7.),h(gb+3.))-.5)*.6)*24.;float rb=h(gb+11.);
  if(rb>.87){vec2 d=(p-cb)/uRes.y*130.;float tw2=.6+.4*sin(uT*2.+rb*40.);float spk=exp(-length(d)*1.7)+exp(-abs(d.x)*6.-abs(d.y)*.9)*.45+exp(-abs(d.y)*6.-abs(d.x)*.9)*.45;col+=mix(vec3(.7,.85,1.),vec3(1.,.75,.55),step(.5,h(gb)))*spk*tw2*smoothstep(.02,.08,y);}
  gl_FragColor=vec4(col,1.);
}`;

// Ciel peint (image) : le bas de l'image (couchant) est calé sur l'horizon, le haut (nébuleuse) sur le haut de l'écran
// au repos ; entre les deux, fondu doux. Par-dessus : étoiles qui scintillent, lueur du couchant qui respire.
const FST = `precision mediump float;
uniform vec2 uRes,uTS;uniform float uT,uHor,uTop,uCam;uniform sampler2D uTex;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 tx(vec2 uv){return texture2D(uTex,clamp(uv,vec2(.001),vec2(.999))).rgb;}
void main(){
  vec2 p=gl_FragCoord.xy;float s=max(uRes.x/uTS.x,uTop/uTS.y*.62),hy=p.y-uHor+uCam;
  float u=(p.x-uRes.x*.5)/(uTS.x*s)+.5,vb=hy/(uTS.y*s)+.012,vt=1.-(uTop-hy)/(uTS.y*s);
  float w=uTop>=uTS.y*s?0.:smoothstep(.3,.8,hy/uTop);
  vec3 col=mix(tx(vec2(u,vb)),tx(vec2(u,vt)),w);
  float l=dot(col,vec3(.3,.5,.2));
  vec2 g=floor(p/3.);float r=h(g);
  // Scintillement réservé aux étoiles peintes : points plus clairs que leur voisinage (pas les grandes zones claires).
  vec2 o=vec2(2.5/(uTS.x*s),0.),uv=vec2(u,mix(vb,vt,w));
  float lb=(dot(tx(uv+o),vec3(.3,.5,.2))+dot(tx(uv-o),vec3(.3,.5,.2))+dot(tx(uv+o.yx*uTS.x/uTS.y),vec3(.3,.5,.2))+dot(tx(uv-o.yx*uTS.x/uTS.y),vec3(.3,.5,.2)))*.25;
  col+=col*smoothstep(.14,.32,l-lb)*smoothstep(.35,.6,l)*.8*max(0.,sin(uT*(1.3+r*2.5)+r*50.));
  col+=vec3(.8,.9,1.)*step(.993,r)*smoothstep(.55,.1,length(fract(p/3.)-.5))*(.5+.5*sin(uT*(2.+r*3.)+r*70.))*.6*smoothstep(0.,.06,hy/uRes.y);
  vec2 sd=vec2((p.x/uRes.x-.82)*uRes.x/uRes.y,hy/uRes.y);col+=vec3(1.,.6,.8)*exp(-length(sd)*9.)*.08*(.8+.2*sin(uT*.7));
  gl_FragColor=vec4(col,1.);
}`;

export function createSky(cv) {
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  let pr;
  try { pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, NEON ? FSN : FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null; } catch (e) { return null; }
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  let U = {}; const uni = () => { U = {}; for (const k of ['uRes', 'uT', 'uHor', 'uE', 'uCam', 'uSun', 'uMoon', 'uTS', 'uTop', 'uTex']) U[k] = gl.getUniformLocation(pr, k); }; uni();
  let s = 0.5, img = null, cw = 0, ch = 0, dp = 1;
  const size = () => { s = img ? Math.min(1.5, dp) : Math.min(0.75, Math.max(0.5, dp * 0.34)); cv.width = Math.round(cw * s); cv.height = Math.round(ch * s); gl.viewport(0, 0, cv.width, cv.height); };
  return {
    resize(w, h, dpr) { cw = w; ch = h; dp = dpr; size(); },
    // Image du ciel : remplace le ciel calculé (garde le ciel calculé si la compilation échoue).
    setImage(im) {
      try {
        const p2 = gl.createProgram(); gl.attachShader(p2, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p2, sh(gl.FRAGMENT_SHADER, FST)); gl.bindAttribLocation(p2, 0, 'p'); gl.linkProgram(p2);
        if (!gl.getProgramParameter(p2, gl.LINK_STATUS)) return;
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        pr = p2; gl.useProgram(pr); const l2 = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l2); gl.vertexAttribPointer(l2, 2, gl.FLOAT, false, 0, 0);
        uni(); gl.uniform1i(U.uTex, 0); img = { w: im.naturalWidth || im.width, h: im.naturalHeight || im.height }; size();
      } catch (e) { /* ciel calculé conservé */ }
    },
    // horY : position de l'horizon en pixels CSS depuis le haut ; sun/moon en pixels CSS.
    draw(T, e, horY, sun, moon, cam, top) {
      const H = cv.height;
      if (img) { gl.uniform2f(U.uRes, cv.width, H); gl.uniform1f(U.uT, T); gl.uniform1f(U.uHor, H - horY * s); gl.uniform1f(U.uTop, Math.max(40, top) * s); gl.uniform1f(U.uCam, cam * 0); gl.uniform2f(U.uTS, img.w, img.h); gl.drawArrays(gl.TRIANGLES, 0, 3); return; }
      gl.uniform2f(U.uRes, cv.width, H); gl.uniform1f(U.uT, T); gl.uniform1f(U.uE, e); gl.uniform1f(U.uCam, cam);
      gl.uniform1f(U.uHor, H - horY * s); gl.uniform2f(U.uSun, sun[0] * s, H - sun[1] * s); gl.uniform2f(U.uMoon, moon[0] * s, H - moon[1] * s);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// Phase du jour : 0 minuit, 0,25 lever, 0,5 midi, 0,75 coucher. La nuit est raccourcie.
export function sunState(T) {
  // Nuit cosmique : heure figée au crépuscule profond (lumières allumées, astre couché derrière les montagnes).
  if (NEON) return { p: 0.8, e: -0.2, day: 0, night: 1, set: 0.25 };
  const p = ((T / DAY_LEN + 0.33) % 1 + 1) % 1;
  const e = clamp(-Math.cos(p * Math.PI * 2) * 0.85 + 0.28, -1, 1);
  const day = clamp((e + 0.06) / 0.38, 0, 1), night = clamp((0.04 - e) / 0.32, 0, 1), set = Math.exp(-(((e - 0.03) / 0.17) ** 2));
  return { p, e, day, night, set };
}
