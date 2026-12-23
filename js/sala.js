/* sala.js
   A sala do topo da página: parede pintada em dois tons, rodapé, janelas e piso.
   Nada aqui é foto ou vídeo. Cada pixel é calculado em GLSL (WebGL2), sem bibliotecas.

   Cada piso é instalado do jeito que é instalado na obra:
     régua e placa  -> peça por peça, da parede para a porta
     manta e grama  -> bobinas de 2 m desenroladas lado a lado
     resina         -> derramada, e nivela sozinha
   Depois a demarcação é pintada por cima, com o título junto.

   A imagem só é redesenhada quando algo muda. Parada, a sala não gasta GPU. */
(function () {
  'use strict';

  var VERT = '#version 300 es\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}';

  /* ------------------------------------------------------------------ comum */
  var COMUM = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 cor;
uniform vec2 uRes, uJit; uniform float uF, uPitch, uH, uZw, uBar, uT, uFim, uTinta, uTopo, uLado, uXp;
uniform sampler2D uAntes, uRuido, uTexto, uExtra;
uniform vec4 uTxt; uniform vec3 uCorTxt; uniform float uTemTxt, uSolF, uMetal;

vec3 C(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}
vec4 H(vec2 c){return texelFetch(uRuido,ivec2(int(c.x)&255,int(c.y)&255),0);}
float N(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uRuido,(i+f+.5)/256.,0.).r;}
vec4 N4(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uRuido,(i+f+.5)/256.,0.);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*N(p);p=mat2(1.6,1.2,-1.2,1.6)*p+17.3;a*=.5;}return s/.9375;}
float sat(float x){return clamp(x,0.,1.);}
/* linha de meia-largura w vista com pegada de pixel f, sem serrilhar */
float risco(float d,float w,float f){return (1.-smoothstep(w-f*.75,w+f*.75,d))*min(1.,2.*w/max(f,1e-5));}
float faixa(float d,float w,float f){return 1.-smoothstep(w-f*.75,w+f*.75,d);}

struct S{vec3 a;float r;vec3 n;float f;};   /* cor, rugosidade, normal, verniz */

/* ---------- a sala ---------- */
const vec3 SOL=vec3(.742,.548,.386);
float gMetal=0.;

/* luz do sol que entra pelas janelas laterais */
float sol(vec3 p){
  float t=(uXp-p.x)/SOL.x; if(t<0.)return 0.;
  float y=p.y+t*SOL.y, z=p.z+t*SOL.z, b=.012+t*.0075, s=0.;
  float k=floor((z-(uZw-5.35))/1.78); float zc=uZw-5.35+(k+.5)*1.78;
  if(z>uZw-.1)return 0.;
  vec2 q=vec2(z-zc,y-2.02);
  vec2 l=smoothstep(vec2(-.62,-.98)-b,vec2(-.62,-.98)+b,q)*(1.-smoothstep(vec2(.62,.98)-b,vec2(.62,.98)+b,q));
  s=l.x*l.y;
  float mx=1.-smoothstep(.022-b,.022+b,abs(q.x))*1.; float my=1.-smoothstep(.022-b,.022+b,abs(abs(q.y)-.33));
  float am=min(1.,.044/(2.*b)+.35);
  s*=(1.-mx*am)*(1.-my*am);
  return s*uSolF;
}
vec3 tintaParede(float y,float f){
  vec3 gelo=C(233.,238.,233.), verde=C(0.,118.,56.);
  return mix(verde,gelo,smoothstep(uBar-f,uBar+f,y));
}
/* o que o piso espelha: parede do fundo com janelas altas, parede lateral e teto */
vec3 ambiente(vec3 p,vec3 r,float rug){
  float tz=(uZw-p.z)/max(r.z,1e-3), tx=r.x>1e-3?(uXp-p.x)/r.x:1e3;
  float b=.012+tz*rug*.42; vec3 q=p+r*tz;
  vec3 c=tintaParede(q.y,b)*.82; c=mix(c,vec3(.82),(1.-smoothstep(.10-b,.10+b,q.y))*.9);
  /* janelas do fundo, retas; na vertical a luz escorre em direção a quem olha e some aos poucos */
  float xx=mod(q.x+1.05,2.1)-1.05, sv=.16+b*2.4, am=min(1.,.05/b), av=min(1.,.045/sv);
  float j=(1.-smoothstep(-b,b,abs(xx)-.58))*(1.-am*(1.-smoothstep(0.,.025+b,abs(xx))));
  j*=smoothstep(2.05-sv*.7,2.05+sv*.7,q.y)*(1.-smoothstep(3.72-sv*2.6-.55,3.72+sv*.8,q.y));
  j*=1.-av*(1.-smoothstep(0.,.03+sv*.5,abs(q.y-2.62)));
  c+=vec3(1.,1.03,1.05)*4.6*j;
  float bx=.012+tx*rug*.42; vec3 h=p+r*min(tx,60.); vec3 l=tintaParede(h.y,bx)*.55;
  float zc=uZw-5.35+(floor((h.z-(uZw-5.35))/1.78)+.5)*1.78; vec2 v=vec2(h.z-zc,h.y-2.02);
  vec2 k=smoothstep(vec2(-.62,-.98)-bx,vec2(-.62,-.98)+bx,v)*(1.-smoothstep(vec2(.62,.98)-bx,vec2(.62,.98)+bx,v));
  l+=vec3(1.05,1.02,.96)*4.6*k.x*k.y*step(h.z,uZw);
  c=mix(c,l,smoothstep(-b*1.2,b*1.2,q.x-uXp));
  return mix(c,vec3(.52,.54,.54),smoothstep(4.2-b,4.5+b,q.y));
}
vec3 ilumina(vec3 p,S s,vec3 rd){
  float ao=1.-.42*exp(-(uZw-p.z)*4.2)-.25*exp(-(uZw-p.z)*28.);
  float lado=.80+.30*smoothstep(-5.,5.,p.x)+.10*smoothstep(uZw,.5,p.z);
  float cima=.55+.45*s.n.y+.35*s.n.x;
  vec3 amb=vec3(.86,.89,.90)*lado*ao*cima;
  float sl=sol(p)*max(0.,dot(s.n,SOL))*1.82;
  vec3 c=s.a*(amb+vec3(1.,.90,.76)*sl*1.95);
  if(s.f>0.){
    float nv=sat(-dot(rd,s.n)); float F=.04+.96*pow(1.-nv,5.);
    F=mix(F,F*(1.-s.r*.75),step(.001,s.r));
    vec3 r=reflect(rd,s.n); if(r.y<.01)r.y=.01;
    vec3 e=ambiente(p,r,s.r);
    c=mix(c*(1.-F*s.f)+e*F*s.f*ao, c*.30+e*s.a*1.5*ao, gMetal);
  }
  return c;
}
vec3 parede(vec3 p,float f){
  float y=p.y,z=1.;
  vec3 a=tintaParede(y,f*.7);
  a*=1.+.018*(N(p.xy*vec2(2.2,3.1))-.5)+.02*(N(p.xy*90.)-.5)*(1.-sat(f*90.));
  float ao=1.-.20*exp(-y*3.4);
  float lado=.84+.22*smoothstep(-5.,5.,p.x);
  vec3 c=a*vec3(.95,.97,.965)*lado*ao; float so=sol(p);
  c+=a*vec3(1.,.90,.74)*so*.95;
  /* rodapé: 10 cm, borda de cima arredondada, sombra no pé */
  float R=.10; float m=1.-smoothstep(R-f*.6,R+f*.6,y);
  vec3 rp=vec3(.86,.875,.87)*lado; float u=y/R;
  rp*=mix(.66,1.,smoothstep(0.,.45,u)); rp*=1.+.16*smoothstep(.90,.97,u);
  rp+=vec3(1.,.9,.74)*so*.55;
  c*=1.-.30*exp(-max(y-R,0.)*46.)*(1.-m);
  c=mix(c,rp,m);
  c*=1.-.75*(1.-smoothstep(.004,.004+f*1.6,y));
  return c;
}
`;

  /* ---------------------------------------------------------- madeira comum */
  var MADEIRA = `
void regua(vec2 p,float w,float L,float am,out vec2 id,out vec2 q,out vec2 bd){
  float c=floor(p.x/w); float o=am>0.?fract(c*am)*L:H(vec2(c,7.)).x*L;
  float z=p.y+o+40.*L; float r=floor(z/L); id=vec2(c,r);
  q=vec2(p.x-(c+.5)*w,z-(r+.5)*L); bd=vec2(w,L)*.5-abs(q);
}
/* a tábua é um corte numa tora: os anéis são distâncias até o miolo */
vec3 veio(vec2 q,vec4 k,vec4 m,vec2 fp,vec3 c1,vec3 c2,float fr,float forca){
  float s=q.y;
  float wob=(N(vec2(s*.55,k.z*200.))-.5)*.085+(N(vec2(s*2.1,k.w*200.))-.5)*.018;
  float X=q.x-(k.x-.5)*.20-wob, Z=.012+k.y*k.y*.15+(N(vec2(s*.42,m.x*200.))-.5)*.085;
  float r=sqrt(X*X+Z*Z+1e-6); float g=abs(X)/r;
  r+=(N(vec2(q.x*16.,s*2.4)+k.xy*200.)-.5)*.0055+(N(vec2(q.x*60.,s*3.)+k.yz*200.)-.5)*.0016;
  float a=r*fr, fw=fp.x*fr*(g+.12)+fp.y*fr*.10, f=fract(a);
  float an=smoothstep(.12,.86,f)*(1.-smoothstep(.90,1.,f)); an=mix(an,.46,sat(fw*1.25-.18));
  an*=.65+.7*N(vec2(floor(a)*3.7,k.x*200.));
  float st=N(vec2(q.x*38.,s*.75)+k.yx*200.), sb=N(vec2(q.x*110.,s*2.2)+k.wz*200.);
  float fi=N(vec2(q.x*430.,s*7.)+m.yz*200.); fi=mix(fi,.5,sat(fp.x*430.*.55-.15));
  sb=mix(sb,.5,sat(fp.x*110.*.8-.15));
  float v=an*.62*forca+(st-.5)*.55+(sb-.5)*.42+(fi-.5)*.30+.10;
  vec3 c=mix(c1,c2,sat(v+(m.w-.5)*.34));
  return c*(1.+(m.z-.5)*.26);
}
`;

  /* título (e qualquer texto) pintado por cima do piso pronto */
  var LETRA = `
float letra(vec2 p,vec2 fp){
  vec2 u=vec2((p.x-uTxt.x)/uTxt.z,(uTxt.y-p.y)/uTxt.w);
  if(uTemTxt<.5||u.x<0.||u.x>1.||u.y<0.||u.y>1.)return 0.;
  float m=textureGrad(uTexto,u,vec2(fp.x/uTxt.z,0.),vec2(0.,fp.y/uTxt.w)).r;
  return m*smoothstep(0.,.05,uTinta*1.06-u.x*.94-u.y*.05);
}
vec3 antes(){return textureLod(uAntes,gl_FragCoord.xy/uRes,0.).rgb;}
`;
  var PISO = `
void piso(vec2 p,vec2 fp,out S s){
  base(p,fp,s); float m=letra(p,fp); float t=dot(s.a,vec3(.3,.6,.1));
  s.a=mix(s.a,uCorTxt*(.90+.10*sat(t*3.)),m*.97); gMetal=m*uMetal; if(uMetal>.5)s.r=mix(s.r,.16,m);
}
vec3 assentado(vec3 ro,vec3 rd,vec3 p,vec2 fp){S s;piso(p.xz,fp,s);return ilumina(p,s,rd);}
`;

  /* ----------------------------------------------- jeitos de instalar */
  var METODO = {
    pecas: `
/* peças que descem uma a uma. celula() devolve o identificador e o centro */
const float ALT=.115, QUEDA=.30;
float nasce(vec2 id,vec2 c){return (uZw-c.y)*ORDEM+H(id+3.).z*ACASO+abs(c.x)*.022;}
vec3 instala(vec3 ro,vec3 rd,vec3 p,vec2 fp){
  vec3 q=p; float brilho=0.;
  if(uFim<.5){
    vec2 id,c; float modo=0.,u=0.,dado=H(gl_FragCoord.xy+floor(uT*60.)*7.).y;
    for(int i=0;i<15;i++){
      float y=ALT*(1.-(float(i)+.5)/15.); vec2 e=ro.xz+rd.xz*((y-ro.y)/rd.y);
      celula(e,id,c); float d=(uT-nasce(id,c))/QUEDA;
      if(d>0.&&d<1.&&abs(ALT*(1.-d*d)-y)<=ALT/30.+1e-4&&d*4.5>dado){q=vec3(e.x,y,e.y);modo=1.;break;}
    }
    if(modo<.5){celula(p.xz,id,c);float d=(uT-nasce(id,c))/QUEDA;u=sat(d);if(d>=1.){modo=1.;brilho=.09*exp(-(d-1.)*4.);}}
    if(modo<.5)return antes()*(1.-.60*u*u);
  }
  return assentado(ro,rd,q,fp)*(1.+brilho);
}
`,
    bobinas: `
/* bobinas de 2 m que rolam da parede para a porta */
const float LG=2.;
float frente(float l){float t=max(0.,uT-abs(l+.5)*.10-H(vec2(l+40.,31.)).x*.42);float u=sat(t/1.75);u=u*u*(3.-2.*u);return mix(uZw+.25,-.7,u);}
float raio(float zf){return mix(.075,.235,sqrt(sat((zf+.7)/(uZw+.95))));}
bool bobina(vec3 ro,vec3 rd,out vec3 cr){
  float tm=1e4,tp=0.; vec3 n=vec3(0.),h=vec3(0.); float zz=0.,RR=1.; cr=vec3(0.);
  for(int i=-4;i<4;i++){
    float l=float(i),zf=frente(l),R=raio(zf); 
    if(zf<uZw-R*.4&&zf>-.6){
      vec2 a=vec2(ro.y-R,ro.z-zf),d=rd.yz; float A=dot(d,d),B=dot(a,d),D=B*B-A*(dot(a,a)-R*R);
      if(D>0.){float t=(-B-sqrt(D))/A,x=ro.x+rd.x*t; if(t<tm&&x>l*LG+.004&&x<(l+1.)*LG-.004){tm=t;tp=1.;h=ro+rd*t;zz=zf;RR=R;}}
      float xe=ro.x<l*LG?l*LG+.004:(l+1.)*LG-.004,t2=(xe-ro.x)/rd.x; vec2 e=vec2(ro.y+rd.y*t2-R,ro.z+rd.z*t2-zf);
      if(t2>0.&&t2<tm&&dot(e,e)<R*R){tm=t2;tp=2.;h=ro+rd*t2;zz=zf;RR=R;}
    }
  }
  if(tp<.5)return false;
  vec2 e=vec2(h.y-RR,h.z-zz); float rr=length(e);
  if(tp<1.5){n=vec3(0.,e/RR);vec3 av=avesso(vec2(h.x,atan(n.y,n.z)*RR+zz));
    cr=av*(.40+.58*sat(n.y*.75+.35)+.20*sat(-n.z))*(.84+.3*smoothstep(-5.,5.,h.x))+av*vec3(1.,.9,.74)*sol(h)*2.2*max(0.,dot(n,SOL));}
  else{float sp=fract(rr*95.+atan(e.x,e.y)/6.2832);vec3 av=avesso(vec2(0.));
    cr=mix(av*.40,av*1.1,smoothstep(.15,.4,sp)*(1.-smoothstep(.7,.95,sp)))*(.55+.35*sat(e.x/RR+.5));if(rr<.045)cr*=.18;}
  return true;
}
vec3 instala(vec3 ro,vec3 rd,vec3 p,vec2 fp){
  float sombra=1.;
  if(uFim<.5){
    float zf=frente(floor(p.x/LG)),R=raio(zf),e=zf-p.z;
    if(e>=0.){vec3 a=antes(); if(zf<uZw)a*=1.-.72*exp(-e/R*1.7); return a;}
    sombra=1.-.55*exp(e/R*2.6);
  }
  return assentado(ro,rd,p,fp)*sombra;
}
`,
    derrama: `
/* resina derramada: a frente avança e a superfície vai se nivelando */
float borda(vec2 p){vec2 q=(p-vec2(.35,2.75))*vec2(1.,1.22);return length(q)+(N(p*1.55+3.)-.5)*1.15+(N(p*4.6)-.5)*.26+(N(p*11.)-.5)*.06;}
vec3 instala(vec3 ro,vec3 rd,vec3 p,vec2 fp){
  float m=0.; vec3 onda=vec3(0.);
  if(uFim<.5){
    float R=6.6*(1.-exp(-uT*1.02))*smoothstep(0.,.25,uT)-.45,b=borda(p.xz),e=R-b;
    if(e<0.)return antes()*(1.-.45*exp(e*26.));
    const float h=.03; vec2 g=vec2(borda(p.xz+vec2(h,0.))-b,borda(p.xz+vec2(0.,h))-b)/h;
    float am=.10*exp(-e*1.35)*sat(1.6-uT*.42),w=uT*.7; vec2 q=p.xz*6.+w; m=exp(-e*34.);
    float n0=N(q); vec2 o=vec2(n0-N(q+vec2(.35,0.)),n0-N(q+vec2(0.,.35)));
    onda=vec3(g.x,0.,g.y)*m*.75+vec3(o.x,0.,o.y)*am*3.;
  }
  S s; piso(p.xz,fp,s); s.n=normalize(s.n+onda);
  return ilumina(p,s,rd)*(1.-.25*m);
}
`,
    nada: `
vec3 instala(vec3 ro,vec3 rd,vec3 p,vec2 fp){return assentado(ro,rd,p,fp);}
`
  };

  /* ------------------------------------------------------------- os pisos */
  var PISOS = {

    /* cimento sarrafeado: o que existe antes de qualquer piso, com o título marcado como se marca uma obra */
    contrapiso: { texto: [0, 46, 20], proprio: 1, frag: `
void base(vec2 p,vec2 fp,out S s){
  float a=fbm(p*1.1),b=fbm(p*5.+9.),c=N(p*85.),d=N(vec2(p.x*7.+N(p*2.)*2.,p.y*46.));
  vec3 k=mix(C(150.,146.,138.),C(186.,182.,173.),a*.75+b*.35);
  k*=1.+(mix(c,.5,sat(fp.x*85.-.2))-.5)*.16+(d-.5)*.07;
  s=S(k,.9,normalize(vec3((N(p*9.)-.5)*.05,1.,(N(p*9.+40.)-.5)*.05)),0.);
}
vec3 assentado(vec3 ro,vec3 rd,vec3 p,vec2 fp){
  S s; base(p.xz,fp,s); float m=letra(p.xz,fp);
  /* tinta rala: o cimento áspero aparece nos grãos mais altos */
  float gr=N(p.xz*vec2(96.,130.))*.6+N(p.xz*41.)*.25+fbm(p.xz*3.)*.3; m*=.94-.46*smoothstep(.60,.86,gr)*(1.-sat(fp.x*70.-.2));
  s.a=mix(s.a,uCorTxt*(.82+.36*dot(s.a,vec3(.8))),m); return ilumina(p,s,rd);
}`, metodo: 'nada' },

    /* quadra: tacos envernizados com a demarcação por cima */
    quadra: { dur: 2.15, tinta: [1.55, 1.3], texto: [246, 246, 240], madeira: 1, frag: `
#define ORDEM .285
#define ACASO .30
void celula(vec2 p,out vec2 id,out vec2 c){vec2 q,b;regua(p,.072,.74,0.,id,q,b);c=p-q;}
float corre(float u,float i){return step(u,sat((uTinta*1.35-i)*2.6)*1.04);}
void base(vec2 p,vec2 fp,out S s){
  vec2 id,q,b; regua(p,.072,.74,0.,id,q,b); vec4 k=H(id),m=H(id+vec2(91.,37.));
  vec3 a=veio(q,k,m,fp,C(150.,96.,54.),C(84.,45.,22.),150.,.8);
  a=mix(a,a*vec3(1.22,1.04,.82),step(.82,m.x)*.7);
  float fr=max(risco(b.x,.0007,fp.x),risco(b.y,.0009,fp.y));
  /* área amarela em arco, área azul no fundo, linhas de cada esporte */
  vec2 o=p-vec2(4.55,uZw-1.55); float d=length(o)-2.75;
  float am=faixa(d,0.,fp.x)*corre(sat((atan(o.y,-o.x)+1.6)/3.4),.0);
  float fz=uZw-p.y; float az=faixa(fz,.86,fp.y)*corre(sat((p.x+6.)/12.),.12);
  vec3 tinta=a; float mk=0.; vec3 gr=vec3(.93+.10*(m.z-.5));
  tinta=mix(tinta,C(230.,192.,46.)*gr,am); tinta=mix(tinta,C(24.,86.,160.)*gr,az); mk=max(am,az);
  float l=0.; float br=max(risco(abs(d),.025,fp.x*.9),0.)*corre(sat((atan(o.y,-o.x)+1.6)/3.4),.05);
  br=max(br,risco(abs(fz-.86),.025,fp.y)*corre(sat((p.x+6.)/12.),.18));
  tinta=mix(tinta,C(244.,244.,238.),br); mk=max(mk,br);
  float cl=risco(abs(p.y-(uZw-1.22)),.02,fp.y)*corre(sat((p.x+6.)/12.),.34)*(1.-am);
  tinta=mix(tinta,C(122.,186.,222.),cl); mk=max(mk,cl);
  float vm=risco(abs(p.x+3.95),.02,fp.x)*corre(sat((uZw-p.y)/6.),.42)*step(.88,fz);
  tinta=mix(tinta,C(190.,52.,40.),vm); mk=max(mk,vm);
  vec2 r=p-vec2(-4.9,uZw-3.1); float pr=risco(abs(length(r)-1.9),.02,fp.x)*corre(sat((atan(r.y,r.x)+1.6)/3.2),.5);
  tinta=mix(tinta,C(20.,24.,26.),pr); mk=max(mk,pr);
  a=mix(a,tinta,mk); a*=1.-.55*fr;
  s=S(a,.085,normalize(vec3((k.x-.5)*.013,1.,(k.y-.5)*.008)),1.05);
}`, metodo: 'pecas' },

    /* loja: régua vinílica de 18 x 122 cm, carvalho claro */
    loja: { dur: 2.1, tinta: [1.5, .8], texto: [250, 250, 246], madeira: 1, frag: `
#define ORDEM .285
#define ACASO .26
void celula(vec2 p,out vec2 id,out vec2 c){vec2 q,b;regua(p,.184,1.22,.371,id,q,b);c=p-q;}
void base(vec2 p,vec2 fp,out S s){
  vec2 id,q,b; regua(p,.184,1.22,.371,id,q,b); vec4 k=H(id),m=H(id+vec2(57.,19.));
  vec3 a=veio(q,k,m,fp,C(194.,162.,122.),C(136.,103.,70.),64.,1.05);
  a=mix(a,vec3(dot(a,vec3(.3,.6,.1)))*vec3(1.04,1.,.95),.22);
  a*=1.-.62*max(risco(b.x,.0014,fp.x),risco(b.y,.0014,fp.y));
  s=S(a,.34,normalize(vec3((k.x-.5)*.010,1.,(k.y-.5)*.006)),.62);
}`, metodo: 'pecas' },

    /* casa: tábua laminada larga, 29,5 cm, atravessada na sala */
    casa: { dur: 2.0, tinta: [1.45, .8], texto: [250, 249, 244], madeira: 1, frag: `
#define ORDEM .30
#define ACASO .20
void celula(vec2 p,out vec2 id,out vec2 c){vec2 q,b;regua(p.yx,.2955,1.357,.382,id,q,b);c=p-q.yx;}
void base(vec2 p,vec2 fp,out S s){
  vec2 id,q,b; regua(p.yx,.2955,1.357,.382,id,q,b); vec4 k=H(id+11.),m=H(id+vec2(23.,71.));
  vec3 a=veio(q,k,m,fp.yx,C(176.,116.,66.),C(98.,54.,26.),62.,1.15);
  /* nós */
  vec2 nq=q-vec2((k.w-.5)*.17,(m.x-.5)*1.05); float nd=length(nq*vec2(1.,.55)); float tem=step(.62,m.y);
  a=mix(a,C(58.,30.,15.),tem*(1.-smoothstep(.006,.022,nd+(N(q*90.)-.5)*.008))*.85);
  a*=1.-.66*max(risco(b.x,.0016,fp.y),risco(b.y,.0014,fp.x));
  s=S(a,.24,normalize(vec3((k.y-.5)*.006,1.,(k.x-.5)*.010)),.72);
}`, metodo: 'pecas' },

    /* escola: placas de 30 x 30 em paginação, com amarelinha pintada */
    escola: { dur: 2.0, tinta: [1.5, 1.1], texto: [22, 66, 126], extra: 'amarelinha', frag: `
#define ORDEM .30
#define ACASO .10
const float W=.30;
void celula(vec2 p,out vec2 id,out vec2 c){id=floor(p/W);c=(id+.5)*W;}
vec3 paleta(vec2 i){
  float l=floor(uZw/W)-i.y;                    /* fileiras a partir da parede */
  if(i.x>4.&&i.x<10.&&l>1.&&l<15.)return C(34.,84.,152.);
  if(i.x>3.&&i.x<11.&&l>0.&&l<16.)return C(232.,190.,58.);
  return mod(i.x+i.y,2.)<.5?C(216.,224.,214.):C(178.,202.,191.);
}
void base(vec2 p,vec2 fp,out S s){
  vec2 id=floor(p/W),q=p-(id+.5)*W; vec2 b=W*.5-abs(q); vec4 k=H(id);
  float gi=mod(id.x+id.y,2.); vec2 v=gi<.5?q:q.yx; vec2 e=v*vec2(150.,46.)+k.xy*200.;
  float n1=N(e),n2=N(e*2.3+7.); float at=1.-sat(fp.x*150.*.45-.2);
  vec3 a=paleta(id); a*=1.+(k.z-.5)*.05;
  a=mix(a,mix(a*1.25+.02,vec3(.86),.25),smoothstep(.66,.80,n1)*.55*at); a=mix(a,a*.72,smoothstep(.70,.86,n2)*.55*at);
  a*=1.-.42*max(risco(b.x,.0010,fp.x),risco(b.y,.0010,fp.y));
  /* amarelinha */
  vec2 u=vec2((p.x-1.70)/1.10,(floor(uZw/W)*W-.42-p.y)/3.40);
  if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){float m=textureGrad(uExtra,u,vec2(fp.x/1.10,0.),vec2(0.,fp.y/3.40)).r;
    a=mix(a,C(250.,250.,246.)*(1.-.2*max(risco(b.x,.001,fp.x),risco(b.y,.001,fp.y))),m*smoothstep(0.,.06,uTinta*1.1-(1.-u.y)));}
  s=S(a,.24,normalize(vec3((k.x-.5)*.006,1.,(k.y-.5)*.006)),.62);
}`, metodo: 'pecas' },

    /* escritório: carpete em placas de 50 cm, assentadas giradas em 90 graus */
    escritorio: { dur: 1.9, tinta: [1.45, .8], texto: [232, 238, 230], frag: `
#define ORDEM .28
#define ACASO .16
const float W=.50;
void celula(vec2 p,out vec2 id,out vec2 c){id=floor(p/W);c=(id+.5)*W;}
void base(vec2 p,vec2 fp,out S s){
  vec2 id=floor(p/W),q=p-(id+.5)*W; vec2 b=W*.5-abs(q); vec4 k=H(id+5.);
  float g=mod(id.x+id.y,2.); vec2 v=g<.5?q:q.yx, ff=g<.5?fp:fp.yx;
  float faixaV=sat((id.x*.5+id.y*.35+4.)/9.+(k.x-.5)*.75);
  vec3 a=mix(C(60.,70.,66.),C(98.,112.,104.),k.y*.7); if(k.z>.86)a=C(66.,128.,72.); if(k.z<.10)a=C(128.,172.,70.)*.85;
  float l=.5+.5*sin(v.x*1257.); l=mix(l,.5,sat(ff.x*200.*.9-.2));
  float t1=N(vec2(v.x*46.,v.y*5.)+k.xy*200.), t2=N(p*170.); t2=mix(t2,.5,sat(fp.x*170.*.7-.2));
  a*=.74+.30*l+.34*(t1-.5)+.42*(t2-.5); a*=g<.5?1.06:.90;
  a*=1.-.30*max(risco(b.x,.0014,fp.x),risco(b.y,.0014,fp.y));
  s=S(a,1.,vec3(0.,1.,0.),0.);
}`, metodo: 'pecas' },

    /* playground: borracha granulada em placas, em ilhas de cor */
    playground: { dur: 2.0, tinta: [1.5, .8], texto: [250, 250, 244], frag: `
#define ORDEM .30
#define ACASO .20
const float W=.50;
void celula(vec2 p,out vec2 id,out vec2 c){id=floor(p/W);c=(id+.5)*W;}
void base(vec2 p,vec2 fp,out S s){
  vec2 id=floor(p/W),q=p-(id+.5)*W; vec2 b=W*.5-abs(q); vec4 k=H(id+15.); vec2 c=(id+.5)*W;
  vec3 a=C(46.,92.,58.);
  float d1=length((c-vec2(3.1,uZw-1.25))*vec2(1.,1.1)), d2=length((c-vec2(-3.4,uZw-2.35))*vec2(1.,1.15));
  if(d1<1.75)a=C(38.,86.,150.); if(d1<.80)a=C(232.,186.,40.); if(d2<1.55)a=C(176.,52.,44.); if(d2<.60)a=C(232.,186.,40.);
  vec2 gp=p*230.; vec4 g=N4(gp),h=N4(p*118.+9.); float at=1.-sat(fp.x*150.-.35);
  a*=1.+(g.r-.5)*1.25*at+(h.r-.5)*.55*(1.-sat(fp.x*118.*.7-.3)); a=mix(a,vec3(.62,.60,.55),smoothstep(.80,.92,h.g)*.42*at);
  a*=1.+(k.x-.5)*.10;
  float j=max(risco(b.x,.003,fp.x),risco(b.y,.003,fp.y)); a*=1.-.62*j;
  s=S(a,1.,normalize(vec3((g.g-.5)*.55*at,1.,(g.b-.5)*.55*at)),0.);
}`, metodo: 'pecas' },

    /* hotel: porcelanato polido de 60 x 120, branco de veio cinza, letra em bronze */
    hotel: { dur: 1.95, tinta: [1.4, .8], texto: [122, 82, 34], metal: 1, frag: `
#define ORDEM .29
#define ACASO .14
const vec2 W=vec2(1.2,.6);
void celula(vec2 p,out vec2 id,out vec2 c){float l=floor(p.y/W.y);float o=mod(l,2.)*W.x*.5;id=vec2(floor((p.x+o)/W.x),l);c=vec2((id.x+.5)*W.x-o,(l+.5)*W.y);}
float campo(vec2 p){vec2 w=vec2(fbm(p*.7+3.),fbm(p*.7+31.))-.5;return fbm(vec2(p.x*.40,p.y*1.45)+w*1.25)-.5;}
void base(vec2 p,vec2 fp,out S s){
  vec2 id,c; celula(p,id,c); vec2 q=p-c,b=W*.5-abs(q); vec4 k=H(id+33.);
  vec2 v=(k.x>.5?q:-q)+k.yz*60.; v=mat2(.82,.57,-.57,.82)*v;
  float g=fbm(v*1.6),n1=campo(v*1.25),n2=campo(v*2.6+20.),f1=smoothstep(.30,.70,fbm(v*.9+50.));
  float v1=1.-smoothstep(0.,.020+.02*g,abs(n1)),h1=1.-smoothstep(0.,.16,abs(n1+.02)),v2=1.-smoothstep(0.,.018,abs(n2));
  vec3 a=mix(C(230.,230.,226.),C(212.,214.,212.),g);
  a=mix(a,C(150.,155.,156.),h1*f1*.50); a=mix(a,C(92.,98.,101.),v1*f1*.80); a=mix(a,C(140.,134.,122.),v2*(.18+.42*g));
  a*=1.-.40*max(risco(b.x,.0011,fp.x),risco(b.y,.0011,fp.y));
  s=S(a*.94,.03,normalize(vec3((k.x-.5)*.004,1.,(k.y-.5)*.004)),1.2);
}`, metodo: 'pecas' },

    /* academia: borracha preta pastilhada */
    academia: { dur: 1.9, tinta: [1.4, .8], texto: [244, 246, 242], frag: `
#define ORDEM .28
#define ACASO .16
const float W=.50;
void celula(vec2 p,out vec2 id,out vec2 c){id=floor(p/W);c=(id+.5)*W;}
void base(vec2 p,vec2 fp,out S s){
  vec2 id=floor(p/W),q=p-(id+.5)*W; vec2 b=W*.5-abs(q); vec4 k=H(id+2.);
  const float P=.0416666; vec2 g=fract(p/P)-.5; g*=P; float r=length(g), R=.0152; float at=1.-sat(max(fp.x,fp.y*.55)/P*2.1-.62);
  float topo=1.-smoothstep(R-fp.x*.6,R+fp.x*.6,r); float bis=exp(-pow((r-R)/(.0024+fp.x*.5),2.));
  vec3 a=C(40.,42.,42.)*(1.+(k.x-.5)*.10); a*=1.+(N(p*300.)-.5)*.30*(1.-sat(fp.x*300.*.4-.1));
  a*=mix(1.,mix(.52,1.18,topo),at);
  vec2 dir=g/max(r,1e-4); vec3 n=normalize(vec3(dir.x*bis*.95*at,1.,dir.y*bis*.95*at)); n.xz+=(k.xy-.5)*.006;
  a*=1.-.6*max(risco(b.x,.0014,fp.x),risco(b.y,.0014,fp.y));
  a+=vec3(.05,.054,.054)*bis*at*sat(.5-dir.y*.9+dir.x*.4);
  s=S(a,.42,normalize(n),.95);
}`, metodo: 'pecas' },

    /* hospital: vinílico homogêneo em manta de 2 m, com cordão de solda */
    hospital: { dur: 2.45, tinta: [1.75, .8], texto: [8, 70, 92], frag: `
vec3 tom(vec2 p,vec2 fp){
  vec2 e=vec2(p.x*210.,p.y*34.); float at=1.-sat(fp.x*210.*.42-.2); float n=N(e),m=N(e*vec2(.55,.8)+31.),o=N(e*vec2(1.4,1.2)+77.);
  vec3 a=C(150.,196.,206.); a=mix(a,C(206.,226.,228.),smoothstep(.56,.78,n)*.62*at+.12*(1.-at)); a=mix(a,C(96.,150.,166.),smoothstep(.60,.82,m)*.55*at+.08*(1.-at));
  a=mix(a,C(228.,236.,234.),smoothstep(.76,.88,o)*.5*at); return a*(1.+(N(p*vec2(3.,1.2))-.5)*.045);
}
vec3 avesso(vec2 p){return C(158.,186.,190.)*(.95+.1*N(p*40.));}
void base(vec2 p,vec2 fp,out S s){
  vec3 a=tom(p,fp); float d=abs(p.x-floor(p.x/2.+.5)*2.); a=mix(a,C(88.,140.,154.),risco(d,.0022,fp.x)*.85);
  s=S(a,.27,normalize(vec3((N(p*1.7)-.5)*.010,1.,(N(p*1.7+20.)-.5)*.010)),.60);
}`, metodo: 'bobinas' },

    /* jardim: grama sintética, também em bobina, fio por fio */
    jardim: { dur: 2.45, tinta: [1.75, .8], texto: [240, 243, 236], proprio: 1, frag: `
vec3 avesso(vec2 p){float l=smoothstep(.35,.5,abs(fract(p.x*52.)-.5));return mix(C(34.,36.,36.),C(58.,60.,58.),l);}
void base(vec2 p,vec2 fp,out S s){s=S(vec3(.05,.16,.03),1.,vec3(0.,1.,0.),0.);}
vec3 assentado(vec3 ro,vec3 rd,vec3 p,vec2 fp){
  const float A=.036; float y=0.,sj=H(gl_FragCoord.xy+floor(uJit*97.)).w; vec2 e=p.xz; vec4 h=vec4(.5);
  for(int i=0;i<24;i++){
    float u=1.-(float(i)+sj)/24.; vec2 q=ro.xz+rd.xz*((u*A-ro.y)/rd.y);
    vec2 v=q+(N4(q*7.).xy-.5)*.034*u*u; vec2 g=v*215.,f=fract(g)-.5; vec4 k=H(floor(g));
    if(u<.42+.58*k.x&&length((f-(k.yz-.5)*.45)*vec2(1.,.72))<.52*(1.-u/(.46+.58*k.x))+.05){y=u;e=v;h=k;break;}
  }
  float lista=step(1.,mod(p.x+40.,4.)*.5+.0)*1.;
  vec3 a=mix(C(18.,44.,14.),mix(C(74.,134.,44.),C(112.,160.,62.),h.w),y*y*.55+y*.45);
  a*=1.+.10*(lista-.5); a*=.86+.28*fbm(p.xz*1.4);
  float fz=uZw-p.z,ln=step(abs(e.y-(uZw-1.02)),.05)*step(sat((p.x+6.)/12.),uTinta*1.2);
  float m=max(letra(e,fp),ln); a=mix(a,uCorTxt*(.35+.65*y),m*.93);
  S s=S(a,1.,normalize(vec3((h.y-.5)*.9,1.,(h.z-.5)*.9)),0.); return ilumina(p,s,rd)*(.55+.62*y);
}`, metodo: 'bobinas' },

    /* garagem: poliuretano autonivelante com faixa de segurança */
    garagem: { dur: 3.0, tinta: [2.0, .9], texto: [248, 250, 250], frag: `
void base(vec2 p,vec2 fp,out S s){
  vec3 a=mix(C(66.,134.,172.),C(80.,148.,184.),fbm(p*.9)); a*=1.+(N(p*240.)-.5)*.05*(1.-sat(fp.x*240.*.5-.1));
  float fz=uZw-p.y, u=sat((p.x+6.)/12.); float an=step(u,uTinta*1.2);
  float am=risco(abs(fz-.72),.05,fp.y)*an; am=max(am,risco(abs(p.x-2.75),.05,fp.x)*step(.72,fz)*step(sat(fz/6.),uTinta*1.2));
  am=max(am,risco(abs(p.x+2.95),.05,fp.x)*step(.72,fz)*step(sat(fz/6.),uTinta*1.2));
  a=mix(a,C(240.,196.,36.),am);
  s=S(a,.035,normalize(vec3((N(p*2.3)-.5)*.012,1.,(N(p*2.3+9.)-.5)*.012)),1.35);
}`, metodo: 'derrama' }
  };

  /* ------------------------------------------------------------ principal */
  var MAIN = `
void main(){
  vec2 v=(gl_FragCoord.xy+uJit-uRes*.5)/uF; float sn=sin(uPitch),cs=cos(uPitch);
  vec3 ro=vec3(0.,uH,0.),rd=normalize(vec3(v.x,-sn+v.y*cs,cs+v.y*sn)),p,c; vec2 fp; bool chao=true;
  if(uTopo>.5){ro=vec3(v.x+uLado,2.,v.y+uTopo);rd=vec3(0.,-1.,0.);p=vec3(ro.x,0.,ro.z);fp=vec2(1./uF);}   /* vista de cima, para fazer amostras */
  else{
#ifdef TEM_BOBINA
    if(uFim<.5&&bobina(ro,rd,c)){cor=vec4(c,1.);return;}
#endif
    float tf=rd.y<-1e-4?-ro.y/rd.y:1e5,tw=uZw/rd.z; chao=tf<tw; p=ro+rd*(chao?tf:tw);
    float d=dot(p-ro,vec3(0.,-sn,cs))/uF; fp=vec2(d,d/max(-rd.y,.05));
  }
  /* instala() aparece uma vez só: cada chamada a mais copia o piso inteiro no programa e dobra o tempo de preparo */
  if(chao)c=instala(ro,rd,p,fp); else c=parede(p,uZw/uF);
  cor=vec4(c,1.);
}`;
  /* revelação final: curva de filme suave, sRGB e um sopro de grão contra faixas */
  var REVELA = `#version 300 es
precision highp float; out vec4 cor; uniform sampler2D uImg,uRuido; uniform vec2 uRes;
void main(){
  vec3 c=textureLod(uImg,gl_FragCoord.xy/uRes,0.).rgb;
  c*=1.42; c=c*(1.+c*.15)/(1.+c*.62)*1.105;
  c=mix(c,.74+.26*(1.-exp(-(c-.74)/.34)),step(.74,c));
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  float g=texelFetch(uRuido,ivec2(gl_FragCoord.xy)&255,0).x-.5;
  cor=vec4(c+g/180.,1.);
}`;

  /* amarelinha de pátio: 1,10 x 3,40 m, céu encostado na parede */
  function amarelinha() {
    var e = 640, cv = document.createElement('canvas'), c = cv.getContext('2d'), L = .42 * e, W2 = 1.10 * e, y = 3.40 * e, i;
    cv.width = Math.round(W2); cv.height = Math.round(y);
    c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = .036 * e; c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
    function num(t, x, yy, corpo) { c.font = '700 ' + corpo + 'px Archivo, sans-serif'; c.fillText(t, x, yy + corpo * .04); }
    y -= c.lineWidth * .6;
    [['1'], ['2', '3'], ['4'], ['5', '6'], ['7'], ['8', '9'], ['10']].forEach(function (linha) {
      y -= L; var x0 = W2 / 2 - linha.length * L / 2;
      for (i = 0; i < linha.length; i++) { c.strokeRect(x0 + i * L, y, L, L); num(linha[i], x0 + (i + .5) * L, y + L / 2, .27 * e); }
    });
    var r = L * 1.0; c.beginPath(); c.moveTo(W2 / 2 - r, y); c.arc(W2 / 2, y, r, Math.PI, 0); c.closePath(); c.stroke(); num('céu', W2 / 2, y - r * .42, .19 * e);
    return cv;
  }

  /* ================================================================ motor */
  function sorteio(a) {
    return function () {
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function halton(i, b) { var f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }

  function fonte(id) {
    var p = PISOS[id];
    return COMUM.replace('out vec4 cor;', (p.metodo === 'bobinas' ? '#define TEM_BOBINA\n' : '') + 'out vec4 cor;') +
      LETRA + (p.madeira ? MADEIRA : '') + p.frag + (p.proprio ? '' : PISO) + METODO[p.metodo] + MAIN;
  }

  function Sala(canvas, op) {
    op = op || {};
    var gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true, preserveDrawingBuffer: !!op.guardar });   /* sem placa de vídeo de verdade, fica a imagem */
    if (!gl) throw new Error('WebGL2 indisponível');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('sem alvo de ponto flutuante');
    var paralelo = gl.getExtension('KHR_parallel_shader_compile');
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    var AMOSTRAS = op.amostras || 40, LIMITE = op.limite || 3.4e6;

    var progs = {}, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    function monta(chave, frag) {
      if (progs[chave]) return progs[chave];
      var p = gl.createProgram(), par = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].map(function (d) {
        var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(p, s); return s;
      });
      gl.linkProgram(p);
      return (progs[chave] = { p: p, s: par, ok: false, u: {} });
    }
    function pronto(o) {
      if (o.ok) return true;
      if (paralelo && !gl.getProgramParameter(o.p, paralelo.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS))
        throw new Error('shader: ' + (gl.getShaderInfoLog(o.s[1]) || gl.getProgramInfoLog(o.p)));
      return (o.ok = true);
    }
    function U(o, n) { return n in o.u ? o.u[n] : (o.u[n] = gl.getUniformLocation(o.p, n)); }

    /* texturas */
    function tex(filtro, borda) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtro); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, borda); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, borda);
      return t;
    }
    var ruido = tex(gl.LINEAR, gl.REPEAT), r = sorteio(325), dados = new Float32Array(256 * 256 * 4);
    for (var i = 0; i < dados.length; i++) dados[i] = r();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 256, 256, 0, gl.RGBA, gl.FLOAT, dados);
    var texto = tex(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE), extra = tex(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    [texto, extra].forEach(function (t) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    });
    function sobe(t, cv) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
    }

    /* alvos: agora (desenho) e antes (o piso anterior) */
    function alvo() { return { t: tex(gl.LINEAR, gl.CLAMP_TO_EDGE), f: gl.createFramebuffer(), w: 0, h: 0 }; }
    function mede(a, w, h) {
      if (a.w === w && a.h === h) return;
      a.w = w; a.h = h; gl.bindTexture(gl.TEXTURE_2D, a.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.t, 0);
    }
    var agora = alvo(), antes = alvo(), ponta = alvo();

    var g = null, W = 0, HH = 0, dpr = 1, escala = 1, atual = null, fila = null, instalando = false, t0 = 0, n = 0, raf = 0, visivel = true, congelado = null;
    var quadros = 0, soma = 0, ponto = new Uint8Array(4), temTexto = false, temExtra = false;

    function passe(o, dest, w, h) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dest); gl.viewport(0, 0, w, h); gl.useProgram(o.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ruido); gl.uniform1i(U(o, 'uRuido'), 0);
    }
    /* t em segundos desde o começo da instalação; t < 0 quer dizer assentado */
    function cena(id, t, k) {
      var o = progs[id], p = PISOS[id], s = t < 0 ? 1 : escala, w = Math.round(W * s), h = Math.round(HH * s);
      mede(agora, w, h); passe(o, agora.f, w, h);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, antes.t); gl.uniform1i(U(o, 'uAntes'), 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texto); gl.uniform1i(U(o, 'uTexto'), 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, extra); gl.uniform1i(U(o, 'uExtra'), 3);
      gl.uniform2f(U(o, 'uRes'), w, h);
      gl.uniform2f(U(o, 'uJit'), k ? halton(k, 2) - .5 : 0, k ? halton(k, 3) - .5 : 0);
      gl.uniform1f(U(o, 'uF'), g.f * dpr * s); gl.uniform1f(U(o, 'uPitch'), g.pitch); gl.uniform1f(U(o, 'uH'), g.H); gl.uniform1f(U(o, 'uZw'), g.zw);
      gl.uniform1f(U(o, 'uBar'), g.barrado); gl.uniform1f(U(o, 'uTopo'), g.topo || 0); gl.uniform1f(U(o, 'uLado'), g.lado || 0); gl.uniform1f(U(o, 'uXp'), g.xp || 4.7); gl.uniform1f(U(o, 'uSolF'), g.sol == null ? 1 : g.sol);
      gl.uniform1f(U(o, 'uT'), t); gl.uniform1f(U(o, 'uFim'), t < 0 ? 1 : 0);
      gl.uniform1f(U(o, 'uTinta'), t < 0 ? 1 : p.tinta ? Math.min(1, Math.max(0, (t - p.tinta[0]) / p.tinta[1])) : 0);
      gl.uniform1f(U(o, 'uMetal'), p.metal || 0); gl.uniform1f(U(o, 'uTemTxt'), temTexto && p.texto && g.txt ? 1 : 0);
      if (g.txt) gl.uniform4f(U(o, 'uTxt'), g.txt.x, g.txt.z, g.txt.w, g.txt.d);
      if (p.texto) gl.uniform3f(U(o, 'uCorTxt'), Math.pow(p.texto[0] / 255, 2.2), Math.pow(p.texto[1] / 255, 2.2), Math.pow(p.texto[2] / 255, 2.2));
      if (k) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / (k + 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    }
    function mostra() {
      var o = progs.revela; if (canvas.width !== W || canvas.height !== HH) { canvas.width = W; canvas.height = HH; }
      passe(o, null, W, HH); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, agora.t); gl.uniform1i(U(o, 'uImg'), 1);
      gl.uniform2f(U(o, 'uRes'), W, HH); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function dura(id) { var p = PISOS[id]; return Math.max(p.dur || 0, p.tinta ? p.tinta[0] + p.tinta[1] : 0) + .05; }

    function laco(now) {
      raf = 0; if (!visivel || !g) return;
      var vivo = false;
      try {
        if (fila && pronto(monta(fila.id, fonte(fila.id)))) {
          var f = fila; fila = null;
          if (f.animar) { var x = antes; antes = agora; agora = x; instalando = true; t0 = 0; quadros = 0; soma = 0; }
          else instalando = false;
          atual = f.id; n = 0;
          if (PISOS[atual].extra === 'amarelinha' && !temExtra) { sobe(extra, amarelinha()); temExtra = true; } if (op.aoTrocar) op.aoTrocar(atual, f.animar);
        } else if (fila) {
          /* placa que não consegue preparar o piso em 6 s: melhor a imagem pronta */
          if (!fila.desde) { fila.desde = now; fila.vezes = 0; }
          if (++fila.vezes > 40 && now - fila.desde > 6000) throw new Error('preparo lento demais');
          vivo = true;
        }
        if (atual) {
          if (instalando && !t0) {
            /* no primeiro desenho a placa termina de montar o programa e pode demorar: o relógio só começa depois dele */
            cena(atual, 0, 0); mostra(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, ponto); t0 = -1; vivo = true;
          } else if (instalando) {
            if (t0 < 0) t0 = now;
            var t = congelado != null ? congelado : (now - t0) / 1000;
            if (t >= dura(atual)) { instalando = false; n = 0; if (op.aoAssentar) op.aoAssentar(atual); }
            else {
              /* nos primeiros quadros mede quanto a placa de vídeo leva; se for lenta, instala em resolução menor */
              var c0 = quadros < 6 ? performance.now() : 0;
              cena(atual, t, 0); mostra();
              if (c0) {
                gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, ponto); if (quadros) soma += performance.now() - c0;
                if (quadros === 2 && soma > 300) throw new Error('placa lenta demais');
                if (++quadros === 6) { var custo = soma / 5; if (custo > 13) escala = .62; else if (custo < 5) escala = 1; }
              }
              if (congelado == null) vivo = true;
            }
          }
          if (!instalando && n < AMOSTRAS) { cena(atual, -1, n); n++; mostra(); vivo = vivo || n < AMOSTRAS; if (n === AMOSTRAS && op.aoFinalizar) op.aoFinalizar(atual); }
        }
      } catch (e) { fila = null; atual = null; if (op.aoFalhar) op.aoFalhar(e); else throw e; return; }
      if (vivo) acorda();
    }
    function acorda() { if (!raf) raf = requestAnimationFrame(laco); }

    monta('revela', REVELA);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (op.aoFalhar) op.aoFalhar(new Error('contexto perdido')); });

    /* ---------- o que a página usa ---------- */
    /* m: medidas em px CSS vindas do HTML, para a sala casar com o texto da página
       { w, h, cabeca: fim do cabeçalho, junta: onde a parede encontra o piso } */
    this.geometria = function (m) {
      dpr = Math.min(m.dpr || window.devicePixelRatio || 1, 2);
      while (m.w * m.h * dpr * dpr > LIMITE && dpr > 1) dpr = Math.max(1, dpr - .1);
      W = Math.max(2, Math.round(m.w * dpr)); HH = Math.max(2, Math.round(m.h * dpr));
      if (m.topo) { g = { f: m.f, topo: m.topo, lado: m.lado, H: 1.55, pitch: 0, zw: 60, barrado: 1, sol: 0 }; }
      else {
        var H = m.altura || 1.55, zw = m.fundo || 5.2, f = m.f || .36 * (m.w + m.h);
        var pitch = Math.atan(H / zw) - Math.atan((m.junta - m.h / 2) / f);
        var noChao = function (y) { return H / Math.tan(pitch + Math.atan((y - m.h / 2) / f)); };
        /* a parede das janelas fica sempre fora do quadro, mesmo em telas muito largas */
        var xp = Math.max(4.7, m.w / 2 / f * (zw * Math.cos(pitch) + H * Math.sin(pitch)) + .3);
        g = { f: f, xp: xp, pitch: pitch, H: H, zw: zw, noChao: noChao, barrado: H - zw * Math.tan(pitch + Math.atan((m.cabeca - m.h / 2) / f)), m: m };
      }
      n = 0; if (atual) acorda();
    };
    /* pinta as linhas do título no piso. caixa em px CSS, medida a meia profundidade:
       { x: esquerda na linha de base, y: centro, w: largura }. A altura sai da proporção das letras. */
    this.titulo = function (linhas, caixa) {
      var px = 300, cv = document.createElement('canvas'), c = cv.getContext('2d'), tipo = '800 expanded ' + px + 'px Archivo, sans-serif', esp = '-4px';
      c.font = tipo; if ('letterSpacing' in c) c.letterSpacing = esp;
      var larg = Math.max.apply(null, linhas.map(function (l) { return c.measureText(l).width; })), alt = px * .90, topo = px * .84;
      cv.width = Math.ceil(larg + 8); cv.height = Math.ceil(topo + alt * (linhas.length - 1) + px * .06);
      c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#fff'; c.font = tipo; if ('letterSpacing' in c) c.letterSpacing = esp;
      c.textBaseline = 'alphabetic'; linhas.forEach(function (l, i) { c.fillText(l, 0, topo + alt * i); });
      sobe(texto, cv); temTexto = true;
      var h = caixa.w * cv.height / cv.width, m = g.m, y1 = caixa.y - h * .5, y2 = caixa.y + h * .5, z1 = g.noChao(y1), dz = z1 - g.noChao(y2);
      var fundura = function (z) { return z * Math.cos(g.pitch) + g.H * Math.sin(g.pitch); };
      var larguraM = caixa.w * fundura(g.noChao(caixa.y)) / g.f, base = (topo + alt * (linhas.length - 1)) / cv.height;
      var recuo = -(c.measureText(linhas[linhas.length - 1]).actualBoundingBoxLeft || 0) / cv.width * larguraM;
      g.txt = { x: (caixa.x - m.w / 2) * fundura(z1 - base * dz) / g.f - recuo, z: z1, w: larguraM, d: dz };
      n = 0; if (atual) acorda();
      return { y1: y1, y2: y2 };
    };
    this.piso = function (id, animar) { fila = { id: id, animar: !!animar && !!atual }; acorda(); };
    /* monta com antecedência, só quando a placa faz isso sem travar a página. com ensaio, faz também o primeiro desenho, de um ponto só */
    this.aquece = function (id, ensaio) {
      if (paralelo && !progs[id]) monta(id, fonte(id));
      var o = progs[id]; if (!o || !pronto(o)) return !paralelo;
      if (ensaio && !o.ensaiado) { o.ensaiado = true; mede(ponta, 1, 1); passe(o, ponta.f, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
      return true;
    };
    this.visivel = function (v) { visivel = v; if (v) acorda(); };
    this.congela = function (t) { congelado = t; acorda(); };
    this.estado = function () { return { atual: atual, instalando: instalando, n: n, escala: escala, w: W, h: HH, dpr: dpr, g: g, ms: quadros > 1 ? soma / (quadros - 1) : 0 }; };
  }
  Sala.pisos = Object.keys(PISOS);
  window.Sala = Sala;
})();
