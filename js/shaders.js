'use strict';
/* ---------- shared uniforms: every material points at this object ---------- */
const NL = 12;
const U = {
  tArr: { value: null }, tNoise: { value: null }, tH: { value: null }, tN: { value: null }, tW1: { value: null }, tW2: { value: null }, tTint: { value: null }, tStyle: { value: null }, tGlow: { value: null }, tFlow: { value: null }, tShadow: { value: null },
  uTime: { value: 0 }, uCam: { value: V3() }, uPl: { value: V3() }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 1 },
  uKeyDir: { value: V3(.5, .6, .4).normalize() }, uKey: { value: V3() }, uAmbS: { value: V3() }, uAmbG: { value: V3() }, uRim: { value: V3() }, uFogC: { value: V3() }, uFogP: { value: new THREE.Vector4(.002, 0, 10, 0) },
  uSkyA: { value: V3() }, uSkyB: { value: V3() }, uSkyC: { value: V3() }, uSkyP: { value: new THREE.Vector4() }, uSkyQ: { value: new THREE.Vector4() }, uSpDir: { value: V3(0, .5, -1).normalize() }, uRealm: { value: 0 }, uFlash: { value: 0 }, uDawn: { value: 0 },
  uL: { value: [...Array(NL)].map(() => new THREE.Vector4(0, -9999, 0, 1)) }, uLC: { value: [...Array(NL)].map(() => V3()) }, uLS: { value: GLOSS }, uIn: { value: 0 },
};
const G_UNI = `precision highp float; precision highp sampler2DArray;
#define NL ${NL}
uniform sampler2DArray tArr; uniform sampler2D tNoise,tH,tN,tW1,tW2,tTint,tStyle,tGlow,tFlow,tShadow; uniform float uRealm,uTime,uShadowOn,uFlash,uDawn,uIn; uniform vec3 uCam,uPl,uKeyDir,uKey,uAmbS,uAmbG,uRim,uFogC,uSkyA,uSkyB,uSkyC,uSpDir; uniform vec4 uFogP,uSkyP,uSkyQ; uniform mat4 uShadowM; uniform vec4 uL[NL]; uniform vec3 uLC[NL]; uniform float uLS[${NLAYER}];`;
const G_HEIGHT = `float hRaw(ivec2 i){i=clamp(i,ivec2(0),ivec2(2047));return texelFetch(tH,i,0).r;}
float hAt(vec2 w){vec2 q=(w+2048.)*.5;vec2 f=fract(q);ivec2 i=ivec2(floor(q));return mix(mix(hRaw(i),hRaw(i+ivec2(1,0)),f.x),mix(hRaw(i+ivec2(0,1)),hRaw(i+ivec2(1,1)),f.x),f.y);}`;
const G_SKY = `float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 skyCol(vec3 d,float lod){
 float up=abs(d.y);vec2 p=d.xz/(up*.85+.30);float t=uTime*.0035;
 vec2 q=p*.115;float sw=uSkyP.x;q+=sw*.12*vec2(sin(p.y*2.1+t*8.),cos(p.x*2.4-t*6.));
 /* soft heaped cloud: a slow large shape, eaten away by finer ones. Only a breath of warp, or it turns to marbled paper */
 vec2 w=texture(tNoise,q*.31+vec2(t,-t*.6)).xy-.5;vec2 cq=q+w*.10+vec2(t*1.4,t*.5);
 float n=texture(tNoise,cq).x,n2=texture(tNoise,q*2.7+w*.12-vec2(t*2.,0.)).y,n4=texture(tNoise,q*7.1+w*.1+t*3.).x,n3=texture(tNoise,q*vec2(1.3,1.2)+7.7).w;
 float c=n*.60+n2*.26+n4*.14;float den=uSkyP.y;float cl=smoothstep(.55-den,.86-den*.6,c);
 /* cloud banks, each lit along the side that faces the moon */
 vec2 ld=uKeyDir.xz-d.xz;ld=ld/(length(ld)+.05)*.040;float ns=texture(tNoise,cq+ld).x;float lt=clamp((n-ns)*4.2+.42+(n4-.5)*.5,0.,1.);
 vec3 col=mix(uSkyB*.50+uSkyC*.06,uSkyA*.70,pow(smoothstep(.0,.72,up),.55));col*=.82+.36*n3;
 vec3 cc=mix(uSkyA*.9+uSkyB*.22,uSkyB*1.12+uSkyC*.26,lt*lt*(3.-2.*lt))*(.62+.75*n4);cc+=(uSkyB*.34+uSkyC*.24)*pow(cl,2.2)*smoothstep(.30,.72,n4*.6+n2*.4)*(.35+.9*lt);col=mix(col,cc,cl*.94);
 col+=mix(uSkyB,uSkyC,.65)*pow(4.*cl*(1.-cl),2.)*lt*.34;
 col+=uSkyC*pow(smoothstep(.50,.94,n3*.6+n4*.25+n2*.15),2.5)*smoothstep(.25,.6,c)*.50;
 {float md=max(dot(d,uKeyDir),0.);col+=mix(uSkyB,uSkyC,.55)*(pow(md,5.)*(.07+.20*cl)+pow(md,24.)*.10);}
 if(uSkyP.x>.5){float m=abs(sin((n*9.+n2*2.5+t*9.)));col+=mix(uSkyB,uSkyC,.4)*pow(1.-m,5.)*.75*(uSkyP.x-.5);}
 /* spiral galaxy */
 if(uSkyP.z>0.){vec3 f=normalize(uSpDir),s=normalize(cross(vec3(0,1,0),f)),u=cross(f,s);vec3 l=vec3(dot(d,s),dot(d,u),dot(d,f));if(l.z>0.){vec2 g=l.xy/l.z*1.5;float gr=length(g)+1e-3,ga=atan(g.y,g.x);float L=log(gr);float qx=ga/6.2831853+L*.55-uTime*.004;float c0=fract(qx)-.5;float along=ga*2.4-L*1.2+floor(qx)*3.1;float cid=floor(along),cf=fract(along)-.5;float h0=hs(vec2(cid,floor(qx)+9.));float k=smoothstep(1.9,.5,gr)*smoothstep(.015,.06,gr);vec2 bd=vec2(c0*3.4,cf*1.1);float dd=length(bd);float an2=atan(bd.y,bd.x);float ray=.6+.4*cos(an2*5.+h0*9.);float glow=exp(-dd*dd*9.)*(.5+.9*n4)+exp(-dd*dd*60.)*1.3*ray;col=mix(col,col*.25,smoothstep(1.9,.8,gr)*uSkyP.z*.85);vec3 bc=mix(vec3(.55,.55,1.1),vec3(1.15,.70,.38),step(.42,h0));col+=uSkyP.z*k*glow*bc*1.15;col+=uSkyP.z*exp(-gr*22.)*vec3(1.,.9,.8);}}
 /* stars */
 vec3 st=vec3(0.);for(int i=0;i<3;i++){float fi=float(i);vec2 g=(d.xz/(1.+up))*(i==0?96.:i==1?46.:15.);vec2 id=floor(g),f=fract(g)-.5;float h=hs(id+fi*31.);vec2 o=vec2(hs(id+3.+fi),hs(id+9.+fi))*.6-.3;vec2 e=f-o;float tw=.62+.38*sin(uTime*(1.+h*3.)+h*50.);float hu=hs(id+fi*7.+17.);vec3 sc=hu>.82?vec3(1.,.72,.48):hu>.5?vec3(.72,.82,1.):vec3(1.,.96,.88);float r=length(e);float s=i==2?smoothstep(.030,.0,r)*1.6+smoothstep(.16,.0,abs(e.x)+abs(e.y)*9.)*.55+smoothstep(.16,.0,abs(e.y)+abs(e.x)*9.)*.55:smoothstep(i==0?.11:.12,.0,r);st+=s*step(1.-uSkyP.w*(i==0?.34:i==1?.13:.30),h)*tw*(i==0?.6:1.3)*sc;}
 col+=st*lod*(1.-cl*.92)*(1.-uDawn);
 col+=uFlash*uSkyC*(.4+1.6*pow(1.-abs(n2*2.-1.),6.))*1.5;
 if(uDawn>0.){vec3 dw=mix(vec3(1.,.55,.28),vec3(.35,.30,.75),smoothstep(0.,.65,d.y));dw=mix(dw,vec3(1.,.72,.62),smoothstep(.45,.8,c)*.65);col=mix(col,dw,uDawn*.82);}
 if(uSkyQ.y>.01){vec3 au=vec3(0);for(int i=0;i<3;i++){float fi=float(i);vec2 k=d.xz/(d.y+.12)*(1.1+.35*fi);float wv=texture(tNoise,k*.045+vec2(uTime*.004,fi*.31)).x;float ln=abs(k.y*.32+sin(k.x*.8+wv*7.+uTime*.05)*.7-1.1+fi*.55);float cu=exp(-ln*ln*26.);float rays=.45+.9*texture(tNoise,vec2(k.x*.5+wv*.6,uTime*.02+fi*.3)).z;au+=cu*rays*mix(vec3(.30,1.,.22),vec3(.15,.75,.45),d.y);}col+=au*uSkyQ.y*smoothstep(.02,.25,d.y)*smoothstep(1.,.55,d.y)*1.15;}
 return col;}
vec3 skyFull(vec3 d){vec3 c=skyCol(d,1.);float h=smoothstep(-.03,uSkyQ.x,d.y);return mix(uFogC,c,h);}`;
const G_LIGHT = `float shadow(vec3 P,vec3 N){ if(uShadowOn<.5)return 1.; vec4 s=uShadowM*vec4(P+N*.12,1.);vec3 q=s.xyz*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;float r=0.;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)-.5;float z=texture(tShadow,q.xy+o*1.3/${'SHN'}.).r;r+=step(q.z-.0012,z);}r*=.25;vec2 e=abs(q.xy-.5)*2.;return mix(r,1.,smoothstep(.8,1.,max(e.x,e.y)));}
vec3 lit(vec3 P,vec3 N,vec3 V,vec3 alb,float gl,float sh,float wrap){
 float nl=dot(N,uKeyDir);vec3 d=uKey*max((nl+wrap)/(1.+wrap),0.)*sh+mix(uAmbG,uAmbS,N.y*.5+.5)*1.3+uRim*.16*max(0.,.4-nl);vec3 lo=vec3(0.);
 float pw=mix(6.,46.,gl);vec3 s=uKey*pow(max(dot(N,normalize(uKeyDir+V)),0.),pw)*gl*1.5*sh;
 float fr=pow(1.-clamp(dot(N,V),0.,1.),3.5);s+=uRim*fr*(.25+gl)*(.5+.5*N.y);
 for(int i=0;i<NL;i++){vec3 L=uL[i].xyz-P;float d2=dot(L,L),r2=uL[i].w*uL[i].w;if(d2<r2){float a=1.-d2/r2;a*=a;a*=1./(1.+d2*5./r2);L*=inversesqrt(d2+1e-4);vec3 k=uLC[i]*a;k=mix(vec3(dot(k,vec3(.34,.5,.16))),k,.80);lo+=k*max((dot(N,L)+.30)/1.30,0.)*2.15;s+=k*pow(max(dot(N,normalize(L+V)),0.),pw)*gl*2.2;}}
 /* lamplight fills a corner instead of burning a hole in it, and the dark between keeps some violet */
 float lq=max(lo.r,max(lo.g,lo.b));lo*=1./(1.+.34*lq);d+=lo*(1.+.10*uIn);d+=vec3(.030,.022,.058)*uIn*(1.4-N.y*.4)/(1.+2.*lq);
 return alb*d+s*(.35+.65*alb);}
vec3 fogit(vec3 c,vec3 P,float k){vec3 D=P-uCam;float l=length(D);float f=1.-exp(-pow(l*uFogP.x*k,1.35));float hf=uFogP.y*exp(-max(P.y-uFogP.z,0.)*.09)*(1.-exp(-l*.012));f=clamp(f+hf*(1.-f)*k,0.,1.);vec3 fc=uFogC*(1.+.9*pow(max(dot(D/max(l,.01),uKeyDir),0.),6.));return mix(c,fc,f);}
vec3 bmp(vec3 P,vec3 N,float h,float k){vec3 sx=dFdx(P),sy=dFdy(P);float hx=dFdx(h),hy=dFdy(h);vec3 a=cross(sy,N),b=cross(N,sx);float dt=dot(sx,a);vec3 g=sign(dt)*(hx*a+hy*b);return normalize(max(abs(dt),1e-7)*N-k*g);}`;

const VS_OBJ = `
#include <common>
#include <skinning_pars_vertex>
attribute vec4 aC,aM; varying vec3 vP,vN,vC; varying vec2 vU; flat varying vec4 vM; varying float vPh;
#ifdef PROP
uniform vec3 uCam;attribute vec4 iA,iB,iC;flat varying vec2 vLod;
#endif
#ifdef MORPH
attribute vec3 aSm,aOo;uniform vec4 uFaceM;
#endif
uniform float uTime; uniform vec3 uPl;
void main(){vec3 transformed=position;vec3 objectNormal=normal;vPh=0.;
#ifdef MORPH
transformed+=aSm*uFaceM.x+aOo*uFaceM.y;
#endif
#ifdef USE_SKINNING
mat4 bx=getBoneMatrix(skinIndex.x),by=getBoneMatrix(skinIndex.y);vec4 sv=bindMatrix*vec4(transformed,1.);vec4 s=bx*sv*skinWeight.x+by*sv*skinWeight.y;transformed=(bindMatrixInverse*s).xyz;mat4 sm=bindMatrixInverse*(bx*skinWeight.x+by*skinWeight.y)*bindMatrix;objectNormal=mat3(sm)*objectNormal;
#endif
#ifdef PROP
float c=cos(iB.x),s=sin(iB.x);vec3 q=transformed*iA.w;q.xz=vec2(q.x*c+q.z*s,-q.x*s+q.z*c);float fd=floor(iB.w)*.5,dw=1.-smoothstep(fd*.3,fd,q.y);q.y+=(q.x*iB.y+q.z*iB.z)*dw;vec3 n=objectNormal;n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);vec4 wp=vec4(q+iA.xyz,1.);n.y-=0.;n.xz-=vec2(iB.y,iB.z)*n.y*dw;vN=normalize(n);vPh=fract(iB.w);{float ld=distance(uCam.xz,iA.xz);vLod=vec2(iC.y>0.?1.-smoothstep(iC.x,iC.y,ld):0.,iC.w>0.?1.-smoothstep(iC.z,iC.w,ld):1.);}
float w=(aM.w>1.5&&aM.w<2.5)?0.:aM.z/255.;if(w>0.){float t=uTime*1.3+iA.x*.11+iA.z*.07;wp.xz+=w*vec2(sin(t)+.5*sin(t*2.7+wp.y*.4),cos(t*.9)+.4*sin(t*2.1+wp.x*.5))*.16;}
#else
vec4 wp=modelMatrix*vec4(transformed,1.);vN=mat3(modelMatrix)*objectNormal;float w=(aM.w>1.5&&aM.w<2.5)?0.:aM.z/255.;if(w>0.)wp.xz+=w*vec2(sin(uTime*1.6+wp.x*.7+wp.y*1.1),cos(uTime*1.3+wp.z*.6+wp.y))*.22;
#endif
vP=wp.xyz;vC=aC.rgb;vU=uv;vM=aM;gl_Position=projectionMatrix*viewMatrix*wp;
#ifdef MOONZ
gl_Position.z=1.2857*gl_Position.w-2285.7;
#endif
#ifdef VMODEL
gl_Position.z=gl_Position.z*.02-gl_Position.w*.97;
#endif
}`;
const FS_OBJ = G_UNI + G_LIGHT + `
varying vec3 vP,vN,vC; varying vec2 vU; flat varying vec4 vM; varying float vPh;
#ifdef SELF
uniform vec4 uSelf;
#endif
#ifdef PROP
flat varying vec2 vLod;
#endif
void main(){
#ifdef PROP
 if(vLod.x>0.||vLod.y<1.){float dz=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(dz<vLod.x||dz>=vLod.y)discard;}
#endif
 vec2 uu=vU;bool ps=vM.w>2.5;bool flow=vM.w>1.5&&!ps;if(flow)uu.y+=uTime*vM.z/90.;vec4 tx=ps?textureLod(tArr,vec3((floor(uu*48.)+.5)/48.,vM.x),2.6):texture(tArr,vec3(uu,vM.x));float d=max(length(uCam-vP),1e-4),n2=dot(vN,vN);vec3 V=(uCam-vP)/d,N=n2>1e-10?vN/sqrt(n2):V;
 if(ps){vec3 fn=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(fn,V)<0.)fn=-fn;if(dot(N,V)<-.15)N=-N;N=normalize(mix(N,fn,.62));}else if(vM.w>.5&&!flow){if(tx.a<.42)discard;if(dot(N,V)<-.3)N=-N;}else{if(dot(N,V)<-.15)N=-N;float bk=.050*(1.-smoothstep(10.,60.,d))*(FOGK<.9?0.:1.);if(bk>0.){vec2 ux=dFdx(uu),uy=dFdy(uu);vec3 sx=dFdx(vP),sy=dFdy(vP);float hx=textureGrad(tArr,vec3(uu+ux,vM.x),ux,uy).a-tx.a,hy=textureGrad(tArr,vec3(uu+uy,vM.x),ux,uy).a-tx.a;if(d<9.){float md=1.-smoothstep(3.,9.,d);vec2 u2=uu*3.7;float t0=textureGrad(tArr,vec3(u2,vM.x),ux*3.7,uy*3.7).a,tX=textureGrad(tArr,vec3(u2+ux*3.7,vM.x),ux*3.7,uy*3.7).a,tY=textureGrad(tArr,vec3(u2+uy*3.7,vM.x),ux*3.7,uy*3.7).a;hx+=(tX-t0)*.32*md;hy+=(tY-t0)*.32*md;tx.rgb*=mix(1.,.80+.40*t0,md*.8);}vec3 a=cross(sy,N),b=cross(N,sx);float dt=dot(sx,a);vec3 g=sign(dt)*(hx*a+hy*b);N=normalize(max(abs(dt),1e-7)*N-bk*g);}}
 vec3 alb=pow(tx.rgb,vec3(1.2))*vC*1.3;
#ifdef PROP
 alb*=.78+.44*vPh;
#endif
 int L=int(vM.x+.5);float gl=uLS[L]*(vM.w>.5&&!ps?1.:.35+.8*tx.a);float sh=shadow(vP,N);
 if(ps)gl*=.45;vec3 c=lit(vP,N,V,alb,gl,sh,vM.w>.5&&!ps?.7:.15);

 if(vM.w>.5&&vM.w<1.5){float bl=pow(max(dot(-V,uKeyDir),0.),3.)*.8+max(-dot(N,uKeyDir),0.)*.28;c+=alb*vec3(1.05,1.15,.75)*uKey*bl*sh;}
 if(L==${T.skin}||L==${T.face}){float nl=dot(N,uKeyDir);c+=alb*uKey*vec3(.34,.10,.05)*smoothstep(-.45,.1,nl)*smoothstep(.55,.1,nl)*sh;}
 float em=vM.y/50.*(1.-.42*uIn);c+=tx.rgb*vC*em*1.35;
#ifdef SELF
 c=mix(c,uSelf.rgb,uSelf.a);
#endif
 if(ps){vec2 bp=mod(floor(gl_FragCoord.xy*.5),4.);float by=mod(bp.x*2.+bp.y*3.+mod(floor(bp.x*.5)+floor(bp.y*.5),2.)*5.,16.)/16.;c=sqrt(max(c,0.));c=floor(c*22.+by)/22.;c*=c;}
 c=fogit(c,vP,FOGK*(1.-.45*clamp(em,0.,1.)));float ok=dot(c,vec3(1.));if(!(ok>=0.&&ok<1e4))c=uFogC;gl_FragColor=vec4(c,1.);}`;
const FS_DEPTH = `precision highp float;precision highp sampler2DArray;uniform sampler2DArray tArr;varying vec2 vU;flat varying vec4 vM;void main(){if(vM.w>.5&&vM.w<1.5&&texture(tArr,vec3(vU,vM.x)).a<.42)discard;gl_FragColor=vec4(gl_FragCoord.z);}`;

const VS_TER = `precision highp float;attribute vec4 iN;varying vec3 vP;uniform sampler2D tH;uniform vec3 uCam;${G_HEIGHT}
void main(){vec2 g=position.xz;vec2 w=iN.xy+g*iN.z;float d=distance(uCam.xz,w);float m=clamp((d/iN.z-3.1)/.75,0.,1.);if(iN.w>.5)m=0.;vec2 fr=fract(g*16.)*(1./16.);g-=fr*m;w=iN.xy+g*iN.z;float h=hAt(w)-position.y*iN.z*.06;vP=vec3(w.x,h,w.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const G_GROUND = `vec4 LY(float l,vec2 u,vec2 dx,vec2 dy,float s){return textureGrad(tArr,vec3(u/s,l),dx/s,dy/s);}`;
const FS_TER = G_UNI + G_LIGHT + G_GROUND + `varying vec3 vP;
void main(){vec2 uv=(vP.xz+2049.)/4096.;vec4 nn=texture(tN,uv);vec2 nxz=nn.xy*2.-1.;vec3 N=normalize(vec3(nxz.x,sqrt(max(.02,1.-dot(nxz,nxz))),nxz.y));vec3 V=normalize(uCam-vP);float d=length(uCam-vP);
 vec4 a=texture(tW1,uv),b=texture(tW2,uv);vec3 tint=texture(tTint,uv).rgb;vec4 st=texture(tStyle,uv);tint=mix(vec3(dot(tint,vec3(.35,.5,.15))),tint,.74);{float tl=dot(tint,vec3(.35,.5,.15));tint*=1./(1.+1.5*max(0.,tl-.42));}vec3 mac=texture(tNoise,vP.xz/170.).xyz;float mc=texture(tNoise,vP.xz/31.).x;
 {float td=nn.w*15.94+(mc-.5)*1.3+(mac.z-.5)*.6;float tr=(1.-smoothstep(.7,1.9,td))*.9;a*=1.-tr;b.r*=1.-tr;b.g=max(b.g,tr);}
 float sl=1.-N.y;float rk=smoothstep(.16,.36,sl+(mc-.5)*.16);
 vec2 u=vP.xz,dx=dFdx(u),dy=dFdy(u);
 vec3 col=vec3(0);float W=0.,H=0.,GL=0.;vec4 t;float w;
 #define ADD(wt,l,s,g,tn) w=(wt);if(w>.02){t=LY(l,u,dx,dy,s);w*=exp(t.a*5.);col+=t.rgb*(tn)*w;H+=t.a*w;GL+=(g)*w;W+=w;}
 float q=1.-rk;
 ADD(a.r*q,${T.grass}.,5.,.10,tint*1.5) ADD(a.g*q,${T.moss}.,5.,.15,tint*1.45) ADD(a.a*q,${T.snow}.,8.,.35,vec3(.56,.60,.86)) ADD(b.r*q,${T.ash}.,8.,.45,tint*1.4) ADD(b.g*q,${T.dirt}.,5.,.2,tint*1.35)
 float rw=max(rk,a.b);if(rw>.02){vec3 bl=pow(abs(N),vec3(4.));bl/=bl.x+bl.y+bl.z;vec4 r=LY(${T.rock}.,vP.zy,dFdx(vP.zy),dFdy(vP.zy),11.)*bl.x+LY(${T.rock}.,vP.xy,dFdx(vP.xy),dFdy(vP.xy),11.)*bl.z+LY(${T.rock}.,vP.xz,dx,dy,11.)*bl.y;w=rw*exp(r.a*5.);col+=r.rgb*mix(vec3(.72,.70,.86),tint*1.3,.42)*(1.+a.a*1.1*N.y)*w;H+=r.a*w;GL+=.4*w;W+=w;}
 col/=max(W,1e-3);H/=max(W,1e-3);GL/=max(W,1e-3);
 col=pow(max(col,0.),vec3(1.22))*1.12;col*=.45+1.0*mac.x;col=mix(col,col*vec3(.75,.8,1.15),smoothstep(.45,.7,mac.y)*.5);
 float bumpK=.09; vec3 em=vec3(0);
 float rd=nn.z*16.+(mc-.5)*1.7+(H-.5)*.5;float ro=1.-smoothstep(2.7,3.5,rd);float pz=b.a;ro=max(ro,pz);
 if(ro>.01){vec4 c1=LY(${T.pathcobble}.,u,dx,dy,3.4),c2=LY(${T.pathflag}.,u,dx,dy,6.);float f=smoothstep(.4,.6,st.b+(mc-.5)*.3)*(1.-pz*.6);vec4 c=mix(c1,c2,f);vec3 gc=texture(tGlow,uv).rgb;float gs=max(gc.r,max(gc.g,gc.b));vec3 rc=c.rgb*mix(vec3(.95,.92,1.),tint*1.8,.28);float k=clamp(ro*1.25-(1.-c.a)*.25*step(ro,.98),0.,1.);
  em+=gc*pow(1.-c.a,3.)*k*1.7*(.6+.6*sin(uTime*.7+mac.z*20.+vP.x*.05))*step(.03,gs);col=mix(col,rc,k);H=mix(H,c.a,k);GL=mix(GL,.7,k);bumpK=mix(bumpK,.075,k);}
 float wet=smoothstep(1.2,.1,vP.y);col*=1.-.45*wet;GL=mix(GL,.9,wet*.6);
 if(st.r>.05){float cr=pow(1.-H,2.5)*st.r*smoothstep(26.,2.,vP.y);em+=vec3(1.5,.42,.08)*cr*1.3;}
 if(st.g>.05){float n=texture(tNoise,u/40.+uTime*.004).z;float cr=smoothstep(.055,.0,abs(n-.5))*st.g*smoothstep(7.,.5,vP.y);em+=vec3(.15,.8,.95)*cr*.8;}
 float ff=1.-smoothstep(30.,110.,d);if(ff>0.)N=bmp(vP,N,H,bumpK*ff*1.4);
 float sh=shadow(vP,N);vec3 c=lit(vP,N,V,col*1.15,GL,sh,.1)+em;{float lc=dot(c,vec3(.3,.55,.15));c*=1./(1.+mix(1.9,.55,ro)*max(0.,lc-mix(.42,.55,ro)));}
 gl_FragColor=vec4(fogit(c,vP,1.),1.);}`;
const FS_WAT = G_UNI + G_LIGHT + G_SKY + G_HEIGHT + `varying vec3 vP;
void main(){vec2 uv=(vP.xz+2049.)/4096.;float inb=step(abs(vP.x),2047.)*step(abs(vP.z),2047.);vec4 st=inb>.5?texture(tStyle,uv):vec4(0);float dep=inb>.5?-hAt(vP.xz):20.;vec3 V=normalize(uCam-vP);float dist=length(uCam-vP);
 float t=uTime;vec2 p=vP.xz;vec2 a=texture(tNoise,p/23.+t*vec2(.012,.009)).xy-.5,b=texture(tNoise,p/9.-t*vec2(.017,-.013)).yz-.5,b2=texture(tNoise,p/3.1+a*.8+t*vec2(-.031,.024)).xw-.5;float far=1./(1.+dist*.006);vec2 rip=(a*1.05+b*.72+b2*.42/(1.+dist*.05))*far;vec3 N=normalize(vec3(rip.x*.55,1.,rip.y*.55));
 vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 rc=skyFull(R)*vec3(.85,.9,1.05);float fr=.10+.9*pow(1.-max(dot(N,V),0.),3.);
 float ed=smoothstep(0.,2.4,dep);vec3 deep=mix(vec3(.03,.10,.16),vec3(.005,.012,.06),ed)+uAmbS*.10;vec3 c=mix(deep,rc,clamp(fr*1.1,0.,1.));
 {float sp=max(dot(N,normalize(uKeyDir+V)),0.);c+=uKey*(pow(sp,110.)*2.4+pow(sp,26.)*.05);}
 for(int i=0;i<NL;i++){vec3 L=uL[i].xyz-vP;float d2=dot(L,L),r2=uL[i].w*uL[i].w*4.;if(d2<r2){float k=1.-d2/r2;L=normalize(L);c+=uLC[i]*k*k*(pow(max(dot(N,normalize(L+V)),0.),40.)*2.2+.05);}}
 float foam=smoothstep(.5,.0,dep-.12-.35*texture(tNoise,p/7.+t*.02).x);{float wv=smoothstep(.90,1.,sin(dep*9.+t*.9+texture(tNoise,p/11.).x*7.)*.5+.5)*smoothstep(1.5,.15,dep)*smoothstep(.35,.62,texture(tNoise,p/1.9+t*.01).w);foam=max(foam,wv*.30);}c+=foam*(uAmbS*1.2+uKey*.28)*(.35+.9*texture(tNoise,p/2.5).y);
 if(st.g>.02){vec2 q=p/13.+a*.5;float n=texture(tNoise,p/46.+vec2(t*.006,0.)).x,m=texture(tNoise,p/46.+.37-vec2(0.,t*.006)).y;float w1=smoothstep(.07,.0,abs(n-m)),w2=smoothstep(.10,.0,abs(texture(tNoise,p/25.-t*.004).z-.5));float w=max(w1,w2);c=mix(c,vec3(.0,.02,.035)+c*.25,st.g*.8);c+=st.g*(vec3(.18,.95,1.)*w*1.35+vec3(.02,.12,.16));}
 if(st.r>.02){float n=texture(tNoise,p/34.+a*.12+t*.004).x,m=texture(tNoise,p/13.-t*.006).y;float cr=smoothstep(.16,.0,abs(n-.5))*.8+pow(m,3.)*.9;vec3 lv=mix(vec3(.10,.015,.01),vec3(1.7,.55,.08),clamp(cr,0.,1.));lv+=vec3(.9,.7,.3)*pow(clamp(cr,0.,1.),6.);c=mix(c,lv,smoothstep(.1,.5,st.r));}
 float tl=inb>.5?texture(tGlow,uv).a:0.;if(tl>.02&&uRealm<.5){float n=texture(tNoise,p/17.+vec2(t*.013,-t*.02)).x,m=texture(tNoise,p/6.+vec2(-t*.03,t*.02)).y;float sp=smoothstep(.52,.80,n*.6+m*.5);vec3 tq=mix(vec3(.01,.16,.15),vec3(.10,.62,.52),smoothstep(3.,.2,dep)*.6+.4*n)+vec3(.55,1.,.8)*sp*.55;c=mix(c,tq*(.35+uAmbS*1.6)+c*.35,tl*.85);}
 if(uRealm>.5){float n=texture(tNoise,p/60.+a*.4+t*.006).x;c=mix(c*1.25+vec3(.10,.13,.14),vec3(.75,.9,.86)*(.25+.9*n),.42);c+=pow(n,6.)*1.2;}
 float al=max(smoothstep(-.02,.5,dep)*.93,foam*.5);gl_FragColor=vec4(fogit(c,vP,1.),al);}`;

const VS_STR = `attribute vec4 aS;varying vec3 vP;varying vec2 vU;varying vec4 vS;void main(){vP=position;vU=uv;vS=aS;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const FS_STR = G_UNI + G_LIGHT + G_SKY + `varying vec3 vP;varying vec2 vU;varying vec4 vS;
void main(){float f=clamp(vS.x,0.,1.),t=uTime;vec3 V=normalize(uCam-vP);float w=vS.z;float sp=t*(.55+2.6*f);vec2 q=vec2(vU.x*w,vU.y-sp*2.);float n=texture(tNoise,q*vec2(.13,.055)).x,m=texture(tNoise,q*vec2(.31,.09)+.3).y;float st=texture(tNoise,vec2(vU.x*w*.42,(vU.y-sp*3.)*mix(.10,.035,f))).z;
 vec3 N=normalize(vec3((n-.5)*.7,1.,(m-.5)*.7));if(vS.w>.01)N=normalize(vec3(N.x+V.x,.5,N.z+V.z));vec3 R=reflect(-V,N);R.y=abs(R.y);float fr=.12+.88*pow(1.-max(dot(N,V),0.),3.);float ed=1.-abs(vU.x);
 vec3 c=mix(vec3(.015,.05,.09)+uAmbS*.14,skyFull(R),clamp(fr,0.,1.)*(1.-f*.6));c+=uKey*pow(max(dot(N,normalize(uKeyDir+V)),0.),60.)*1.3;
 float foam=smoothstep(.62-.42*f,.95-.40*f,st*.75+m*.35+(1.-smoothstep(0.,.30,ed))*.22);vec3 fc=(uAmbS*1.5+uKey*.65+.08)*(.55+.7*st);
 for(int i=0;i<NL;i++){vec3 L=uL[i].xyz-vP;float d2=dot(L,L),r2=uL[i].w*uL[i].w;if(d2<r2){float k=1.-d2/r2;c+=uLC[i]*k*k*.10;fc+=uLC[i]*k*k*.5;}}
 c=mix(c,fc,foam*(.30+.70*f));float al=smoothstep(0.,.10,ed)*mix(.90,.96,f);
 if(vS.y>.5){float cr=smoothstep(.10,.0,abs(n-.5))+pow(m,3.);c=mix(vec3(.14,.02,.01),vec3(1.8,.55,.08),clamp(cr,0.,1.))+vec3(.8,.4,.1)*f*st;al=smoothstep(0.,.1,ed);}
 gl_FragColor=vec4(fogit(c,vP,1.),al);}`;
/* gpu-placed grass and flowers wrapping around the camera */
const VS_GRS = G_UNI + G_HEIGHT + `attribute vec4 iG;varying vec3 vP,vC;varying float vH,vE;
void main(){float R=GR;vec2 c=uCam.xz;vec2 w=iG.xy*R*2.;w=c+mod(w-c+R,R*2.)-R;float d=distance(w,c);vec2 uv=(w+2049.)/4096.;vec4 nn=texture(tN,uv),a=texture(tW1,uv),b=texture(tW2,uv),st=texture(tStyle,uv);vec3 tint=texture(tTint,uv).rgb;float h=hAt(w);tint=mix(vec3(dot(tint,vec3(.35,.5,.15))),tint,.70);float cl=texture(tNoise,w/27.).x;float cl2=texture(tNoise,w/61.+.3).y;
#ifdef FLOWER
 vec4 fl=texture(tFlow,uv);float ok=step(.5,a.r+a.g+b.g*.5)*step(iG.z,fl.a*smoothstep(.50,.66,cl2)*1.6);
#else
 float ok=step(iG.z*.9+.05,(a.r+a.g*.75+b.g*.25)*smoothstep(.22,.5,cl));
#endif
 ok*=step(3.4,nn.z*16.)*step(1.7,nn.w*15.94)*step(b.a,.3)*step(.45,h)*step(length(nn.xy*2.-1.),.62)*(1.-uIn);float s=ok*(1.-smoothstep(R*.72,R*.98,d));s*=.65+.7*fract(iG.w*7.3);
 float an=iG.w*6.283;vec3 q=position;
#ifdef FLOWER
 q*=.55+.5*fract(iG.w*3.7);
#else
 q.y*=.38+.75*cl;
#endif
 q.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*q.xz;q*=s;float k=position.y*position.y;vec2 wd=vec2(sin(uTime*1.5+w.x*.21+w.y*.13)+.4*sin(uTime*3.7+w.x*.9),cos(uTime*1.1+w.y*.23));q.xz+=wd*k*.10*s;vec2 pd=w-uPl.xz;float pl=length(pd);q.xz+=pd/max(pl,.1)*k*.45*smoothstep(1.3,.2,pl);
 vP=vec3(w.x+q.x,h+q.y-.03,w.y+q.z);vH=position.y;vE=0.;
#ifdef FLOWER
 float hu=fract(iG.w*13.7);vec3 fc=mix(fl.rgb,hu>.5?fl.brg:vec3(1.,.95,.85),step(.55,hu)*.75*(1.-st.a));vC=uv2x(uv.x)*0.+mix(tint*.5,fc,aF);vE=aF*st.a;
#else
 vC=tint*(.5+.9*cl)*mix(vec3(1),fract(iG.w*9.7)>.8?vec3(1.25,1.02,.66):vec3(.80,1.,1.12),fract(iG.w*5.1)*.55);
#endif
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`.replace('uv2x(uv.x)*0.+', '');
const FS_GRS = G_UNI + G_LIGHT + `varying vec3 vP,vC;varying float vH,vE;void main(){vec3 V=normalize(uCam-vP);vec3 N=normalize(vec3(0.,1.,0.)+V*.25);float sh=shadow(vP,vec3(0,1,0));vec3 a=vC*mix(.20,1.30,clamp(vH*1.4,0.,1.));a+=vec3(.05,.06,.09)*smoothstep(.45,1.,vH)*.6;vec3 c=lit(vP,N,V,a,.06,sh,.5);c+=vC*vE*1.3;gl_FragColor=vec4(fogit(c,vP,1.),1.);}`;

const VS_SKY = `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`;
const FS_SKY = G_UNI + G_SKY + `varying vec3 vD;void main(){gl_FragColor=vec4(skyFull(normalize(vD)),1.);}`;

const VS_SPR = `precision highp float;attribute vec4 aP;attribute vec4 aQ;uniform vec3 uCam;uniform float uTime,uPx,uIn;varying vec3 vC;varying float vA;
void main(){float d=distance(uCam,position);float fl=1.+aP.w*.35*sin(uTime*9.+position.x*3.)*sin(uTime*5.3+position.z);vC=aQ.rgb*fl;vec4 p=projectionMatrix*viewMatrix*vec4(position,1.);gl_Position=p;float s=aP.x*uPx/max(p.w,.1);gl_PointSize=clamp(s,1.5,420.);vA=smoothstep(.6,3.,d)*(1.-smoothstep(aP.y*.6,aP.y,d))*min(1.,s/2.);}`;
const FS_SPR = `precision highp float;varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;float g=pow(1.-r,2.6)*.5+pow(max(0.,1.-r*3.5),2.)*.9;gl_FragColor=vec4(vC*g*vA,1.);}`;
/* ambient motes wrapped around the camera */
const VS_MOTE = `precision highp float;attribute vec4 aP;uniform vec3 uCam;uniform float uTime,uPx;uniform vec4 uMo;uniform vec3 uMc;varying vec3 vC;varying float vA;
void main(){float R=26.;vec3 p=aP.xyz*R*2.;p.y+=uMo.x*uTime*(.6+.8*aP.w);p.xz+=vec2(sin(uTime*.6*(.5+aP.w)+aP.w*40.),cos(uTime*.5+aP.w*60.))*uMo.y;p.x+=uMo.y*uTime*.3;p=uCam+mod(p-uCam+R,R*2.)-R;float d=distance(p,uCam);vec4 q=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position=q;float tw=mix(1.,smoothstep(.3,1.,sin(uTime*(1.+aP.w*2.)+aP.w*90.)*.5+.5),uMo.z);gl_PointSize=clamp(uMo.w*(.5+aP.w)*uPx/max(q.w,.1),1.,40.);vC=uMc;vA=tw*smoothstep(1.,4.,d)*(1.-smoothstep(R*.6,R,d));}`;
const MATS = {};
function makeMaterials(SHN) {
  const L = s => s.replace(/SHN/g, SHN), sm = (n, vs, fs, d = {}, o = {}) => MATS[n] = new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: L(fs), defines: d, side: THREE.DoubleSide, ...o });
  sm('obj', VS_OBJ, FS_OBJ, { FOGK: '1.' }); sm('far', VS_OBJ, FS_OBJ, { FOGK: '.42' }); sm('giant', VS_OBJ, FS_OBJ, { FOGK: '.16' }); sm('prop', VS_OBJ, FS_OBJ, { PROP: 1, FOGK: '1.' });
  sm('objD', VS_OBJ, FS_DEPTH); sm('propD', VS_OBJ, FS_DEPTH, { PROP: 1 });
  U.uFaceM = { value: new THREE.Vector4() }; sm('moonp', VS_OBJ, FS_OBJ, { FOGK: '.0', MOONZ: 1 }); sm('vm', VS_OBJ, FS_OBJ, { FOGK: '1.', VMODEL: 1 }); sm('stream', VS_STR, FS_STR, {}, { transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  sm('ter', VS_TER, FS_TER); sm('wat', VS_SKY.replace(/void main[\s\S]*/, '').replace('vD', 'vP') + 'void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', FS_WAT, {}, { transparent: true });
  sm('grass', VS_GRS, FS_GRS, { GR: '44.' }); sm('flower', VS_GRS.replace('attribute vec4 iG;', 'attribute vec4 iG;attribute float aF;'), FS_GRS, { GR: '52.', FLOWER: 1 });
  sm('sky', VS_SKY, FS_SKY, {}, { depthWrite: false });
  U.uPx = { value: 600 }; U.uMo = { value: new THREE.Vector4(0, .5, 1, .1) }; U.uMc = { value: V3(1, 1, 1) };
  sm('spr', VS_SPR, FS_SPR, {}, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); sm('mote', VS_MOTE, FS_SPR, {}, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
}
const G_VQ = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const FX = {
  bright: `uniform sampler2D t;varying vec2 vUv;uniform vec2 px;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec3 q=texture2D(t,vUv+px*(vec2(i&1,i>>1)*2.-1.)).rgb;float z=dot(q,vec3(1.));if(z>=0.&&z<1e5)c+=min(q,vec3(4.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.62,1.25,l),1.);}`,
  blur: `uniform sampler2D t;varying vec2 vUv;uniform vec2 px;void main(){vec3 c=texture2D(t,vUv).rgb*.2;for(int i=1;i<6;i++){float w=.4*exp(-float(i*i)*.09)*.42;c+=(texture2D(t,vUv+px*float(i)*1.4).rgb+texture2D(t,vUv-px*float(i)*1.4).rgb)*w;}gl_FragColor=vec4(c,1.);}`,
  /* the look: lens bulge, sharpened CG edges, crushed blacks, violet-blue saturation */
  final: `uniform sampler2D t,b;varying vec2 vUv;uniform vec2 px;uniform float uFade,uHurt,uSat,uT,uSharp;void main(){vec2 q=vUv-.5;float r=dot(q,q);vec2 u=.5+q*(1.-.10*(.5-r))*.985;vec3 c=texture2D(t,u).rgb;vec3 s=texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb;c=max(vec3(0.),c+(c-s*.25)*uSharp);
  c+=texture2D(b,u).rgb*.95;c=max(c-.014,0.);float l=dot(c,vec3(.3,.55,.15));c=max(mix(vec3(l),c,uSat),0.);c=mix(c,c*c*(3.-2.*min(c,1.)),.44);c=1.-exp(-c*1.58);c=pow(c,vec3(1.04,1.05,.95));c*=1.-1.05*pow(r*1.35,1.5);c=mix(c,vec3(.6,.02,.05),uHurt*smoothstep(.1,.5,r));float g=fract(sin(dot(vUv*913.+uT,vec2(12.98,78.2)))*43758.5);c+=(g-.5)*.022;gl_FragColor=vec4(c*uFade,1.);}`,
};
