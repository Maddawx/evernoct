'use strict';
/* ---------- maths, noise, random ---------- */
const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hyp = Math.hypot;
function RNG(s) { s = (s * 2654435761) >>> 0 || 1; const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.r = (a, b) => a + (b - a) * f(); f.i = n => (f() * n) | 0; f.pick = a => a[(f() * a.length) | 0]; f.s = a => (f() * 2 - 1) * a; return f; }
const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const PERM = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = RNG(77), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r.i(i + 1);[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * TAU; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const a = PERM[X] + Y, b = PERM[X + 1] + Y, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g0 = PERM[a], g1 = PERM[b], g2 = PERM[a + 1], g3 = PERM[b + 1];
  const n0 = GX[g0] * fx + GY[g0] * fy, n1 = GX[g1] * (fx - 1) + GY[g1] * fy, n2 = GX[g2] * fx + GY[g2] * (fy - 1), n3 = GX[g3] * (fx - 1) + GY[g3] * (fy - 1);
  return 1.5 * (n0 + (n1 - n0) * u + ((n2 + (n3 - n2) * u) - (n0 + (n1 - n0) * u)) * v);
}
function fbm(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise2(x, y); x = x * 2 + 17.3; y = y * 2 + 9.1; a *= .5; } return s; }
function ridge(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise2(x, y)); s += a * n * n; x = x * 2.03 + 31.7; y = y * 2.03 + 11.9; a *= .5; } return s; }
const rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const mixc = (a, b, t) => { const A = rgb(a), B = rgb(b); return ((lerp(A[0], B[0], t) * 255) << 16) | ((lerp(A[1], B[1], t) * 255) << 8) | (lerp(A[2], B[2], t) * 255); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- texture layers ---------- */
const T = {}; const LS = [];
[['plain', 2], ['cobble', 3.4], ['flag', 6], ['brick', 2.6], ['stone', 3.6], ['shingle', 2.4], ['plank', 2.2], ['bark', 2.4], ['plaster', 3], ['grass', 5], ['moss', 5], ['rock', 9], ['snow', 7], ['ash', 7], ['dirt', 5], ['cloth', 1.4], ['metal', .9], ['mail', .35], ['scale', 1.6], ['skin', 1.1], ['hair', .8], ['gold', 1.2], ['thatch', 2], ['spots', 2.4], ['marble', 3], ['leaf', 1], ['pine', 1], ['window', 1.3], ['rug', 2.4], ['books', 1.5], ['eye', 1], ['slit', 1], ['crater', 40], ['foliage', 2.2], ['ivy', 1], ['web', 1], ['petal', 1], ['feather', 1.2], ['knit', .5], ['leather', .9], ['brocade', 1.1], ['face', .55], ['steel', 1.0]].forEach(([n, s], i) => { T[n] = i; LS[i] = s; });
const NLAYER = LS.length, TEXN = 512;
const GLOSS = LS.map(() => .15);
for (const [k, v] of Object.entries({ cobble: .75, flag: .6, brick: .35, stone: .4, shingle: .4, plank: .25, bark: .2, plaster: .08, rock: .4, snow: .3, ash: .5, cloth: .12, metal: 1, mail: .9, scale: .7, skin: .35, hair: .3, gold: 1, spots: .6, marble: .7, window: .6, eye: 1, slit: 1, crater: .15, leaf: .15, pine: .12, foliage: .15, rug: .06, petal: .15, feather: .3, knit: .06, leather: .55, brocade: .35, face: .42, steel: .95 })) GLOSS[T[k]] = v;

const SYNTH = `precision highp float; varying vec2 vUv; uniform int K;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+71.7));}
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h1(mod(i,per)),h1(mod(i+vec2(1,0),per)),f.x),mix(h1(mod(i+vec2(0,1),per)),h1(mod(i+vec2(1,1),per)),f.x),f.y);}
float fb(vec2 p,vec2 per){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p,per);p*=2.;per*=2.;p+=per*.0;a*=.5;}return s;}
float rg(vec2 p,vec2 per){float s=0.,a=.5;for(int i=0;i<5;i++){float n=1.-abs(vn(p,per)*2.-1.);s+=a*n*n;p*=2.;per*=2.;a*=.5;}return s;}
vec4 vor(vec2 p,vec2 per,float j){vec2 n=floor(p),f=fract(p),mg,mr;float md=9.;vec2 id=vec2(0);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(mod(n+g,per))*j+(1.-j)*.5,r=g+o-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;id=mod(n+g,per);}}
 float e=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),o=h2(mod(n+g,per))*j+(1.-j)*.5,r=g+o-f;if(dot(mr-r,mr-r)>1e-5)e=min(e,dot(.5*(mr+r),normalize(r-mr)));}
 return vec4(sqrt(md),e,h1(id+3.3),h1(id+9.9));}
vec3 stoneHue(float a,float b){vec3 c=mix(vec3(.70,.70,.76),vec3(.46,.58,.78),smoothstep(.3,.7,a));c=mix(c,vec3(.80,.58,.42),smoothstep(.72,.9,b));c=mix(c,vec3(.50,.66,.52),smoothstep(.86,.97,a));return c*(.62+.5*b);}
void main(){vec2 u=vUv;vec3 c=vec3(.7);float h=.5;vec2 P=vec2(8.);
 float f1=fb(u*8.,P),f2=fb(u*16.+5.,vec2(16.)),f3=fb(u*32.+9.,vec2(32.)),fine=fb(u*64.,vec2(64.));
 if(K==0){c=vec3(.62+.35*f2);h=f2;}
 else if(K==1){vec2 w=u+(vec2(f1,f2)-.5)*.03;vec4 v=vor(w*7.,vec2(7.),.75);float d=smoothstep(.0,.26,v.y);h=d*(.72+.28*(1.-v.x))+f3*.14;c=stoneHue(v.z,v.w)*(.10+.9*d)*(.55+.8*f3);c+=.22*smoothstep(.75,1.,d)*pow(f2,2.);}
 else if(K==2){vec2 w=u+(vec2(f1,f2)-.5)*.05;vec4 v=vor(w*4.,vec2(4.),.95);float ck=smoothstep(.5,.56,rg(u*4.+2.,vec2(4.)));float d=smoothstep(.0,.09,v.y);h=d*(.8+.12*v.z)*(1.-.25*ck)+f3*.2;c=mix(vec3(.62,.60,.72),vec3(.74,.70,.76),v.z)*(.1+.9*d)*(.4+f3*1.1)*(1.-.35*ck);}
 else if(K==3||K==4){float r=K==3?10.:6.,cc=K==3?5.:4.;vec2 w=u+(vec2(f1,f2)-.5)*(K==3?.010:.028);float row=floor(w.y*r);float cw=cc;vec2 q=vec2(w.x*cw+.5*mod(row,2.)+.3*h1(vec2(row,2.)),w.y*r);vec2 i=floor(q),f=fract(q);i.x=mod(i.x,cw);i.y=mod(i.y,r);
  float jx=.03+.05*h1(i+4.);float e=min(min(f.x,1.-f.x)/cw*r*1.0,min(f.y,1.-f.y));float d=smoothstep(.03,.16+jx,e);float a=h1(i),b=h1(i+7.);h=d*(.7+.3*a)+f3*.22;
  c=(K==3?mix(vec3(.66,.63,.70),vec3(.52,.56,.70),a):stoneHue(a,b*.95))*(.12+.88*d)*(.5+.9*f3)*(.75+.4*b);}
 else if(K==5){float r=8.;float row=floor(u.y*r);vec2 q=vec2(u.x*8.+.5*mod(row,2.),u.y*r);vec2 i=floor(q),f=fract(q);i=mod(i,vec2(8.));float a=h1(i),b=h1(i+3.);f.x+=(a-.5)*.08;float bot=f.y;float ed=smoothstep(.5,.40+.04*a,abs(f.x-.5));float cur=smoothstep(.0,.12,bot+.10*b-.16*pow(abs(f.x-.5)*2.,2.));
  h=(1.-bot*.75)*ed*cur;c=vec3(.72,.70,.74)*(.45+.6*a)*(.18+.82*ed*cur)*(.55+.8*f3)*(1.-.45*bot);}
 else if(K==6){float n=5.;float i=floor(u.x*n),f=fract(u.x*n);float a=h1(vec2(i,1.));float g=fb(vec2(u.x*40.,u.y*4.+a*0.),vec2(40.,4.));float ln=fb(vec2(u.x*90.,u.y*3.),vec2(90.,3.));float e=smoothstep(.0,.07,min(f,1.-f));float jt=fract(u.y+a);float ej=smoothstep(0.,.012,min(jt,1.-jt));float nl=smoothstep(.02,.012,length(vec2((f-.5)/n+.05,(jt-.03))));
  h=e*ej*(.55+.45*g);c=mix(vec3(.62,.47,.36),vec3(.82,.66,.5),g)*(.65+.5*a)*(.15+.85*e*ej)*(.5+.85*ln);c*=1.-.7*nl;}
 else if(K==7){vec2 w=vec2(u.x*10.+(f1-.5)*2.5,u.y*3.);float g=rg(w,vec2(10.,3.));float g2=rg(vec2(u.x*20.+(f2-.5)*3.,u.y*6.),vec2(20.,6.));h=g*.8+g2*.4;c=mix(vec3(.16,.13,.15),vec3(.85,.72,.66),smoothstep(.25,.85,h))*(.6+.6*f3);}
 else if(K==8){float ck=smoothstep(.55,.6,rg(u*3.+7.,vec2(3.)));h=.6+f2*.3-ck*.2;c=vec3(.88,.82,.74)*(.55+.45*f1+.25*f3)*(1.-.3*ck);c*=mix(.7,1.,smoothstep(.2,.55,f1));}
 else if(K==9){float s=fb(vec2(u.x*70.+f1*8.,u.y*18.),vec2(70.,18.)),s2=fb(vec2(u.x*18.,u.y*70.+f2*8.),vec2(18.,70.));float g=max(s,s2);h=g;c=mix(vec3(.10,.17,.07),vec3(.52,.78,.30),smoothstep(.35,.78,g))*(.55+.75*f1);c=mix(c,vec3(.55,.5,.25),smoothstep(.62,.8,f2)*.35);}
 else if(K==10){vec4 v=vor(u*22.+f1*2.,vec2(22.),1.);float lf=smoothstep(.0,.3,v.y);h=lf*v.z*.7+f2*.4;c=mix(vec3(.10,.17,.12),mix(vec3(.30,.55,.30),vec3(.55,.36,.24),smoothstep(.6,.8,v.w)),lf*(.3+.7*v.z))*(.5+.8*f1);}
 else if(K==11){float a=rg(vec2(u.x*3.+(f1-.5)*1.2,u.y*5.),vec2(3.,5.)),b=rg(u*9.+3.,vec2(9.));h=a*.75+b*.35+f3*.12;float st=.5+.5*sin((u.y+(f1-.5)*.12)*TAU_*9.);c=mix(vec3(.18,.17,.22),vec3(.80,.77,.82),smoothstep(.25,1.,h))*(.72+.28*st)*(.6+.6*f3);c=mix(c,vec3(.30,.46,.26)*(.4+f3),smoothstep(.5,.66,f2)*.55);}
 else if(K==12){h=f1*.7+f3*.25;c=mix(vec3(.52,.55,.82),vec3(.96,.96,1.),smoothstep(.3,.7,h))*(.8+.3*fine);c+=.35*step(.985,h1(floor(u*512.)));}
 else if(K==13){vec4 v=vor((u+(vec2(f1,f2)-.5)*.08)*6.,vec2(6.),1.);float d=smoothstep(0.,.14,v.y);h=d*(.6+.3*v.z)+f3*.25;c=mix(vec3(.10,.08,.09),vec3(.52,.44,.46),d*f2*1.4)*(.6+.7*f3);}
 else if(K==14){vec4 v=vor(u*16.,vec2(16.),1.);float pb=smoothstep(.32,.2,v.x)*step(.72,v.z);h=f2*.6+pb*.5;c=mix(vec3(.28,.20,.17),vec3(.72,.55,.42),f2)*(.6+.6*f3);c=mix(c,stoneHue(v.w,.6),pb);}
 else if(K==15){float w=.5+.25*sin(u.x*TAU_*64.)+.25*sin(u.y*TAU_*64.);float fo=fb(vec2(u.x*9.,u.y*2.+f1),vec2(9.,2.)+vec2(0.,0.));h=fo*.8+w*.012;c=vec3(.95)*(.28+.95*fo)*(.94+.06*w)*(.75+.4*f2);}
 else if(K==16){vec4 v=vor(u*9.,vec2(9.),1.);float sc=smoothstep(.62,.7,fb(vec2(u.x*60.+u.y*20.,u.y*6.),vec2(60.,6.)));h=.55+.3*(1.-v.x)*.6+f2*.35-sc*.1;c=mix(vec3(.38,.40,.48),vec3(.95,.97,1.),smoothstep(.3,.75,f2))*(.7+.3*(1.-v.x));c=mix(c,vec3(.45,.30,.22),smoothstep(.62,.74,f1)*.4);}
 else if(K==17){vec2 q=u*vec2(8.,8.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-.5;float r=abs(length(f*vec2(1.,1.15))-.34);h=smoothstep(.16,.02,r);c=vec3(.75,.78,.88)*(.12+.95*h);}
 else if(K==18){float r=9.;float row=floor(u.y*r);vec2 q=vec2(u.x*9.+.5*mod(row,2.),u.y*r);q.x=mod(q.x,9.);vec2 i=floor(q),f=fract(q)-vec2(.5,.35);float a=h1(mod(i,9.));float d=length(f*vec2(1.,.85));h=smoothstep(.62,.15,d)*(.75+.25*a);c=mix(vec3(.10,.12,.14),vec3(.80,.86,.80)*(.55+.6*a),smoothstep(.1,.8,h))*(.7+.5*f3);}
 else if(K==19){vec4 v=vor(u*11.+f1*1.5,vec2(11.),1.);float w=smoothstep(.34,.1,v.x)*step(.55,v.z);h=f2*.5+w*.5+.2*smoothstep(0.,.2,v.y);c=vec3(.86,.82,.80)*(.45+.55*f1+.30*f3)*(.75+.25*smoothstep(0.,.15,v.y));c=mix(c,c*1.25,w);}
 else if(K==20){float s=fb(vec2(u.x*48.+(f1-.5)*9.,u.y*3.),vec2(48.,3.));h=s;c=vec3(.95)*smoothstep(.2,.8,s)*(.6+.5*f2)+.05;}
 else if(K==21){vec4 v=vor(u*10.,vec2(10.),1.);float d=smoothstep(0.,.12,v.y);h=d*(.4+.6*v.z)+.15*f3;c=mix(vec3(.30,.13,.02),vec3(1.,.82,.30),d*(.35+.65*v.w))*(.7+.45*f2);c+=vec3(.5,.4,.2)*smoothstep(.75,1.,v.w)*d;}
 else if(K==22){float s=fb(vec2(u.x*60.+(f1-.5)*5.,u.y*5.),vec2(60.,5.));float b=fract(u.y*4.+(f2-.5)*.25);h=s*.6+(1.-b)*.4;c=mix(vec3(.22,.14,.07),vec3(.92,.74,.42),s)*(.45+.6*(1.-b));}
 else if(K==23){vec4 v=vor(u*5.,vec2(5.),.8);float r=.20+.17*v.z;float d=smoothstep(r,r-.06,v.x);float d2=0.;vec4 w=vor(u*11.+.5,vec2(11.),.8);d2=smoothstep(.2,.12,w.x)*step(.6,w.z);d=max(d,d2);h=d*.6+f3*.2+.2;c=mix(vec3(.13,.12,.15)*(.6+.8*f2),vec3(1.)*(.8+.3*f3),d);}
 else if(K==24){float m=abs(sin((u.x+u.y+(f1-.5)*1.3+(f2-.5)*.4)*TAU_*2.));h=.6+.2*m;c=mix(vec3(1.,.96,.92),vec3(.62,.58,.72),pow(1.-m,4.)+.3*f2);c*=.75+.35*f3;}
 else if(K==25||K==34||K==36){float a=0.;vec3 cc=vec3(.2,.4,.15);float br=0.;for(int i=0;i<46;i++){float fi=float(i);vec2 r=h2(vec2(fi,3.+float(K)));vec2 p=(K!=34)?vec2(.5)+(vec2(cos(r.x*TAU_),sin(r.x*TAU_))*sqrt(r.y)*.40):vec2(.08+.84*r.x,.05+.9*r.y);float an=h1(vec2(fi,7.))*TAU_;vec2 q=u-p;q=mat2(cos(an),-sin(an),sin(an),cos(an))*q;float s=(K!=34)?.085:.075;q/=s;float w=(1.-q.y*q.y)*.5*(1.+.3*q.y);float l=step(abs(q.x),w)*step(abs(q.y),1.);if(l>.5){a=1.;float v=.35+.65*h1(vec2(fi,11.));cc=mix(vec3(.25,.42,.20),vec3(.72,.95,.48),v)*(.55+.45*smoothstep(0.,.5,abs(q.x)))*(.7+.3*q.y);cc*=.6+.55*float(i)/46.;}}c=cc;h=a;if(K==36){float g=dot(c,vec3(.3,.5,.2));c=vec3(clamp(.42+g*1.25,0.,1.));}}
 else if(K==26){float y=u.y,x=abs(u.x-.5);float a=0.;float wd=.47*(1.-y)*(1.-.15*sin(y*40.))+.02;float nd=vn(vec2((u.x-.5)*70./(max(.05,1.-y*.6)),(y+x*.9)*34.),vec2(999.));float st=smoothstep(.55,.5,fract((y+x*.75)*13.));a=step(x,wd)*step(.30+.35*x/wd,nd*.65+.55*st);a=max(a,step(x,.018)*step(y,.96));c=mix(vec3(.12,.24,.15),vec3(.55,.85,.58),nd*st*(.4+.8*x/wd));h=a;}
 else if(K==27){vec2 q=u*vec2(4.,4.);vec2 r=vec2(q.x+q.y,q.x-q.y);vec2 f=abs(fract(r)-.5);float l=smoothstep(.40,.46,max(f.x,f.y));vec2 id=floor(r);float a=h1(mod(id,4.));h=1.-l;c=mix(vec3(1.,.92,.75)*(.55+.55*a)*(.7+.5*f2),vec3(.05),l);}
 else if(K==28){vec2 q=abs(fract(u*2.)-.5)*2.;float r=length(q-.0);float p=sin(r*14.)*.5+.5;float s=smoothstep(.45,.55,abs(sin(atan(q.y,q.x)*4.+r*6.)));vec2 e=min(u,1.-u);float b=step(.04,min(e.x,e.y))*step(min(e.x,e.y),.075);c=mix(vec3(.95,.25,.22),vec3(.95,.78,.35),step(.6,p)*s);c=mix(c,vec3(.18,.20,.62),step(.75,1.-p)*(1.-s));c=mix(c,vec3(.95,.8,.4),b);c*=.55+.5*f3+.2*sin(u.x*TAU_*120.);h=.4+.3*f3;}
 else if(K==29){float n=16.;float i=floor(u.x*n),f=fract(u.x*n);float rw=floor(u.y*2.),fy=fract(u.y*2.);float a=h1(vec2(i,rw)),b=h1(vec2(i,rw+5.));float ht=.72+.24*a;float e=smoothstep(0.,.18,min(f,1.-f));vec3 k=.5+.5*cos(TAU_*(a+vec3(0.,.33,.67)));k=mix(k*vec3(.8,.5,.55),vec3(.55,.32,.18),.35);float on=step(fy,ht)*step(.06,fy);float bd=step(abs(fract(fy*5.+b)-.5),.06)*step(.35,b);c=on*k*(.25+.9*e)*(.6+.6*f3)+on*bd*vec3(.8,.6,.2);c=mix(vec3(.16,.09,.05),c,on);h=on*e*.8;}
 else if(K==30||K==31){vec2 q=(u-.5)*2.;float r=length(q),an=atan(q.y,q.x);float vein=smoothstep(.62,.5,abs(fb(vec2(an*3.+9.,r*3.),vec2(99.))-.5)*14.+.5)*smoothstep(.45,1.,r);if(K==30){c=mix(vec3(.98,.96,.92),vec3(.85,.25,.2),vein*.7);float ir=smoothstep(.50,.47,r);float st=.5+.5*vn(vec2(an*12.,r*4.),vec2(99.));c=mix(c,vec3(.55,.75,1.)*st*(.35+1.1*r),ir);c=mix(c,vec3(.02),smoothstep(.21,.18,r));}
  else{float st=.5+.6*vn(vec2(an*14.,r*3.),vec2(99.));c=mix(vec3(1.,.93,.12),vec3(1.,.42,.02),smoothstep(.2,.85,r))*st*1.3;c=mix(c,vec3(.02),smoothstep(.02,.0,abs(q.x)-.17*sqrt(max(0.,1.-q.y*q.y*1.4))));c*=smoothstep(1.02,.9,r)*.9+.1;}
  c+=.95*smoothstep(.13,.08,length(q-vec2(-.2,.24)));h=.8;}
 else if(K==32){float cr=0.;for(int i=0;i<3;i++){float s=5.+float(i)*6.;vec4 v=vor(u*s+float(i),vec2(s),.9);float R=.16+.22*v.z;cr+=(smoothstep(R,R-.05,v.x)*-.35+smoothstep(.07,.0,abs(v.x-R))*.45)*(1.-.25*float(i));}h=.5+cr*.5+f2*.3;c=mix(vec3(.34,.34,.38),vec3(.98,.97,.92),smoothstep(.28,.72,f1+cr*.2))*(.7+.45*f3);}
 else if(K==33){vec4 v=vor(u*15.+f1*2.,vec2(15.),1.);vec4 w=vor(u*27.+3.,vec2(27.),1.);float l=smoothstep(0.,.35,v.y)*v.z;float l2=smoothstep(0.,.35,w.y)*w.z;h=max(l,l2*.8);c=mix(vec3(.05,.09,.05),vec3(.62,.88,.44),h)*(.45+.9*f1);}
 else if(K==35){vec2 q=u-.5;float r=length(q),a=atan(q.y,q.x);float sp=smoothstep(.06,.02,abs(fract(a/TAU_*12.)-.5)*r*4.);float ri=smoothstep(.12,.04,abs(fract(r*16.+.18*abs(sin(a*6.)))-.5));h=max(sp,ri)*step(r,.48);c=vec3(.85,.88,1.);}
 else if(K==37){float r=8.;float row=floor(u.y*r);vec2 q=vec2(u.x*6.+.5*mod(row,2.),u.y*r);vec2 i=floor(q),f=fract(q)-vec2(.5,0.);i=mod(i,vec2(6.,8.));float a=h1(i),w=.52*sqrt(max(0.,1.-pow(max(0.,1.-f.y*1.6),2.)));float in_=smoothstep(w,w-.08,abs(f.x));float qu=smoothstep(.05,.0,abs(f.x));float ba=.5+.5*sin((f.y*1.4+abs(f.x)*1.7)*46.);h=in_*(.55+.25*ba*(1.-qu)+.3*qu)*(1.-.35*f.y);c=vec3(.95)*(.34+.66*in_)*(.62+.38*a)*(.70+.30*ba)*(1.-.40*f.y)+qu*.12;}
 else if(K==38){vec2 q=u*vec2(20.,16.);float col=floor(q.x);vec2 f=vec2(fract(q.x)-.5,fract(q.y+abs(fract(q.x)-.5)*1.1));float v=smoothstep(.5,.30,abs(f.y-.5))*smoothstep(.5,.40,abs(f.x))*(1.-.35*smoothstep(.08,.0,abs(f.x)));h=v;c=vec3(.95)*(.30+.72*v)*(.86+.22*f3)*(.90+.12*sin(u.y*TAU_*160.+f.x*30.));}
 else if(K==39){vec4 v=vor(u*26.,vec2(26.),1.);float cr=smoothstep(.55,.62,rg(u*5.+3.,vec2(5.)));h=smoothstep(0.,.16,v.y)*(.62+.2*v.z)-cr*.18+f2*.2;c=vec3(.95,.90,.86)*(.42+.40*f1+.22*smoothstep(0.,.14,v.y))*(1.-.30*cr)*(.85+.25*f3);}
 else if(K==40){vec2 q=u*2.;q.x+=.5*mod(floor(q.y),2.);vec2 f=(fract(q)-.5)*2.;float r=length(f*vec2(1.25,1.)),a=atan(f.x,f.y);float pt=.34+.17*cos(a*6.)+.06*cos(a*12.);float m=smoothstep(.03,-.03,r-pt)*(1.-.7*smoothstep(.03,-.03,abs(r-pt*.55)-.03));float st=smoothstep(.05,.0,abs(abs(f.x)+abs(f.y)*.72-.80)-.035);float d=smoothstep(.09,.05,length(vec2(abs(f.x)-.62,abs(f.y)-.55)));m=max(m,max(st*.8,d));float w=.5+.5*sin((u.x+u.y)*TAU_*128.);h=.35+.5*m+.08*w;c=mix(vec3(.62),vec3(1.),m)*(.80+.20*w)*(.75+.35*f1);}
 else if(K==41){float po=vor(u*46.,vec2(46.),1.).x;h=.5+.16*f2+.10*(1.-po);c=vec3(.93,.90,.88)*(.86+.16*f1)*(.95+.08*f3)*(.97+.05*(1.-po));}else if(K==42){float br=fb(u*vec2(4.,72.)+7.,vec2(4.,72.)),sc=smoothstep(.93,1.,1.-vor(u*9.+f1*.4,vec2(9.),1.).x);h=.55+.10*br+.05*f2;c=vec3(.90,.93,1.)*(.80+.10*f1+.14*br)*(1.-.10*sc);}
 gl_FragColor=vec4(clamp(c,0.,1.),clamp(h,0.,1.));}`.replace(/TAU_/g, '6.2831853');
const NOISEFS = SYNTH.replace(/void main\(\)[\s\S]*$/, `void main(){vec2 u=vUv;vec4 r;for(int i=0;i<4;i++){float o=float(i)*13.7;vec2 w=vec2(fb(u*4.+o,vec2(4.)),fb(u*4.+o+5.,vec2(4.)))-.5;float v=fb(u*6.+w*(i==2?0.:2.2)+o,vec2(6.));r[i]=clamp((v-.5)*1.9+.5,0.,1.);}gl_FragColor=r;}`);

function synthTextures(renderer) {
  const rt = new THREE.WebGLRenderTarget(TEXN, TEXN, { depthBuffer: false }), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene();
  const vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: SYNTH, uniforms: { K: { value: 0 } }, depthTest: false, blending: THREE.NoBlending });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); sc.add(q);
  const data = new Uint8Array(TEXN * TEXN * 4 * NLAYER), one = new Uint8Array(TEXN * TEXN * 4);
  for (let i = 0; i < NLAYER; i++) { m.uniforms.K.value = i; renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, TEXN, TEXN, one); data.set(one, i * one.length); }
  const arr = new THREE.DataArrayTexture(data, TEXN, TEXN, NLAYER);
  arr.format = THREE.RGBAFormat; arr.type = THREE.UnsignedByteType; arr.wrapS = arr.wrapT = THREE.RepeatWrapping; arr.magFilter = THREE.LinearFilter; arr.minFilter = THREE.LinearMipmapLinearFilter; arr.generateMipmaps = true; arr.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); arr.needsUpdate = true;
  q.material = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: NOISEFS, depthTest: false, blending: THREE.NoBlending });
  renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, TEXN, TEXN, one);
  const nt = new THREE.DataTexture(one, TEXN, TEXN); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.anisotropy = 4; nt.needsUpdate = true;
  renderer.setRenderTarget(null); rt.dispose();
  return { arr, noise: nt };
}

/* ---------- Kit: every model in the world is built from this ---------- */
const _v = V3(), _m = new THREE.Matrix4(), _n3 = new THREE.Matrix3(), _e = new THREE.Euler();
class Kit {
  constructor(skin) { this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.ix = []; this.sk = skin ? [] : null; this.sw = skin ? [] : null; this.M = new THREE.Matrix4(); this.N = new THREE.Matrix3(); this.st = []; this.L = 0; this.C = [1, 1, 1]; this.E = 0; this.W = 0; this.X = 0; this.bone = 0; this.wf = null; this.warp = null; this.ao = .72; this.us = 1; this.cols = []; this.lights = []; this.doors = []; this.spots = []; this.looks = []; this.marks = {}; this.rich = Kit.RICH | 0; }
  t(layer, color = 0xffffff, em = 0, us = 1) { this.L = layer; this.C = rgb(color); this.E = clamp(em * 50, 0, 255); this.us = us; this.W = 0; this.X = 0; return this; }
  cut(w = 0) { this.X = 1; this.W = w; return this; }
  flow(sp = 1) { this.X = 2; this.W = clamp(sp * 90 / 255, 0, 1); return this; }
  push() { this.st.push(this.M.clone()); return this; }
  pop() { this.M.copy(this.st.pop()); this.N.getNormalMatrix(this.M); return this; }
  T(x, y, z) { this.M.multiply(_m.makeTranslation(x, y, z)); return this; }
  R(x, y, z) { this.M.multiply(_m.makeRotationFromEuler(_e.set(x, y, z, 'YXZ'))); this.N.getNormalMatrix(this.M); return this; }
  S(x, y = x, z = x) { this.M.multiply(_m.makeScale(x, y, z)); this.N.getNormalMatrix(this.M); return this; }
  at(x, y, z, ry, f) { this.push(); this.T(x, y, z); if (ry) this.R(0, ry, 0); f(this); this.pop(); return this; }
  get nv() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, u, v, sh = 1) {
    const e = this.M.elements, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
    const q = this.N.elements; let a = q[0] * nx + q[3] * ny + q[6] * nz, b = q[1] * nx + q[4] * ny + q[7] * nz, c = q[2] * nx + q[5] * ny + q[8] * nz; const l = 1 / (Math.sqrt(a * a + b * b + c * c) || 1);
    if (this.warp) { const w = this.warp(X, Y, Z); this.p.push(w[0], w[1], w[2]); } else this.p.push(X, Y, Z);
    this.n.push(a * l * 127, b * l * 127, c * l * 127, 0); this.u.push(u, v); const C = this.C; sh *= 255; this.c.push(Math.min(255, C[0] * sh), Math.min(255, C[1] * sh), Math.min(255, C[2] * sh), 255); this.m.push(this.L, this.E, this.W * 255, this.X);
    if (this.sk) { if (this.wf) { const w = this.wf(X, Y, Z); this.sk.push(w[0], w[1], 0, 0); this.sw.push(1 - w[2], w[2], 0, 0); } else { this.sk.push(this.bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); } }
    return this.nv - 1;
  }
  tri(a, b, c) { this.ix.push(a, b, c); }
  quad(a, b, c, d, sh = 1, uvs) { // corner arrays
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = 1 / (hyp(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
    const s = 1 / (LS[this.L] * this.us), U = hyp(ux, uy, uz) * s, V = hyp(vx, vy, vz) * s; const q = uvs || [0, 0, U, 0, U, V, 0, V]; const sb = Array.isArray(sh) ? sh : [sh, sh, sh, sh];
    const i = this.v(a[0], a[1], a[2], nx, ny, nz, q[0], q[1], sb[0]); this.v(b[0], b[1], b[2], nx, ny, nz, q[2], q[3], sb[1]); this.v(c[0], c[1], c[2], nx, ny, nz, q[4], q[5], sb[2]); this.v(d[0], d[1], d[2], nx, ny, nz, q[6], q[7], sb[3]); this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  /* box: x,z centre, y base. tp = top taper */
  box(x, y, z, w, h, d, tp = 1, tz = tp) { if (this.town && h > 0) { const e = this.reach(x, y, z, w / 2, d / 2, h); if (e) { y -= e; h += e; } }
    if (this.rich && !this.plainbox && this.bevel(x, y, z, w, h, d, tp, tz)) return this; const a = w / 2, b = d / 2, A = a * tp, B = b * tz, Y = y + h, o = this.ao; const s = [o, o, 1, 1];
    this.quad([x - a, y, z + b], [x + a, y, z + b], [x + A, Y, z + B], [x - A, Y, z + B], s); this.quad([x + a, y, z - b], [x - a, y, z - b], [x - A, Y, z - B], [x + A, Y, z - B], s);
    this.quad([x + a, y, z + b], [x + a, y, z - b], [x + A, Y, z - B], [x + A, Y, z + B], s); this.quad([x - a, y, z - b], [x - a, y, z + b], [x - A, Y, z + B], [x - A, Y, z - B], s);
    this.quad([x - A, Y, z + B], [x + A, Y, z + B], [x + A, Y, z - B], [x - A, Y, z - B]); this.quad([x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b], o); return this;
  }
  /* a box nobody made with a ruler: edges worn off, corners a little out of true */
  bevel(x, y, z, w, h, d, tp, tz) {
    if (h < 0) { return false; } const mn = Math.min(w * Math.max(tp, .3), h, d * Math.max(tz, .3)); if (mn < .012 || tp < .05 || tz < .05) return false; const L = this.L, st = L === T.stone || L === T.rock || L === T.flag || L === T.brick || L === T.cobble || L === T.ash, wd = L === T.plank || L === T.bark, bv = Math.min(mn * (st ? .10 : wd ? .09 : .11), st ? .06 : .035), jt = st ? Math.min(mn * .07, .06) : wd ? Math.min(mn * .035, .014) : 0, o = this.ao, a = w / 2, b = d / 2, q = this.nv * .37;
    const c = [], J = (i, e) => jt ? (hash2(i * 3.1 + e * 7.7 + w * 13, q + d * 9 + h * 5) - .5) * 2 * jt : 0; for (let i = 0; i < 8; i++) { const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1, t = sy > 0 ? tp : 1, u = sy > 0 ? tz : 1; c.push([x + sx * a * t + J(i, 0), y + (sy > 0 ? h : 0) + J(i, 1) * (sy > 0 ? 1 : 0), z + sz * b * u + J(i, 2), sx, sy, sz]); }
    const X = [], YY = [], Z = []; for (const p of c) { const [px, py, pz, sx, sy, sz] = p; X.push([px, py - sy * bv, pz - sz * bv]); YY.push([px - sx * bv, py, pz - sz * bv]); Z.push([px - sx * bv, py - sy * bv, pz]); } const S = i => i & 2 ? 1 : o, F = (P, i0, i1, i2, i3, Q = P, k0 = i0, k1 = i1) => this.quad(P[i0], P[i1], Q[i2], Q[i3], [S(i0), S(i1), S(i2), S(i3)]);
    const rc = this.rec && { b: 1, v: this.nv, i: this.ix.length }; F(Z, 4, 5, 7, 6); F(Z, 1, 0, 2, 3); F(X, 5, 1, 3, 7); F(X, 0, 4, 6, 2); F(YY, 6, 7, 3, 2); F(YY, 0, 1, 5, 4);
    const E_ = (P, i, j, Q, k, l, hi = 1.12) => this.quad(P[i], P[j], Q[k], Q[l], [S(i) * hi, S(j) * hi, S(k) * hi, S(l) * hi]);
    E_(Z, 5, 7, X, 7, 5); this.ix.length; E_(X, 4, 6, Z, 6, 4); E_(X, 1, 3, Z, 3, 1); E_(Z, 0, 2, X, 2, 0); E_(Z, 6, 7, YY, 7, 6); E_(YY, 2, 3, Z, 3, 2); E_(X, 7, 3, YY, 3, 7); E_(YY, 6, 2, X, 2, 6); E_(YY, 4, 5, Z, 5, 4, .9); E_(Z, 0, 1, YY, 1, 0, .9); E_(YY, 5, 1, X, 1, 5, .9); E_(X, 0, 4, YY, 4, 0, .9);
    for (let i = 0; i < 8; i++) { const [, , , sx, sy, sz] = c[i], f = sx * sy * sz > 0, n = .577, A = X[i], B = f ? YY[i] : Z[i], C = f ? Z[i] : YY[i], v0 = this.v(A[0], A[1], A[2], sx * n, sy * n, sz * n, 0, 0, S(i)); this.v(B[0], B[1], B[2], sx * n, sy * n, sz * n, .1, 0, S(i)); this.v(C[0], C[1], C[2], sx * n, sy * n, sz * n, 0, .1, S(i)); this.ix.push(v0, v0 + 1, v0 + 2); } if (rc) { rc.n = this.ix.length - rc.i; this.rec.push(rc); } return true;
  }
  /* round off a turned profile: gentle bends become curves, sharp ones get a worn edge */
  prof(pr) {
    const n = pr.length; if (n < 2 || n > 24) return pr; const seg = i => hyp(pr[i + 1][0] - pr[i][0], pr[i + 1][1] - pr[i][1]), dir = i => { const l = seg(i) || 1; return [(pr[i + 1][0] - pr[i][0]) / l, (pr[i + 1][1] - pr[i][1]) / l]; }, T0 = []; for (let i = 0; i < n; i++) { if (i === 0 || i === n - 1) { T0.push(null); continue; } const a = dir(i - 1), b = dir(i), c = a[0] * b[0] + a[1] * b[1]; if (seg(i - 1) < 1e-3 || seg(i) < 1e-3) { T0.push(0); continue; } if (c > .52) { const l = hyp(a[0] + b[0], a[1] + b[1]) || 1; T0.push([(a[0] + b[0]) / l, (a[1] + b[1]) / l]); } else T0.push(0); }
    const out = [], rm = Math.max(...pr.map(p => p[0])); for (let i = 0; i < n - 1; i++) { const l = seg(i), d = dir(i), A = pr[i], B = pr[i + 1], e = Math.min(l * .16, rm * .07, .05); const sA = T0[i] === 0 && l > 1e-3, sB = T0[i + 1] === 0 && l > 1e-3, p0 = sA ? [A[0] + d[0] * e, A[1] + d[1] * e] : A, p1 = sB ? [B[0] - d[0] * e, B[1] - d[1] * e] : B; if (!out.length || sA) out.push(p0); const ta = T0[i] || d, tb = T0[i + 1] || d; if (T0[i] || T0[i + 1]) for (let q = 1; q < 4; q++) { const t = q / 4, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2, m = hyp(p1[0] - p0[0], p1[1] - p0[1]), ma = T0[i] ? Math.min(m, seg(i - 1) * 1.5) : m, mb = T0[i + 1] ? Math.min(m, seg(i + 1) * 1.5) : m; out.push([Math.max(0, h0 * p0[0] + h1 * ta[0] * ma + h2 * p1[0] + h3 * tb[0] * mb), h0 * p0[1] + h1 * ta[1] * ma + h2 * p1[1] + h3 * tb[1] * mb]); } out.push(p1); } return out;
  }
  /* walls and footings on a hillside go down until they meet it. Returns how much further to go */
  reach(x, y, z, a, b, h) {
    if (this.wf || !FOOT.has(this.L)) return 0; const e = this.M.elements, sy = e[5]; if (sy < .2 || Math.abs(e[1]) > .01 * sy || Math.abs(e[9]) > .01 * sy) return 0; if (h * sy < (this.L === T.plank || this.L === T.bark ? .9 : .1)) return 0; const Y = e[5] * y + e[13]; let lo = 1e9, hi = -1e9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const px = x + i * a, pz = z + j * b, q = Y - heightAt(e[0] * px + e[8] * pz + e[12], e[2] * px + e[10] * pz + e[14]); if (q < lo) lo = q; if (q > hi) hi = q; } return lo < .7 && hi > .06 && hi < 7 ? (hi + .25) / sy : 0;
  }
  sbox(x, y, z, w, h, d, tp) { this.box(x, y, z, w, h, d, tp); return this.solid(x, y, z, w, h, d); }
  /* beam between two points */
  beam(a, b, w, d = w) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hyp(dx, dy, dz); this.push(); this.T(a[0], a[1], a[2]); this.R(Math.acos(clamp(dy / l, -1, 1)), Math.atan2(dx, dz), 0); this.box(0, 0, 0, w, l, d); this.pop(); return this; }
  grid(nu, nv, f, o = {}) {
    const P = [], W = nu + 1; for (let j = 0; j <= nv; j++)for (let i = 0; i <= nu; i++)P.push(f(i / nu, j / nv));
    const base = this.nv, ul = o.ul || 1, vl = o.vl || 1; if (this.rec) this.rec.push({ g: 1, v: base, i: this.ix.length, nu, nv, w: o.wrap ? 1 : 0 });
    for (let j = 0; j <= nv; j++)for (let i = 0; i <= nu; i++) {
      const p = P[j * W + i]; let i0 = i - 1, i1 = i + 1; if (o.wrap) { if (i0 < 0) i0 = nu - 1; if (i1 > nu) i1 = 1; } else { i0 = Math.max(0, i0); i1 = Math.min(nu, i1); }
      const a = P[j * W + i0], b = P[j * W + i1], c = P[Math.max(0, j - 1) * W + i], d = P[Math.min(nv, j + 1) * W + i];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
      let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; if (nx * nx + ny * ny + nz * nz < 1e-12) { const q = o.pole ? o.pole(p, j) : [0, j ? 1 : -1, 0]; nx = q[0]; ny = q[1]; nz = q[2]; }
      if (o.flip) { nx = -nx; ny = -ny; nz = -nz; } if (o.col) this.C = o.col(i / nu, j / nv, p);
      this.v(p[0], p[1], p[2], nx, ny, nz, i / nu * ul, j / nv * vl, o.sh ? o.sh(i / nu, j / nv, p) : 1);
    }
    for (let j = 0; j < nv; j++)for (let i = 0; i < nu; i++) { const a = base + j * W + i; this.ix.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); } return this;
  }
  tile(len) { return Math.max(1, Math.round(len / (LS[this.L] * this.us))); }
  lathe(x, y, z, pr, s = 12, o = {}) { if (this.town && pr[0][0] > .12 && pr[1] && pr[1][1] > pr[0][1]) { const e = this.reach(x, y + pr[0][1], z, pr[0][0] * .8, pr[0][0] * .8, pr[pr.length - 1][1] - pr[0][1]); if (e) { pr = pr.slice(); pr[0] = [pr[0][0], pr[0][1] - e]; } }
    if (o.hard) { for (let i = 0; i < pr.length - 1; i++)this.lathe(x, y, z, [pr[i], pr[i + 1]], s, { ...o, hard: 0, raw: s < 9 }); return this; }
    if (this.rich && !o.raw) { pr = this.prof(pr); if (s > 6) s = Math.max(s, Math.min(44, Math.round(s * 1.55))); else if (!o.keep) s = 10; }
    let R = 0, len = 0; pr.forEach((p, i) => { R = Math.max(R, p[0]); if (i) len += hyp(p[0] - pr[i - 1][0], p[1] - pr[i - 1][1]); }); const n = pr.length - 1, sw = o.sweep || TAU, a0 = o.a0 || 0;
    return this.grid(s, n, (u, v) => { const p = pr[Math.round(v * n)], a = a0 + u * sw; return [x + Math.cos(a) * p[0], y + p[1], z + Math.sin(a) * p[0]]; }, { wrap: !o.sweep, ul: this.tile(R * sw), vl: len / (LS[this.L] * this.us), sh: o.sh, col: o.col, pole: (p, j) => [0, j ? 1 : -1, 0] });
  }
  cyl(x, y, z, r0, r1, h, s = 10, cap = true) { if (this.rich && cap && r1 > 0 && h > 0) return this.lathe(x, y, z, [[r0 * .9, -.001], [r0, 0], [r1, h], [0, h + 1e-4]], s, { sh: (u, v) => lerp(this.ao, 1, smooth(.05, .5, v)) }); this.lathe(x, y, z, [[r0, 0], [r1, h]], s, { sh: (u, v) => v < .5 ? this.ao : 1 }); if (cap) { if (r1 > 0) this.lathe(x, y, z, [[r1, h], [0, h + 1e-4]], s); } return this; }
  ball(x, y, z, rx, ry = rx, rz = rx, s = 12, f, o = {}) { if (this.rich && s < 40) { s = Math.round(s * 1.5); if (o.nv) o = { ...o, nv: Math.round(o.nv * 1.35) }; } const ns = o.nv || Math.max(4, (s * .7) | 0); return this.grid(s, ns, (u, v) => { const a = u * TAU, b = (v - .5) * PI, cb = Math.cos(b), d = [Math.cos(a) * cb, Math.sin(b), Math.sin(a) * cb]; const k = f ? f(d) : 1; return [x + d[0] * rx * k, y + d[1] * ry * k, z + d[2] * rz * k]; }, { wrap: 1, ul: this.tile(rx * TAU), vl: Math.max(1, ry * PI / (LS[this.L] * this.us)), sh: o.sh || ((u, v) => lerp(this.ao, 1, v)), col: o.col }); }
  tube(pts, rs, s = 8, o = {}) { // smooth tube through points
    if (this.rich) { s = s < 5 ? 6 : Math.round(s * 1.4); if (o.n) o = { ...o, n: Math.round(o.n * 1.3) }; }
    const C = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], p[2]))) : new THREE.LineCurve3(V3(...pts[0]), V3(...pts[1])); const n = o.n || Math.max(2, (pts.length - 1) * 4), fr = [];
    let A = null; for (let i = 0; i <= n; i++) { const t = i / n, p = C.getPoint(t), d = C.getTangent(t); if (!A) { A = Math.abs(d.y) > .9 ? V3(1, 0, 0) : V3(0, 1, 0); } A = A.clone().addScaledVector(d, -A.dot(d)).normalize(); fr.push([p, A, V3().crossVectors(A, d)]); }
    const R = t => { if (typeof rs === 'number') return rs; if (typeof rs === 'function') return rs(t); const k = t * (rs.length - 1), i = Math.min(rs.length - 2, k | 0); return lerp(rs[i], rs[i + 1], k - i); }; const len = C.getLength(), rm = R(.3);
    this.grid(s, n, (u, v) => { const F = fr[Math.round(v * n)], r = R(v) * (o.f ? o.f(u, v) : 1), a = u * TAU, c = Math.cos(a) * r, q = Math.sin(a) * r; return [F[0].x + F[1].x * c + F[2].x * q, F[0].y + F[1].y * c + F[2].y * q, F[0].z + F[1].z * c + F[2].z * q]; }, { wrap: 1, ul: this.tile(rm * TAU), vl: len / (LS[this.L] * this.us), sh: o.sh });
    if (!o.open) for (const e of [0, n]) { const F = fr[e], r = R(e / n); if (r > .015) { const d = C.getTangent(e / n).multiplyScalar(e ? 1 : -1), i = this.v(F[0].x + d.x * r * .5, F[0].y + d.y * r * .5, F[0].z + d.z * r * .5, d.x, d.y, d.z, 0, 0); for (let k = 0; k < s; k++) { const a = k / s * TAU, b = (k + 1) / s * TAU; const P = q => this.v(F[0].x + (F[1].x * Math.cos(q) + F[2].x * Math.sin(q)) * r, F[0].y + (F[1].y * Math.cos(q) + F[2].y * Math.sin(q)) * r, F[0].z + (F[1].z * Math.cos(q) + F[2].z * Math.sin(q)) * r, d.x, d.y, d.z, .2, .2); const m = P(a), l = P(b); this.ix.push(i, m, l); } } } return this;
  }
  /* gable roof, ridge along z; w,d include overhang; cv = concave sag */
  roof(x, y, z, w, d, h, cv = 0, th = .18) {
    const a = w / 2, b = d / 2, n = cv ? 4 : 1; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const f = t => [x + s * a * (1 - t), y + h * t - cv * Math.sin(t * PI) * h]; const p = f(i / n), q = f((i + 1) / n); const zz = [z + b, z - b]; const Q = (dy, sh) => s > 0 ? this.quad([p[0], p[1] + dy, zz[0]], [p[0], p[1] + dy, zz[1]], [q[0], q[1] + dy, zz[1]], [q[0], q[1] + dy, zz[0]], sh, this.ruv(d, w, h, i, n)) : this.quad([p[0], p[1] + dy, zz[1]], [p[0], p[1] + dy, zz[0]], [q[0], q[1] + dy, zz[0]], [q[0], q[1] + dy, zz[1]], sh, this.ruv(d, w, h, i, n)); Q(th, 1); Q(0, .4); for (const e of [0, 1]) this.quad([p[0], p[1], zz[e]], [q[0], q[1], zz[e]], [q[0], q[1] + th, zz[e]], [p[0], p[1] + th, zz[e]], .6); if (!i) this.quad([p[0], p[1], zz[0]], [p[0], p[1], zz[1]], [p[0], p[1] + th, zz[1]], [p[0], p[1] + th, zz[0]], .6); } return this;
  }
  ruv(d, w, h, i, n) { const s = 1 / (LS[this.L] * this.us), l = hyp(w / 2, h) * s; return [0, l * i / n, d * s, l * i / n, d * s, l * (i + 1) / n, 0, l * (i + 1) / n]; }
  gable(x, y, z, w, h, cv = 0) { const n = cv ? 4 : 1; for (let i = 0; i < n; i++) { const f = t => [w / 2 * (1 - t), h * t - cv * Math.sin(t * PI) * h], p = f(i / n), q = f((i + 1) / n); this.quad([x - p[0], y + p[1], z], [x + p[0], y + p[1], z], [x + q[0], y + q[1], z], [x - q[0], y + q[1], z]); } return this; }
  /* flat cut-out card; nrm = shading normal in the current frame */
  card(x, y, z, w, h, rx = 0, ry = 0, rz = 0, nrm) {
    const keep = this.N; this.push(); this.T(x, y, z); this.N = new THREE.Matrix3(); this.R(rx, ry, rz); if (nrm) this.N = keep; const b = this.nv, n = nrm || [0, 0, 1];
    this.v(-w / 2, 0, 0, n[0], n[1], n[2], 0, 0, .75); this.v(w / 2, 0, 0, n[0], n[1], n[2], 1, 0, .75); this.v(w / 2, h, 0, n[0], n[1], n[2], 1, 1); this.v(-w / 2, h, 0, n[0], n[1], n[2], 0, 1);
    this.N = keep; this.ix.push(b, b + 1, b + 2, b, b + 2, b + 3); this.pop(); return this;
  }
  ring(x, y, z, R, r, s = 20, t = 6, rx = 0) { this.push(); this.T(x, y, z); this.R(rx, 0, 0); this.grid(s, t, (u, v) => { const a = u * TAU, b = v * TAU; return [Math.cos(a) * (R + r * Math.cos(b)), r * Math.sin(b), Math.sin(a) * (R + r * Math.cos(b))]; }, { ul: this.tile(R * TAU), vl: 1 }); this.pop(); return this; }
  /* eye ball looking along +z */
  eye(x, y, z, r, kind = T.eye, em = .25, col = 0xffffff) { this.t(kind, col, em); this.grid(16, 12, (u, v) => { const a = (u - .5) * PI, b = (v - .5) * PI; return [x + Math.sin(a) * Math.cos(b) * r, y + Math.sin(b) * r, z + Math.cos(a) * Math.cos(b) * r]; }, { flip: 1 }); return this; }
  /* registered gameplay data, in current transform */
  wp(x, y, z) { const e = this.M.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }
  get yaw() { return Math.atan2(this.M.elements[8], this.M.elements[10]); }
  get sc() { const e = this.M.elements; return hyp(e[0], e[1], e[2]); }
  solid(x, y, z, w, h, d, dy = 0) { const p = this.wp(x, y, z), s = this.sc; this.cols.push({ x: p[0], z: p[2], y0: p[1], y1: p[1] + h * s, hx: w / 2 * s, hz: d / 2 * s, a: this.yaw, dy: dy * s, r: hyp(w, d) / 2 * s, b: 1 }); return this; }
  round(x, y, z, r, h) { const p = this.wp(x, y, z), s = this.sc; this.cols.push({ x: p[0], z: p[2], y0: p[1], y1: p[1] + h * s, r: r * s }); return this; }
  light(x, y, z, col, r, k = 1, fl = .15) { const p = this.wp(x, y, z); this.lights.push({ x: p[0], y: p[1], z: p[2], c: rgb(col), r: r * Math.max(1, this.sc), k, fl, ph: this.lights.length * 1.7 }); return this; }
  door(id, x, y, z, label) { const p = this.wp(x, y, z); this.doors.push({ id, x: p[0], y: p[1], z: p[2], a: this.yaw, label }); return this; }
  spot(kind, x, y, z, data) { const p = this.wp(x, y, z); this.spots.push({ kind, x: p[0], y: p[1], z: p[2], a: this.yaw, ...data }); return this; }
  look(x, y, z, r, title, text) { const p = this.wp(x, y, z); this.looks.push({ x: p[0], y: p[1], z: p[2], r, title, text }); return this; }
  /* how much sky each corner of the model can see: a coarse voxel copy of it is felt around in */
  bake(o = {}) {
    const n = this.nv; if (!n || n > 400000) return this; const P = this.p, x0 = [1e9, 1e9, 1e9], x1 = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { const a = i % 3, v = P[i]; if (v < x0[a]) x0[a] = v; if (v > x1[a]) x1[a] = v; } const ext = Math.max(x1[0] - x0[0], x1[1] - x0[1], x1[2] - x0[2], .01), cs = Math.max(o.cs || 0, ext / (o.res || 46)), nx = Math.ceil((x1[0] - x0[0]) / cs) + 3, ny = Math.ceil((x1[1] - x0[1]) / cs) + 3, nz = Math.ceil((x1[2] - x0[2]) / cs) + 3; if (nx * ny * nz > 9e6) return this; const G = new Uint8Array(nx * ny * nz), I = this.ix, ox = x0[0] - cs, oy = x0[1] - cs, oz = x0[2] - cs, ic = 1 / cs;
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], m = Math.min(60, Math.ceil(Math.max(Math.abs(ux), Math.abs(uy), Math.abs(uz), Math.abs(vx), Math.abs(vy), Math.abs(vz)) * ic * 1.25)) || 1; for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m; G[((P[a + 1] + uy * u + vy * v - oy) * ic | 0) * nx * nz + ((P[a + 2] + uz * u + vz * v - oz) * ic | 0) * nx + ((P[a] + ux * u + vx * v - ox) * ic | 0)] = 1; } }
    const D = Kit.AOD, gy = o.ground, k = o.k || .62, N = this.n, C = this.c, M = this.m; for (let i = 0; i < n; i++) { if (M[i * 4 + 1] > 28) continue; const a = i * 3, qx = N[i * 4] / 127, qy = N[i * 4 + 1] / 127, qz = N[i * 4 + 2] / 127, X = P[a] - ox, Y = P[a + 1] - oy, Z = P[a + 2] - oz; let s = 0, w = 0; for (const d of D) { const dn = d[0] * qx + d[1] * qy + d[2] * qz; if (dn < .18) continue; const wt = dn * d[3]; w += wt; const ex = X + qx * cs * .9 + d[0] * cs * d[4], ey = Y + qy * cs * .9 + d[1] * cs * d[4], ez = Z + qz * cs * .9 + d[2] * cs * d[4]; if (gy !== undefined && ey + oy < gy) { s += wt * .55; continue; } const ii = ex * ic | 0, jj = ey * ic | 0, kk = ez * ic | 0; if (ex < 0 || ey < 0 || ez < 0 || ii >= nx || jj >= ny || kk >= nz) continue; if (G[jj * nx * nz + kk * nx + ii]) s += wt; } const f = w ? 1 - k * Math.pow(s / w, .8) : 1, g = i * 4; C[g] *= f; C[g + 1] *= f; C[g + 2] = Math.min(255, C[g + 2] * (f + (1 - f) * .12)); } return this;
  }
  /* the same thing from further off: same outline, same colours, a fraction of the points. Never a different model */
  thin(target) {
    const o = new Kit(this.sk ? 1 : 0), P = this.p, I = this.ix, M = this.m, S0 = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const a = i % 3; if (P[i] < S0[a]) S0[a] = P[i]; if (P[i] > S0[a + 3]) S0[a + 3] = P[i]; } const S = hyp(S0[3] - S0[0], S0[4] - S0[1], S0[5] - S0[2]) || 1, R = (this.rec || []).slice().sort((a, b) => a.i - b.i);
    const copy = (v, c, s) => { const b = v * 3, q = v * 4; if (c) o.p.push(c[0] + (P[b] - c[0]) * s, c[1] + (P[b + 1] - c[1]) * s, c[2] + (P[b + 2] - c[2]) * s); else o.p.push(P[b], P[b + 1], P[b + 2]); for (let j = 0; j < 4; j++) { o.n.push(this.n[q + j]); o.c.push(this.c[q + j]); o.m.push(M[q + j]); if (this.sk) { o.sk.push(this.sk[q + j]); o.sw.push(this.sw[q + j]); } } o.u.push(this.u[v * 2], this.u[v * 2 + 1]); return o.p.length / 3 - 1; };
    const G = [], B = [], F = [], raw = []; let at = 0; for (const r of R) { if (r.i < at) continue; for (let i = at; i < r.i; i++) raw.push(I[i]); if (r.g) { const N = (r.nu + 1) * (r.nv + 1), b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let v = r.v; v < r.v + N; v++) for (let a = 0; a < 3; a++) { const x = P[v * 3 + a]; if (x < b[a]) b[a] = x; if (x > b[a + 3]) b[a + 3] = x; } r.s = hyp(b[3] - b[0], b[4] - b[1], b[5] - b[2]); r.c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; r.cut = M[r.v * 4 + 3] === 1; r.em = M[r.v * 4 + 1] > 40; G.push(r); at = r.i + r.nu * r.nv * 6; } else if (r.f) { F.push(r); at = r.i + r.n; } else { const a = r.v * 3, b = (r.v + 6) * 3; r.s = Math.max(hyp(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), .01); B.push(r); at = r.i + r.n; } } for (let i = at; i < I.length; i++) raw.push(I[i]);
    const mp = new Map(); for (const v of raw) { let q = mp.get(v); if (q === undefined) mp.set(v, q = copy(v)); o.ix.push(q); }
    const cards = G.filter(r => r.cut || (r.s < S * .10 && !r.w && r.nu * r.nv < 60)), sol = G.filter(r => !cards.includes(r)); for (const r of F) r.f(o, Math.max(60, target * .75 / F.length)); const left = Math.max(target * .5, target - F.length * target * .75 - mp.size / 2);
    const nc = Math.max(8, left * (sol.length ? .5 : .9) / 2 | 0), st = Math.max(1, cards.length / nc), sc = Math.min(2.5, Math.pow(st, .46)); for (let q = 0; q < cards.length; q += st) { const r = cards[Math.min(cards.length - 1, (q + hash2(q * 1.7, cards.length) * (st - 1)) | 0)], W = r.nu + 1, k = sc * (r.cut ? 1.04 : .9), a = copy(r.v, r.c, k), b = copy(r.v + r.nu, r.c, k), c = copy(r.v + r.nv * W + r.nu, r.c, k), d = copy(r.v + r.nv * W, r.c, k); o.ix.push(a, b, c, a, c, d); }
    const T0 = left - Math.min(cards.length, nc) * 2; let f = .62, dl = .012, plan; for (let it = 0; it < 16; it++) { let n = 0; plan = []; for (const r of sol) { if (r.s < S * dl && !(r.em && r.s > S * dl * .5)) continue; const e = clamp(r.s / (S * .35), .35, 1), nu = Math.min(r.nu, Math.max(r.w ? (r.s > S * .16 ? 6 : 3) : 1, Math.round(r.nu * f * e))), nv = Math.min(r.nv, Math.max(r.w && r.nv > 3 ? (r.s > S * .16 && r.nv > 5 ? 3 : 2) : 1, Math.round(r.nv * f * (r.w && r.nv > 5 ? Math.max(.5, e) : e)))); n += nu * nv * 2; plan.push([r, nu, nv]); } for (const r of B) if (r.s > S * dl * 1.4) { n += 12; plan.push([r]); } if (n <= T0) break; f *= .82; dl = Math.min(.13, dl * 1.32); }
    for (const [r, nu, nv] of plan) { if (r.b) { const m2 = new Map(); for (let i = 0; i < 36; i++) { const v = I[r.i + i]; let q = m2.get(v); if (q === undefined) m2.set(v, q = copy(v)); o.ix.push(q); } continue; } const W = r.nu + 1, b = o.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) copy(r.v + Math.round(j * r.nv / nv) * W + Math.round(i * r.nu / nu)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; o.ix.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } } return o;
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(new Uint8Array(this.m), 4));
    if (this.sk) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.sk), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(this.sw), 4)); }
    g.setIndex(new THREE.BufferAttribute(this.nv > 65535 ? new Uint32Array(this.ix) : new Uint16Array(this.ix), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); this.p = this.n = this.u = this.c = this.m = this.ix = null; return g;
  }
}
const FOOT = new Set(['stone', 'brick', 'plaster', 'plank', 'bark', 'cobble', 'flag', 'rock', 'marble', 'ash', 'metal'].map(n => T[n])); Kit.RICH = 0; Kit.AOD = []; for (let i = 0; i < 22; i++) { const y = 1 - (i + .5) / 11, a = i * 2.39996, r = Math.sqrt(1 - y * y); for (const [d, w] of [[1.7, 1], [3.6, .6], [7, .32]]) Kit.AOD.push([Math.cos(a) * r, y, Math.sin(a) * r, w, d]); }
const richly = (on, f) => { const q = Kit.RICH; Kit.RICH = on; try { return f(); } finally { Kit.RICH = q; } };
/* sculpting: list of [dirx,diry,dirz, radius, amount, stretchX, stretchY] pushes on a sphere */
function sculpt(list) { const F = list.map(f => { const l = hyp(f[0], f[1], f[2]); return [f[0] / l, f[1] / l, f[2] / l, f[3], f[4], f[5] || 1, f[6] || 1]; }); return d => { let k = 1; for (const f of F) { const dt = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; if (dt < .1) continue; const x = (d[0] - f[0]) / f[5], y = (d[1] - f[1]) / f[6], z = d[2] - f[2]; k += f[4] * Math.exp(-(x * x + y * y + z * z) / (f[3] * f[3])); } return k; }; }
