/* cenas.js: o palco do topo da página.
   Cada foto de obra foi medida (altura do olho, inclinação, lente e linha da parede), então o piso dela
   volta a ser um piso: dá para andar com a câmera, erguer letras em cima e trocar tábua por tábua.
   Unidades: na foto, milésimos da largura; na cena, metros. Precisa de js/letras.js. */
(function () {
  'use strict';
  var G = Math.PI / 180, sen = Math.sin, cos = Math.cos;

  /* f lente, inclina/torce/eixo em graus, olho altura da câmera, base onde o nome fica de pé, topo quanto da tela sobra acima dele,
     de_cima alvo da câmera aérea [x, z, largura da vista, guina], frente objeto recortado que passa na frente do nome */
  var OBRAS = [
    { id: 'mackenzie', alt: 750, f: 1016, inclina: 8.41, torce: -.74, olho: 1.52, eixo: -52.4, base: 343, topo: .545, brilho: .86, pe: [118, 119, 164],
      nome: 'MACKENZIE', silabas: ['MAC', 'KEN', 'ZIE'], lado: 560, de_cima: [-.25, 4.42, 7.2, 37.6], frente: [110.84, 33.69, 380.37, 332.52],
      linha: [0, 332, 26, 328, 113, 320, 263, 306, 287, 304, 323, 300.5, 355, 297.5, 408, 292, 460, 287.5, 500, 283.5, 567, 283, 640, 288, 700, 291, 760, 297, 800, 300, 900, 300.5, 1000, 301] },
    { id: 'santo-andre', alt: 750, f: 1021, inclina: 16.18, torce: -3.99, olho: 1.38, eixo: -41.3, base: 322, topo: .54, brilho: .74, pe: [170, 159, 111],
      nome: 'SANTO ANDRÉ', silabas: ['SANTO', 'ANDRÉ'], lado: 330, de_cima: [-.1, 3.5, 5.2, 48.7],
      linha: [0, 166.5, 64, 162, 68, 157, 121, 152, 232, 138.8, 271, 134, 318, 133, 500, 131.5, 600, 132.5, 712, 133, 886, 133, 1000, 135.5] },
    { id: 'quadra', alt: 750, f: 730, inclina: 6.63, torce: -1.32, olho: 1.52, eixo: 24.9, base: 428, topo: .545, brilho: .22, pe: [42, 108, 75],
      nome: 'QUADRA', silabas: ['QUA', 'DRA'], lado: 520, de_cima: [.6, 4.9, 8, 24.9],
      linha: [0, 357, 78, 350, 187, 341, 268, 335.5, 330, 331.5, 400, 330, 430, 332.5, 500, 333, 700, 333, 876, 333, 904, 365, 939, 400.5, 975, 433, 1000, 461.5] },
    { id: 'academia', alt: 802, f: 1000, inclina: 10.4, torce: 0, olho: 1.55, eixo: 0, base: 486, topo: .545, brilho: .62, pe: [21, 103, 131],
      nome: 'ACADEMIA', silabas: ['ACA', 'DEMIA'], lado: 470, larg: .85, meio: .452, de_cima: [0, 4.3, 6, 8], frente: [855.47, 334.47, 1000, 687.5],
      linha: [0, 395, 90, 395, 98, 389, 250, 389, 390, 389, 425, 395, 490, 395, 500, 388, 560, 388, 565, 394, 690, 394, 700, 399, 708, 412, 724, 415, 731, 434, 750, 435, 753, 449, 770, 460, 780, 461, 783, 479, 840, 479, 843, 470, 1000, 455] },
    { id: 'ginasio', acento: 1.38, alt: 562, f: 751, inclina: 12.18, torce: -.81, olho: 1.43, eixo: 12.5, base: 300, topo: .54, brilho: .5, pe: [201, 153, 82],
      nome: 'GINÁSIO', silabas: ['GINÁ', 'SIO'], lado: 430, de_cima: [.2, 4.4, 7, 12.5],
      linha: [0, 211, 50, 203.5, 67, 199.5, 180, 183, 352, 159.8, 404, 157, 500, 155.2, 645, 154.2, 725, 153.6, 1000, 154] }
  ];
  var LARG = .42, COMP = 2.1, ESP = .055;   /* tábua, em metros: a espessura está exagerada para aparecer */

  function aperta(v, a, b) { return v < a ? a : v > b ? b : v; }
  function trecho(v, a, b) { return aperta((v - a) / (b - a), 0, 1); }
  function suave(t) { return t * t * (3 - 2 * t); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function acaso(n) { var x = sen(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }

  /* ------------------------------------------------------------- câmera */
  function base(c) {                                  /* direita, baixo, frente */
    var sg = sen(c.guina), cg = cos(c.guina), si = sen(c.inclina), ci = cos(c.inclina);
    return [[cg, 0, -sg], [-sg * si, -ci, -cg * si], [sg * ci, -si, cg * ci]];
  }
  function soma(a, p, b, q) { return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]; }
  function esc(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function matriz(linhas, C) {                        /* linhas [vetor, constante] para mat4 por colunas */
    var m = new Float32Array(16);
    for (var i = 0; i < 4; i++) { var v = linhas[i][0]; m[i] = v[0]; m[4 + i] = v[1]; m[8 + i] = v[2]; m[12 + i] = linhas[i][1] - esc(v, C); }
    return m;
  }
  function vista(c, W, H) {
    var b = base(c), cr = cos(c.torce || 0), sr = sen(c.torce || 0), hx = soma(b[0], cr, b[1], -sr), hy = soma(b[0], sr, b[1], cr), n = .12, l = 140;
    return matriz([[soma(b[2], 2 * c.ox / W - 1, hx, 2 * c.F / W), 0], [soma(b[2], 1 - 2 * c.oy / H, hy, -2 * c.F / H), 0], [soma(b[2], (l + n) / (l - n), b[2], 0), -2 * l * n / (l - n)], [b[2], 0]], c.pos);
  }
  /* da cena de volta para a foto: x/1000 e y/alt */
  function paraFoto(o) {
    var c = { guina: 0, inclina: o.inclina * G }, b = base(c), cr = cos(o.torce * G), sr = sen(o.torce * G);
    return matriz([[soma(b[2], .5, soma(b[0], cr, b[1], -sr), o.f / 1000), 0], [soma(b[2], .5, soma(b[0], sr, b[1], cr), o.f / o.alt), 0], [b[2], 0], [[0, 0, 0], 1]], [0, o.olho, 0]);
  }
  function raio(o, x, y) {
    var u = (x - 500) / o.f, v = (y - o.alt / 2) / o.f, cr = cos(o.torce * G), sr = sen(o.torce * G), ci = cos(o.inclina * G), si = sen(o.inclina * G);
    var a = u * cr + v * sr, b = -u * sr + v * cr; return [a, -(b * ci + si), ci - b * si];
  }
  function noChao(o, x, y) { var r = raio(o, x, y), t = -o.olho / r[1]; return [r[0] * t, r[2] * t]; }
  function projeta(c, p) {
    var b = base(c), d = [p[0] - c.pos[0], p[1] - c.pos[1], p[2] - c.pos[2]], z = esc(d, b[2]);
    return [c.ox + c.F * esc(d, b[0]) / z, c.oy + c.F * esc(d, b[1]) / z, z];
  }

  /* ------------------------------------------------------------- shaders */
  var CAB = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n';
  var RUIDO = 'float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}' +
    'float rd(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}';

  var VS_TABUA = CAB +
    'layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in vec4 aO;' +
    'uniform mat4 uVP;uniform vec4 uEixo,uPostas;uniform float uEsp,uBeira;uniform vec3 uVento;out vec3 vR,vW,vN;out vec3 vF;' +
    'vec3 roda(vec3 v,vec3 e,float a){return mix(dot(e,v)*e,v,cos(a))+cross(e,v)*sin(a);}' +
    'void main(){vec3 A=vec3(uEixo.x,0.,uEixo.y),B=vec3(uEixo.y,0.,-uEixo.x),C=vec3(aC.x,0.,aC.y);' +
    'vec3 L=B*aP.x*uEixo.z+A*aP.z*uEixo.w,N=B*aN.x+A*aN.z+vec3(0.,aN.y,0.);' +
    'float o=uPostas.w<.5?aO.x:aO.y,k=clamp((uPostas.x*(1.+uPostas.y)-o)/uPostas.y,0.,1.);if(uPostas.w>.5&&aC.z<.6)k=min(k,clamp(uBeira*1.5-aO.z*.5,0.,1.));float e=1.-k,q=pow(max(0.,1.-k/.94),1.6);' +
    'vR=C+L;vF=vec3(aN.y,-aP.y,k);' +
    /* a tábua chega girando nos dois eixos, endireita e assenta */
    'L.y+=aP.y*uEsp;float a=q*(aO.z-.42)*2.6,b=q*(.55+aO.w*.9);L=roda(roda(L,A,a),B,b);N=roda(roda(N,A,a),B,b);' +
    'vec3 D=vec3(0.,e*e*uPostas.z*(.8+.4*aO.w),0.)+uVento*e*e*(.5+aO.z);' +
    'vW=C+L+D;vN=N;gl_Position=k<=0.?vec4(2.,2.,2.,1.):uVP*vec4(vW,1.);}';

  /* o piso: a cor vem da foto, projetada do lugar em que cada ponto repousa */
  var FS_TABUA = CAB +
    'in vec3 vR,vW,vN,vF;uniform mat4 uFoto;uniform sampler2D uTex,uMasc,uReflexo,uSombra;uniform vec2 uTela;uniform vec3 uOlho;' +
    'uniform vec4 uNome,uPlanta;uniform float uBrilho,uLuz;out vec4 cor;' +
    'void main(){vec4 t=uFoto*vec4(vR,1.);vec2 uv=t.xy/t.z;vec3 c=texture(uTex,uv).rgb;if(t.z<.05||texture(uMasc,uv).r<.5)discard;' +
    'vec2 fr=max(abs(uv-.5)-.5,0.);float fo=max(fr.x,fr.y);if(fo>0.)c=mix(c,textureLod(uTex,clamp(uv,vec2(.012),vec2(.988)),5.2).rgb,smoothstep(0.,.006,fo));' +
    'vec3 n=normalize(vN),L=normalize(vec3(-.28,.9,-.33)),V=normalize(uOlho-vW);float solta=1.-vF.z;' +
    'if(vF.x<.5){float f=vF.y;c=vF.x<-.5?vec3(.34,.33,.31):f<.24?c*.82:f<.33?vec3(.16,.12,.08):vec3(.74,.60,.41)*(.80+.2*step(.5,fract(f*4.5)));c*=.45+.6*max(dot(n,L),0.);}' +
    'else{float d=max(dot(n,L),0.)/.9;c*=mix(1.,.30+.72*d,min(1.,solta*5.));c+=vec3(1.,.98,.94)*pow(max(dot(n,normalize(L+V)),0.),42.)*min(1.,solta*3.)*.55;' +
    'if(uNome.w>0.&&solta<.001){' +
    'vec2 p=(vR.xz-uPlanta.xy)/uPlanta.zw*.5+.5;float j=max(uNome.z-vR.z,0.)/uNome.z;' +
    'if(all(greaterThan(p,vec2(0.)))&&all(lessThan(p,vec2(1.)))){float s=.70*textureLod(uSombra,p,min(1.6+j*46.,5.4)).r*exp(-j*13.)+.22*textureLod(uSombra,p,5.2).r;c*=1.-min(.70,s)*uNome.w*smoothstep(0.,.2,p.y);}' +
    'vec2 g=gl_FragCoord.xy/uTela;float nv=clamp(log2(1.+j*7.5),0.,3.2),h=.0008*(1.+j*6.);' +
    'vec4 r=(textureLod(uReflexo,g+vec2(h,h*1.6),nv)+textureLod(uReflexo,g+vec2(-h,h*2.6),nv)+textureLod(uReflexo,g+vec2(h*.6,-h*2.),nv)+textureLod(uReflexo,g-vec2(h*.7,h*2.8),nv))*.25;' +
    'float m=uBrilho*uNome.w*exp(-j*1.5)*(.72+.28*pow(1.-max(V.y,0.),3.));c=c*(1.-r.a*m*.72)+r.rgb*m*.92;}}' +
    'cor=vec4(c*uLuz,1.);}';

  var VS_PAREDE = CAB + 'layout(location=0) in vec3 aP;uniform mat4 uVP;out vec3 vW;void main(){vW=aP;gl_Position=uVP*vec4(aP,1.);}';
  /* paredes: em preto e branco, sobem do piso em faixas */
  var FS_PAREDE = CAB + 'in vec3 vW;uniform mat4 uFoto;uniform sampler2D uTex;uniform vec4 uSobe;uniform vec3 uNoite;out vec4 cor;' +
    'float h(float x){return fract(sin(x*91.7)*4375.5);}' +
    'void main(){vec4 t=uFoto*vec4(vW,1.);if(t.z<.1)discard;vec2 uv=t.xy/t.z;if(uv.y<-.06||uv.x<-.06||uv.x>1.06)discard;' +
    'float f=floor(uv.x*30.),k=clamp(uSobe.x*1.7-h(f)*.34-abs(uv.x-.5)*.7,0.,1.);k=k*k*(3.-2.*k);if(uv.y<mix(.72,-.1,k))discard;' +
    'vec3 c=texture(uTex,uv).rgb;c+=.16*smoothstep(.05,0.,uv.y-mix(.72,-.1,k))*step(k,.995);cor=vec4(mix(uNoite,c,uSobe.y),1.);}';

  var VS_LETRA = CAB +
    'layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in float aK;' +
    'uniform mat4 uVP;uniform vec4 uL[12],uPal,uPlanta;uniform float uGrossa;uniform int uModo;out vec3 vL,vN,vW;' +
    'void main(){vec4 l=uL[int(aK+.5)];float s=sin(l.x),c=cos(l.x),e=uGrossa*l.z;vec3 p=vec3(aP.xy,(aP.z-1.)*e);' +
    /* tomba para trás, com a dobradiça no pé de trás */
    'vec3 q=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c+uGrossa),w=vec3(uPal.x,l.y,uPal.y)+q*uPal.z;vL=aP;vN=vec3(aN.x,aN.y*c-aN.z*s,aN.y*s+aN.z*c);' +
    'if(uModo==2){vec2 g=w.xz+w.y*vec2(.22,-.50);gl_Position=vec4((g-uPlanta.xy)/uPlanta.zw,0.,1.);vW=w;return;}' +
    'if(uModo==1){w.y=-w.y;vN.y=-vN.y;}vW=w;gl_Position=uVP*vec4(w,1.);}';
  var FS_LETRA = CAB + 'in vec3 vL,vN,vW;uniform vec3 uPe;uniform int uModo;uniform float uLuz;out vec4 cor;' +
    'void main(){if(uModo==2){cor=vec4(1.);return;}vec3 n=normalize(vN);if(uModo==1)n.y=-n.y;float d=max(dot(n,normalize(vec3(-.42,.70,-.58))),0.),y=clamp(vL.y,0.,1.);' +
    'vec3 amb=mix(vec3(1.),uPe*1.5+.2,.42*(1.-y)*(1.-y)+.04);vec3 c=amb*.50+vec3(.83,.825,.81)*d;' +
    'c*=mix(.80,1.,smoothstep(0.,.13,y));c*=mix(.955,1.02,y);cor=vec4(min(c,vec3(1.))*uLuz,1.);}';

  var VS_FRENTE = CAB + 'layout(location=0) in vec3 aP;uniform mat4 uVP;uniform vec4 uMove;out vec3 vR;void main(){vR=aP;gl_Position=uVP*vec4(aP+uMove.xyz,1.);}';
  var FS_FRENTE = CAB + 'in vec3 vR;uniform mat4 uFoto;uniform sampler2D uTex;uniform vec4 uCorte,uMove;out vec4 cor;' +
    'void main(){vec4 t=uFoto*vec4(vR,1.);vec2 uv=(t.xy/t.z-uCorte.xy)/(uCorte.zw-uCorte.xy);if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))discard;' +
    'vec4 c=texture(uTex,uv);cor=vec4(c.rgb,c.a*uMove.w);}';

  /* sombra que cada tábua em voo joga no chão */
  var VS_SOMBRA = CAB +
    'layout(location=0) in vec3 aP;layout(location=2) in vec3 aC;layout(location=3) in vec4 aO;uniform mat4 uVP;uniform vec4 uEixo,uPostas;uniform float uBeira;out vec4 vS;' +
    'void main(){vec3 A=vec3(uEixo.x,0.,uEixo.y),B=vec3(uEixo.y,0.,-uEixo.x);float o=uPostas.w<.5?aO.x:aO.y,k=clamp((uPostas.x*(1.+uPostas.y)-o)/uPostas.y,0.,1.);if(uPostas.w>.5&&aC.z<.6)k=min(k,clamp(uBeira*1.5-aO.z*.5,0.,1.));float e=1.-k,m=.05+e*e*.9;' +
    'vec2 t=uEixo.zw*.5+m;vec3 w=vec3(aC.x,.012,aC.y)+B*aP.x*2.*t.x+A*aP.z*2.*t.y;vS=vec4(aP.xz*2.,m/t);gl_Position=k<=.25||k>=1.?vec4(2.,2.,2.,1.):uVP*vec4(w,1.);gl_Position.z-=.0002*gl_Position.w;}';
  var FS_SOMBRA = CAB + 'in vec4 vS;out vec4 cor;void main(){vec2 d=smoothstep(vec2(0.),vS.zw*2.,1.-abs(vS.xy));cor=vec4(0.,0.,0.,d.x*d.y*.5*clamp(1.4-vS.z*1.1,0.,1.));}';

  /* o contrapiso: bruto com trincas, traçado a giz, massa de nivelar e depois liso */
  var VS_CIMENTO = CAB + 'layout(location=0) in vec3 aP;uniform mat4 uVP;uniform vec4 uCentro;out vec3 vW;void main(){vW=vec3(uCentro.x+aP.x*uCentro.w,-uCentro.z,uCentro.y+aP.z*uCentro.w);gl_Position=uVP*vec4(vW,1.);}';
  var FS_CIMENTO = CAB + RUIDO + 'in vec3 vW;uniform sampler2D uCim;uniform vec4 uEixo,uObra,uCentro;uniform vec3 uOlho,uNoite;uniform vec4 uAlvo;out vec4 cor;' +
    'void main(){vec2 p=vW.xz;vec4 a=texture(uCim,p/4.6),b=texture(uCim,p.yx/7.3+.37);vec3 V=normalize(uOlho-vW);' +
    'vec2 g=vec2(dot(p,vec2(uEixo.y,-uEixo.x)),dot(p,uEixo.xy)),q=g-uAlvo.xy;' +
    'float mancha=a.r*.62+b.r*.38;vec3 bruto=vec3(.405,.395,.372)*(.42+1.05*mancha);bruto*=1.-.86*a.g;bruto*=1.-.35*smoothstep(.55,.9,b.a);' +
    /* luz rasante nas ondulações do bruto */
    'bruto*=.86+.5*(a.b-.35);' +
    'vec3 liso=vec3(.455,.458,.44)*(.86+.22*b.b+.10*a.r);liso*=.95+.10*rd(p*.55+7.)+.035*(rd(p*vec2(9.,1.3))-.5);' +
    'float r=length(q*vec2(1.,.8))+(rd(p*1.1)-.5)*1.5+(rd(p*3.7)-.5)*.35,fr=uObra.x*(uAlvo.z+2.6)-1.5,m=smoothstep(.02,-.02,r-fr),molhado=exp(-max(fr-r,0.)*.75)*m*(1.-smoothstep(.86,1.,uObra.x));' +
    'float borda=exp(-pow((r-fr+.05)/.055,2.))*step(.001,uObra.x)*(1.-smoothstep(.9,1.,uObra.x));' +
    'vec3 massa=liso*(1.-.42*molhado);massa+=molhado*.34*pow(max(1.-abs(dot(V,vec3(0.,1.,0.))-.86)*3.,0.),3.)*(.5+.5*rd(p*.8+3.));' +
    'vec3 c=mix(bruto,massa,m);c=mix(c,vec3(.74,.745,.72),borda*.42);' +
    /* paginação a giz: as juntas de cada tábua */
    'float i=floor(g.x/uEixo.z),y=g.y/uEixo.w-fract(i*.37);vec2 l=vec2(abs(fract(g.x/uEixo.z+.5)-.5)*uEixo.z,abs(fract(y+.5)-.5)*uEixo.w),w=fwidth(g)*.6+.0035;' +
    'float giz=max(smoothstep(w.x*1.8,w.x*.6,l.x),smoothstep(w.y*1.8,w.y*.6,l.y)),d=length(q);giz*=smoothstep(0.,.8,uObra.y*uAlvo.z*1.05-d)*(.45+.75*a.r)*(1.-m);c=mix(c,vec3(.93,.95,.90),giz*.72*uObra.w);' +
    /* nível a laser */
    'vec2 z=abs(q-vec2(0.,0.));vec2 lz=exp(-pow(z/(fwidth(g)*.9+.004),vec2(2.)))+.16*exp(-z/.09);float ls=max(lz.x,lz.y)*uObra.z;c+=vec3(.40,1.,.12)*ls*(.75+.5*a.r);' +
    'float far=smoothstep(uAlvo.w*.55,uAlvo.w*1.25,distance(p,uCentro.xy));c=mix(c,uNoite,far);cor=vec4(c,1.);}';

  /* textura do cimento, desenhada uma vez e emendável: r tom, g trincas e furos, b relevo, a poças antigas */
  var VS_TUDO = CAB + 'out vec2 u;void main(){u=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(u*2.-1.,0.,1.);}';
  var FS_CIM = CAB + 'in vec2 u;out vec4 cor;float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}vec2 h2(vec2 p){return vec2(h(p+7.3),h(p+91.7));}' +
    'float n(vec2 p,float t){p*=t;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(mod(i,t)),h(mod(i+vec2(1,0),t)),f.x),mix(h(mod(i+vec2(0,1),t)),h(mod(i+vec2(1,1),t)),f.x),f.y);}' +
    'float m(vec2 p,float t,int k){float s=0.,a=.5;for(int i=0;i<k;i++){s+=a*n(p+float(i)*.137,t);t*=2.;a*=.5;}return s;}' +
    'float tr(vec2 p,float t){p*=t;vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 g0=vec2(0),r0=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+h2(mod(i+g,t))-f;float d=dot(r,r);if(d<a){a=d;r0=r;g0=g;}}' +
    'for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=g0+vec2(x,y),r=g+h2(mod(i+g,t))-f;if(dot(r-r0,r-r0)>.0001)b=min(b,dot(.5*(r0+r),normalize(r-r0)));}return b/t;}' +
    'void main(){vec2 p=u;float a=m(p,3.,7),fina=m(p+.31,64.,4),e=m(p*1.+.7,5.,6);vec2 q=p+.035*vec2(m(p,8.,5)-.5,m(p+.5,8.,5)-.5)+.006*vec2(m(p,60.,3)-.5,m(p+.2,60.,3)-.5);' +
    'float g=tr(q,3.),fio=smoothstep(.0034,.0006,g)*smoothstep(.40,.56,m(p+.9,4.,3)),c2=smoothstep(.0018,.0004,tr(q+.21,7.))*smoothstep(.50,.62,m(p+.4,5.,3))*.75;' +
    'float furo=0.;for(int k=0;k<3;k++){float t=34.*pow(2.,float(k));vec2 s=p*t,i=floor(s),f=fract(s);vec2 c=.25+.5*h2(mod(i,t)+float(k)*17.);float r=.05+.17*h(mod(i,t)+3.);furo=max(furo,step(.80,h(mod(i,t)+9.))*smoothstep(r,r*.4,length(f-c)));}' +
    'float pedra=n(p,180.)*.5+n(p+.1,360.)*.5;cor=vec4(clamp(.18+a*.72+(fina-.5)*.34+(pedra-.5)*.22,0.,1.),clamp(max(max(fio,c2),furo*.62),0.,1.),clamp(.5+(e-.5)*1.3+(fina-.5)*.5,0.,1.),m(p+.55,4.,5));}';

  /* --------------------------------------------------------------- malhas */
  var FRENTE = .2;                                    /* profundidade da letra, em alturas de maiúscula */
  function malhaNome(texto) {                         /* face chanfrada, chanfro e laterais. 7 números por ponto: posição, normal e letra */
    var d = window.LETRAS[texto], v = [], ch = .013, zc = ch / FRENTE;
    d[1].forEach(function (letra, k) {
      var dentro = [], ini = 0;
      letra[0].forEach(function (c) {
        var n = c.length / 2, P = [], N = [], i, j;
        for (i = 0; i < n; i++) P.push([c[i * 2] / 1000, c[i * 2 + 1] / 1000]);
        for (i = 0; i < n; i++) { j = (i + 1) % n; var dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1], l = Math.hypot(dx, dy) || 1; N.push([dy / l, -dx / l]); }
        var M = [], Q = [];
        for (i = 0; i < n; i++) {
          var a = N[(i + n - 1) % n], b = N[i], mx = a[0] + b[0], my = a[1] + b[1], ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
          var e = ch / Math.max(.45, mx * a[0] + my * a[1]); Q.push([P[i][0] - mx * e, P[i][1] - my * e]);
          M.push(a[0] * b[0] + a[1] * b[1] > .8 ? [mx, my] : null);
        }
        for (i = 0; i < n; i++) dentro.push(Q[i]);
        for (i = 0; i < n; i++) {
          j = (i + 1) % n; var n0 = M[i] || N[i], n1 = M[j] || N[i], s = .7071;
          var A = [Q[i], 0], B = [Q[j], 0], C = [P[j], zc], D = [P[i], zc], E = [P[j], 1], F = [P[i], 1];
          [[A, n0, 1], [B, n1, 1], [C, n1, 1], [A, n0, 1], [C, n1, 1], [D, n0, 1], [D, n0, 0], [C, n1, 0], [E, n1, 0], [D, n0, 0], [E, n1, 0], [F, n0, 0]].forEach(function (t) {
            v.push(t[0][0][0], t[0][0][1], t[0][1]); if (t[2]) v.push(t[1][0] * s, t[1][1] * s, -s); else v.push(t[1][0], t[1][1], 0); v.push(k);
          });
        }
        ini += n;
      });
      letra[1].forEach(function (i) { v.push(dentro[i][0], dentro[i][1], 0, 0, 0, -1, k); });
    });
    var w = d[0] / 1000; for (var i = 0; i < v.length; i += 7) v[i] -= w / 2;
    return { dados: new Float32Array(v), larg: w, letras: d[1].length };
  }
  function caixa() {
    var v = [], F = [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, -1, 0]];
    F.forEach(function (n) {
      var u = n[1] ? [1, 0, 0] : [0, 1, 0], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (q) {
        var p = [0, 1, 2].map(function (i) { return (n[i] + u[i] * q[0] + w[i] * q[1]) * .5; }); v.push(p[0], p[1] - .5, p[2], n[0], n[1], n[2]);
      });
    });
    return new Float32Array(v);
  }

  /* ================================================================ palco */
  function Palco(tela, op) {
    op = op || {};
    var gl = tela.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('sem webgl2');
    var W = 0, H = 0, livre = 0, D = 1, cenas = OBRAS.map(function (o) { return { o: o }; }), vivo = true, visivel = true, pedido = 0, nitidez = 1;
    var atual = -1, vindo = null, fila = -1, chegou = 0, rola = 0, etapa = {}, alvoX = 0, alvoY = 0, mx = 0, my = 0, antes = 0, fixo = null, calmo = !!op.calmo;

    /* programas */
    var P = {};
    function compila(nome, vs, fs) {
      var p = gl.createProgram(), s = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(function (x) { var q = gl.createShader(x[0]); gl.shaderSource(q, x[1]); gl.compileShader(q); gl.attachShader(p, q); return q; });
      gl.linkProgram(p);
      P[nome] = { p: p, s: s, u: null };
    }
    function usa(nome) {
      var q = P[nome];
      if (!q.u) {
        if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(nome + ': ' + (gl.getProgramInfoLog(q.p) || '') + q.s.map(function (s) { return gl.getShaderInfoLog(s) || ''; }).join(' '));
        q.u = {}; for (var i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { var a = gl.getActiveUniform(q.p, i), k = a.name.replace('[0]', ''); q.u[k] = gl.getUniformLocation(q.p, a.name); }
      }
      gl.useProgram(q.p); return q.u;
    }
    compila('tabua', VS_TABUA, FS_TABUA); compila('parede', VS_PAREDE, FS_PAREDE); compila('letra', VS_LETRA, FS_LETRA); compila('frente', VS_FRENTE, FS_FRENTE);
    compila('sombra', VS_SOMBRA, FS_SOMBRA); compila('cimento', VS_CIMENTO, FS_CIMENTO); compila('cim', VS_TUDO, FS_CIM);

    function buf(dados) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, dados, gl.STATIC_DRAW); return b; }
    function vao(partes) {                              /* [buffer, [[local, tamanho, deslocamento]], passo, por instância] */
      var v = gl.createVertexArray(); gl.bindVertexArray(v);
      partes.forEach(function (p) { gl.bindBuffer(gl.ARRAY_BUFFER, p[0]); p[1].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, p[2] * 4, a[2] * 4); if (p[3]) gl.vertexAttribDivisor(a[0], 1); }); });
      gl.bindVertexArray(null); return v;
    }
    var bCaixa = buf(caixa()), bPlano = buf(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, -1, 1, 0, 1, -1, 0, 1].map(function (n, i) { return n * .5; }))), vazio = gl.createVertexArray();
    var vPlano = vao([[bPlano, [[0, 3, 0]], 3]]);
    /* o piso inteiro, numa peça só, para quando nada se mexe */
    var vInteiro = vao([[buf(new Float32Array([-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0].map(function (n, i) { return i % 6 < 3 ? n * .5 : n; }))), [[0, 3, 0], [1, 3, 3]], 6]]);

    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    function textura(fonte, volta, r8) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      if (r8) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, fonte); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
      gl.generateMipmap(gl.TEXTURE_2D); filtros(volta); return t;
    }
    function filtros(volta) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, volta); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, volta);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
    function alvo(w, h, fundo) {
      var t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (fundo) { var r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r); f.r = r; }
      filtros(gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t: t, f: f, w: w, h: h };
    }
    function liga(u, n, t) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, n); }

    /* cimento */
    var cimento = alvo(1024, 1024, false);
    function assaCimento() {
      usa('cim'); gl.bindFramebuffer(gl.FRAMEBUFFER, cimento.f); gl.viewport(0, 0, 1024, 1024); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(vazio); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, cimento.t); gl.generateMipmap(gl.TEXTURE_2D); filtros(gl.REPEAT);
    }
    /* os programas compilam em paralelo; perguntar antes da hora travaria a página */
    var paralelo = gl.getExtension('KHR_parallel_shader_compile'), pronto = new Promise(function (ok, erro) {
      var nomes = Object.keys(P), t0 = performance.now();
      (function espia() {
        if (!vivo) return;
        if (paralelo && performance.now() - t0 < 8000 && nomes.some(function (n) { return !gl.getProgramParameter(P[n].p, paralelo.COMPLETION_STATUS_KHR); })) return void setTimeout(espia, 12);
        try { nomes.forEach(usa); assaCimento(); ok(); } catch (e) { erro(e); }
      })();
    });
    var sombra = alvo(1024, 512, false), reflexo = null;

    /* ---------------------------------------------------- monta cada obra */
    function linhaY(o, x) { var l = o.linha; for (var i = 0; i < l.length - 2; i += 2) if (x <= l[i + 2]) return mix(l[i + 1], l[i + 3], trecho(x, l[i], l[i + 2])); return l[l.length - 1]; }
    function monta(c, foto, frente) {
      var o = c.o, i, l = o.linha;
      c.foto = paraFoto(o); c.tex = textura(foto, gl.MIRRORED_REPEAT);
      /* máscara do piso, a partir da linha da parede */
      var m = document.createElement('canvas'), mw = 1024, mh = Math.round(mw * o.alt / 1000), x = m.getContext('2d'); m.width = mw; m.height = mh; x.fillStyle = '#000'; x.fillRect(0, 0, mw, mh); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-9, mh + 9);
      for (i = 0; i < l.length; i += 2) x.lineTo((i ? i === l.length - 2 ? 1010 : l[i] : -9) * mw / 1000, l[i + 1] * mw / 1000); x.lineTo(mw + 9, mh + 9); x.fill();
      c.masc = textura(m, gl.MIRRORED_REPEAT, true);
      /* paredes em pé sobre a linha */
      var v = [], g = []; for (i = 0; i < l.length; i += 2) g.push(noChao(o, l[i], l[i + 1])); g.unshift(noChao(o, -60, l[1])); g.push(noChao(o, 1060, l[l.length - 1]));
      for (i = 0; i < g.length - 1; i++) { var a = g[i], b = g[i + 1]; v.push(a[0], 0, a[1], b[0], 0, b[1], b[0], 60, b[1], a[0], 0, a[1], b[0], 60, b[1], a[0], 60, a[1]); }
      c.parede = { v: vao([[buf(new Float32Array(v)), [[0, 3, 0]], 3]]), n: v.length / 3 };
      if (frente) { c.texFrente = textura(frente, gl.CLAMP_TO_EDGE); }
      /* tábuas: toda a área que a foto cobre, alinhadas com a quadra */
      var se = sen(o.eixo * G), ce = cos(o.eixo * G), t = [], u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9;
      for (i = 0; i <= 40; i++) [[-30 + i * 26.5, o.alt + 26], [-30 + i * 26.5, linhaY(o, aperta(i * 25, 0, 1000)) + .5]].forEach(function (q) { var p = noChao(o, q[0], q[1]), u = p[0] * ce - p[1] * se, w = p[0] * se + p[1] * ce; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); });
      var M = c.foto, dentro = function (x, z) { var q = M[2] * x + M[10] * z + M[14]; if (q < .3) return false; var a = (M[0] * x + M[8] * z + M[12]) / q * 1000, b = (M[1] * x + M[9] * z + M[13]) / q * o.alt; return a > -26 && a < 1026 && b < o.alt + 22 && b > linhaY(o, aperta(a, 0, 1000)); };
      var alcance = 0, naFoto = function (x, z) { var q = M[2] * x + M[10] * z + M[14], a = (M[0] * x + M[8] * z + M[12]) / q * 1000, b = (M[1] * x + M[9] * z + M[13]) / q * o.alt; return q < .3 ? 0 : b < linhaY(o, aperta(a, 0, 1000)) ? -1 : a > 0 && a < 1000 && b < o.alt ? 1 : 0; };
      for (var r = Math.floor(u0 / LARG); r * LARG < u1; r++) {
        var des = (r * .37) - Math.floor(r * .37);
        for (var s = Math.floor(w0 / COMP) - 1; s * COMP < w1; s++) {
          var uc = (r + .5) * LARG, wc = (s + .5 + des) * COMP, ha = false;
          for (var p = 0; p < 21 && !ha; p++) { var du = (p % 3 - 1) * .48 * LARG, dw = (Math.floor(p / 3) - 3) / 6.1 * COMP; ha = dentro((uc + du) * ce + (wc + dw) * se, -(uc + du) * se + (wc + dw) * ce); }
          if (ha) {
            var X = uc * ce + wc * se, Z = -uc * se + wc * ce, sim = 0, tot = 0;
            for (p = 0; p < 45; p++) { var d2 = (p % 5 - 2) * .22 * LARG, d3 = (Math.floor(p / 5) - 4) * .115 * COMP, nf = naFoto(X + d2 * ce + d3 * se, Z - d2 * se + d3 * ce); if (nf >= 0) { tot++; sim += nf; } }
            t.push([X, Z, tot ? sim / tot : 1]); alcance = Math.max(alcance, Z);
          }
        }
      }
      c.pecas = t; c.alcance = alcance; c.instancias = new Float32Array(t.length * 7);
      c.bInst = buf(c.instancias);
      var inst = [c.bInst, [[2, 3, 0], [3, 4, 3]], 7, true];
      c.tabuas = vao([[bCaixa, [[0, 3, 0], [1, 3, 3]], 6], inst]); c.sombras = vao([[bPlano, [[0, 3, 0]], 3], inst]);
      if (W) arruma(c);
    }

    function malha(c, t) { c.malhas = c.malhas || {}; return c.malhas[t] || (c.malhas[t] = malhaNome(t)); }
    /* enquadramento, nome e ordem das tábuas dependem do tamanho da tela */
    function arruma(c) {
      var o = c.o, em_pe = W / H < .8, cr = Math.abs(cos(o.torce * G)), sr = Math.abs(sen(o.torce * G)), m = 13;
      var s = Math.max((W * cr + H * sr) / (1000 - 2 * m), (W * sr + H * cr) / (o.alt - 2 * m)), hw = (W * cr + H * sr) / 2 / s, hh = (W * sr + H * cr) / 2 / s;
      var g0 = malha(c, o.nome), alt0 = Math.min(W * (o.larg || .93), H * .27 * g0.larg) / g0.larg;
      var topo = em_pe ? .47 : aperta((livre + 12 + alt0 * (o.acento || 1)) / H, o.topo, .7), cx = aperta(em_pe ? o.lado : 500, hw + m, 1000 - hw - m), cy = aperta(o.base + (.5 - topo) * H / s, hh + m, o.alt - hh - m), F = o.f * s;
      var u = (cx - 500) / o.f, v = (cy - o.alt / 2) / o.f, r = o.torce * G, a = u * cos(r) + v * sen(r), b = -u * sen(r) + v * cos(r);
      c.cam = { pos: [0, o.olho, 0], inclina: o.inclina * G, guina: 0, torce: 0, F: F, ox: W / 2 - F * a, oy: H / 2 - F * b };
      /* o nome fica de pé no piso: uma linha na tela larga, em sílabas no celular */
      var textos = em_pe ? o.silabas : [o.nome], ci = cos(o.inclina * G), si = sen(o.inclina * G);
      (c.nomes || []).forEach(function (n) { gl.deleteBuffer(n.b); gl.deleteVertexArray(n.v); });
      var yBase = projeta(c.cam, (function (p) { return [p[0], 0, p[1]]; })(noChao(o, cx, o.base)))[1];
      var pm = (function (p) { return [p[0], 0, p[1]]; })(noChao(o, cx, linhaY(o, cx) + 1)), yParede = projeta(c.cam, pm)[1];
      c.nomes = textos.map(function (t, i) {
        var g = malha(c, t), yb = em_pe ? Math.max(yParede + H * .02, H * (textos.length > 2 ? .395 : .46)) + H * .147 * i : yBase;
        var yc = (yb - c.cam.oy) / F, xr = (W * (em_pe ? .5 : o.meio || .5) - c.cam.ox) / F, z = o.olho / (yc * ci + si), alt = H * (em_pe ? .135 : .27), px = Math.min(W * (em_pe ? .89 : o.larg || .93), (em_pe ? alt : Math.min(alt, Math.max(H * .15, (yb - livre - 18) / (o.acento || 1.04)))) * g.larg), hc = px / g.larg * z / F;
        var B = buf(g.dados); return { b: B, v: vao([[B, [[0, 3, 0], [1, 3, 3], [2, 1, 6]], 7]]), n: g.dados.length / 7, letras: g.letras, larg: g.larg, x: xr * z, z: z * (ci - yc * si), hc: hc, ang: new Float32Array(48) };
      });
      var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, tr = 0; c.nomes.forEach(function (n) { x0 = Math.min(x0, n.x - n.larg * n.hc / 2 - n.hc * .5); x1 = Math.max(x1, n.x + n.larg * n.hc / 2 + n.hc * .7); z0 = Math.min(z0, n.z - n.hc * 1.7); z1 = Math.max(z1, n.z + n.hc * 1.5); n.ini = tr; tr += n.letras; });
      c.planta = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2]; c.zNome = Math.min.apply(null, c.nomes.map(function (n) { return n.z; })); c.letras = tr;
      var n0 = c.nomes[c.nomes.length >> 1]; c.ancora = [n0.x, n0.hc * .5, n0.z];
      /* objeto da frente: um plano em pé, logo antes do nome */
      if (o.frente && c.texFrente) {
        var k = o.frente, zo = Math.min(c.zNome - .12, noChao(o, (k[0] + k[2]) / 2, k[3] - 6)[1]), q = function (x, y) { var r = raio(o, x, y), t = zo / r[2]; return [r[0] * t, o.olho + r[1] * t, zo]; };
        var A = q(k[0], k[1]), B2 = q(k[2], k[1]), C = q(k[2], k[3]), E = q(k[0], k[3]);
        if (c.bFrente) gl.deleteBuffer(c.bFrente); c.bFrente = buf(new Float32Array([].concat(A, B2, C, A, C, E))); c.vFrente = vao([[c.bFrente, [[0, 3, 0]], 3]]);
      }
      /* câmera aérea */
      var d = o.de_cima, inc = 66 * G, gu = d[3] * G, dist = 9.4, larg = d[2] * (em_pe ? .74 : 1);
      c.aerea = { guina: gu, inclina: inc, torce: 0, F: W * dist / larg, ox: W / 2, oy: H / 2, pos: [d[0] - sen(gu) * cos(inc) * dist, sen(inc) * dist, d[1] - cos(gu) * cos(inc) * dist] };
      /* no serviço o piso vai para o lado e o texto ocupa o outro */
      var l2 = larg * (em_pe ? 1.25 : 1.5); c.obra = Object.assign({}, c.aerea, { F: W * dist / l2, ox: W * (em_pe ? .5 : .69), oy: H * (em_pe ? .70 : .52) });
      var I = c.instancias, max = 0, min = 1e9, ds = c.pecas.map(function (p, i) { var q = projeta(c.obra, [p[0], 0, p[1]]), e = em_pe ? -q[1] / H : -q[0] / W; min = Math.min(min, e); max = Math.max(max, e); return e; });
      /* as duas ordens: na troca de obra, do fundo para perto; no serviço, da borda livre para o lado do texto */
      c.pecas.forEach(function (p, i) {
        var r = acaso(i + 1), q = acaso(i * 1.7 + 5), z = 1 - Math.pow(aperta(p[1] / c.alcance, 0, 1), .55);
        I.set([p[0], p[1], p[2], aperta(z * 1.18 - .1 + (r - .5) * .22, 0, 1), aperta(aperta((ds[i] + 1.02) / (em_pe ? .62 : .80), 0, 1) * .9 + r * .1, 0, 1), q, acaso(i * 2.3 + 9)], i * 7);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, c.bInst); gl.bufferData(gl.ARRAY_BUFFER, I, gl.STATIC_DRAW);
    }

    /* --------------------------------------------------------- desenho */
    var NOITE = [.028, .040, .034];
    function camera(c, t, s) {                           /* t segundos desde que a obra chegou; s rolagem */
      var f = c.cam, k = Object.assign({}, f, { pos: f.pos.slice() }), pr = projeta(f, c.ancora);
      var perto = calmo ? 0 : c.ancora[2] * .055 * (1 - Math.exp(-t / 7));
      k.pos[0] += mx * .13; k.pos[1] += my * .05; k.pos[2] += perto;
      var q = projeta(k, c.ancora); k.ox += pr[0] - q[0]; k.oy += (pr[1] - q[1]);
      if (s.sobe <= 0) return k;
      var e = suave(s.sobe), b = c.aerea, z = suave(s.lado), d = {};
      ['guina', 'inclina', 'ox', 'oy'].forEach(function (n) { d[n] = mix(mix(k[n], b[n], n === 'guina' ? suave(trecho(s.sobe, .12, 1)) : e), c.obra[n], n === 'ox' || n === 'oy' ? z : 0); });
      d.torce = 0; d.F = Math.exp(mix(mix(Math.log(k.F), Math.log(b.F), e), Math.log(c.obra.F), z));
      d.pos = k.pos.map(function (v, i) { return mix(v, b.pos[i], i === 1 ? Math.pow(e, .82) : e); });
      d.guina += s.gira * G; return d;
    }
    /* s: { sobe, lado, postas, ordem, parede, letras(i,n) -> [ângulo, altura, espessura], frente:[dy, alfa], voo, nome } */
    function preparaNome(c, s) {
      var vis = 0;
      c.nomes.forEach(function (n) {
        for (var i = 0; i < n.letras; i++) { var q = s.letra(n.ini + i, c.letras); n.ang[i * 4] = q[0]; n.ang[i * 4 + 1] = q[1] * n.hc; n.ang[i * 4 + 2] = q[2]; n.ang[i * 4 + 3] = 0; vis = Math.max(vis, 1 - q[0] / (Math.PI / 2), q[1] > 0 ? 1 : 0); }
      });
      return vis;
    }
    function letras(c, modo, m) {
      var u = usa('letra'), o = c.o; gl.uniform1i(u.uModo, modo); if (m) gl.uniformMatrix4fv(u.uVP, false, m); gl.uniform4fv(u.uPlanta, c.planta); gl.uniform1f(u.uGrossa, FRENTE); gl.uniform1f(u.uLuz, 1); gl.uniform3f(u.uPe, o.pe[0] / 255, o.pe[1] / 255, o.pe[2] / 255);
      c.nomes.forEach(function (n) { gl.uniform4fv(u.uL, n.ang); gl.uniform4f(u.uPal, n.x, n.z, n.hc, 0); gl.bindVertexArray(n.v); gl.drawArrays(gl.TRIANGLES, 0, n.n); });
    }
    function obra(c, s, cam, m) {
      var o = c.o, u, se = sen(o.eixo * G), ce = cos(o.eixo * G);
      if (s.parede > 0) {
        u = usa('parede'); gl.uniformMatrix4fv(u.uVP, false, m); gl.uniformMatrix4fv(u.uFoto, false, c.foto); liga(u.uTex, 0, c.tex); gl.uniform4f(u.uSobe, s.parede, s.luzParede, 0, 0); gl.uniform3fv(u.uNoite, NOITE);
        gl.bindVertexArray(c.parede.v); gl.drawArrays(gl.TRIANGLES, 0, c.parede.n);
      }
      u = usa('tabua'); gl.uniformMatrix4fv(u.uVP, false, m); gl.uniformMatrix4fv(u.uFoto, false, c.foto); liga(u.uTex, 0, c.tex); liga(u.uMasc, 1, c.masc); liga(u.uReflexo, 2, reflexo.t); liga(u.uSombra, 3, sombra.t);
      gl.uniform2f(u.uTela, tela.width, tela.height); gl.uniform3fv(u.uOlho, cam.pos); gl.uniform4f(u.uNome, 0, 0, c.zNome, s.nome); gl.uniform4fv(u.uPlanta, c.planta); gl.uniform1f(u.uBrilho, o.brilho); gl.uniform1f(u.uLuz, 1); gl.uniform1f(u.uEsp, ESP);
      if (s.postas >= 1 && s.sobe <= .02) {
        gl.uniform4f(u.uEixo, 0, 1, 120, 120); gl.uniform4f(u.uPostas, 1, 1, 0, 0); gl.uniform3f(u.uVento, 0, 0, 0); gl.bindVertexArray(vInteiro); gl.vertexAttrib3f(2, 0, 0, 1); gl.vertexAttrib4f(3, 0, 0, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else {
        gl.uniform4f(u.uEixo, se, ce, LARG, COMP); gl.uniform4f(u.uPostas, s.postas, s.folga, s.voo, s.ordem); gl.uniform3fv(u.uVento, s.vento); gl.uniform1f(u.uBeira, s.beira); gl.bindVertexArray(c.tabuas); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, c.pecas.length);
      }
      if (s.nome > 0) letras(c, 0, m);
      if (c.vFrente && s.frente[1] > 0) {
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
        u = usa('frente'); gl.uniformMatrix4fv(u.uVP, false, m); gl.uniformMatrix4fv(u.uFoto, false, c.foto); liga(u.uTex, 0, c.texFrente); var k = o.frente; gl.uniform4f(u.uCorte, k[0] / 1000, k[1] / o.alt, k[2] / 1000, k[3] / o.alt); gl.uniform4f(u.uMove, 0, s.frente[0], 0, s.frente[1]);
        gl.bindVertexArray(c.vFrente); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disable(gl.BLEND); gl.depthMask(true);
      }
    }
    function sombras(c, s, m) {
      if (s.postas <= 0 || s.postas >= 1 && s.beira >= 1) return;
      var o = c.o, u = usa('sombra'); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.uniformMatrix4fv(u.uVP, false, m); gl.uniform4f(u.uEixo, sen(o.eixo * G), cos(o.eixo * G), LARG, COMP); gl.uniform4f(u.uPostas, s.postas, s.folga, s.voo, s.ordem); gl.uniform1f(u.uBeira, s.beira);
      gl.bindVertexArray(c.sombras); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, c.pecas.length); gl.disable(gl.BLEND); gl.depthMask(true);
    }
    function contrapiso(c, s, cam, m) {
      var o = c.o, u = usa('cimento'), se = sen(o.eixo * G), ce = cos(o.eixo * G), d = o.de_cima; gl.uniformMatrix4fv(u.uVP, false, m); liga(u.uCim, 0, cimento.t); gl.uniform4f(u.uEixo, se, ce, LARG, COMP);
      gl.uniform4f(u.uObra, s.nivel, s.giz, s.laser, s.gizCor); gl.uniform4f(u.uCentro, d[0], d[1], ESP, 90); gl.uniform4f(u.uAlvo, d[0] * ce - d[1] * se, d[0] * se + d[1] * ce, 9.5, s.sobe > 0 ? mix(15, 9.5, s.sobe) : 15); gl.uniform3fv(u.uOlho, cam.pos); gl.uniform3fv(u.uNoite, NOITE);
      gl.bindVertexArray(vPlano); gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    /* ----------------------------------------------- o que acontece quando */
    var RETO = Math.PI / 2;
    function volta(t) { var s = 1.5; t -= 1; return t * t * ((s + 1) * t + s) + 1; }          /* passa do ponto e volta */
    function quedas(t) { return t * t; }
    function parada() { return { sobe: 0, lado: 0, gira: 0, postas: 1, beira: 1, folga: .4, voo: 5.2, ordem: 0, vento: [0, 0, -1.6], parede: 1, luzParede: 1, nome: 1, nivel: 1, giz: 0, laser: 0, gizCor: 1, frente: [0, 1], letra: function () { return [0, 0, 1]; } }; }
    function saindo(t) {
      var s = parada(); s.letra = function (i, n) { return [RETO * quedas(trecho(t, .02 + i / n * .16, .20 + i / n * .16)), 0, 1]; }; s.nome = 1 - trecho(t, .3, .40);
      var f = trecho(t, 0, .2); s.frente = [f * f * 6, 1 - trecho(t, .12, .22)]; return s;
    }
    function chegando(t) {
      var s = parada(); s.postas = trecho(t, .10, .74); s.parede = trecho(t, .26, .82); s.nome = trecho(t, .56, .72);
      s.letra = function (i, n) { return [RETO * (1 - volta(trecho(t, .58 + i / n * .2, .80 + i / n * .2))), 0, 1]; };
      var f = 1 - volta(trecho(t, .60, .84)); s.frente = [f * 4.5, trecho(t, .60, .64)]; return s;
    }
    /* a rolagem, em alturas de tela: sobe, solta o piso, mostra o contrapiso e monta tudo de novo */
    var R = { sobe: [.06, 1.16], cai: [.05, .52], lado: [1.24, 1.86], solta: [1.30, 2.06], bruto: 1.95, etapa: [2.28, 2.95, 3.62, 4.24], monta: [3.66, 4.5], desce: [4.71, 5.71], ergue: [5.36, 5.88], fim: 6.06 };
    function pelaRolagem(r) {
      var s = parada(); if (r <= .05) return s;
      var ida = trecho(r, R.sobe[0], R.sobe[1]), voltaC = trecho(r, R.desce[0], R.desce[1]);
      s.sobe = ida * (1 - voltaC); s.lado = trecho(r, R.lado[0], R.lado[1]) * (1 - trecho(r, R.desce[0], R.desce[0] + .7)); s.ordem = 1; s.voo = W / H < .8 ? 5.4 : 10.5; s.folga = .34; s.vento = [0, 0, 0];
      s.postas = r < 3 ? 1 - trecho(r, R.solta[0], R.solta[1]) : trecho(r, R.monta[0], R.monta[1]) * .70 + trecho(r, R.desce[0] - .05, R.desce[0] + .42) * .30;
      s.beira = r < 3 ? 1 - trecho(r, .42, 1.02) : trecho(r, R.desce[0] + .3, R.desce[1] - .12);
      s.gira = -5 * suave(trecho(r, R.lado[0], R.monta[1])) * (1 - voltaC);
      var pw = Math.min(1, trecho(r, .34, .62)), pv = trecho(r, R.desce[0] + .18, R.desce[0] + .62); s.luzParede = r < 3 ? 1 - pw : pv; s.parede = r < 3 ? (pw < 1 ? 1 : 0) : pv;
      s.nivel = r < R.etapa[1] ? 0 : trecho(r, R.etapa[1] + .04, R.etapa[2] - .06); s.giz = trecho(r, R.etapa[0] + .12, R.etapa[1] - .06); s.laser = trecho(r, R.etapa[0] - .08, R.etapa[0] + .10) * (1 - trecho(r, R.etapa[1] + .02, R.etapa[1] + .2));
      s.frente = r < 3 ? [0, 1 - trecho(r, .12, .30)] : [0, trecho(r, R.ergue[0] + .1, R.ergue[1])];
      s.nome = r < 3 ? 1 - trecho(r, .55, .74) : trecho(r, R.ergue[0] - .06, R.ergue[0] + .08);
      s.letra = function (i, n) {
        var a = r < 3 ? quedas(trecho(r, R.cai[0] + i / n * .22, R.cai[0] + .24 + i / n * .22)) : 1 - volta(trecho(r, R.ergue[0] + i / n * .22, R.ergue[0] + .30 + i / n * .22));
        return [RETO * a, 0, 1];
      };
      return s;
    }

    function pinta(agora) {
      var a = null, b = null, sa, sb, ca, cb, ma, mb, t = 0, foco, sf, vis;
      if (fixo) agora = fixo.agora || 0;
      if (vindo) {
        t = fixo ? fixo.t : trecho(agora, vindo.ini, vindo.ini + vindo.dura);
        a = vindo.de >= 0 ? cenas[vindo.de] : null; b = cenas[vindo.para]; sb = chegando(t); if (a) sa = saindo(t);
      } else if (atual >= 0) { a = cenas[atual]; sa = pelaRolagem(rola); }
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      if (a) { ca = camera(a, vindo ? vindo.idade + (agora - vindo.ini) / 1000 : (agora - chegou) / 1000, sa); ma = vista(ca, W, H); }
      if (b) { cb = camera(b, 0, sb); mb = vista(cb, W, H); }
      /* sombra e reflexo do nome que estiver de pé */
      if (b && t > .5) { foco = b; sf = sb; } else if (a) { foco = a; sf = sa; }
      if (b) preparaNome(b, sb); if (a) preparaNome(a, sa);
      if (foco && sf.nome > 0 && sf.sobe < .6) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, sombra.f); gl.viewport(0, 0, sombra.w, sombra.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); letras(foco, 2, null); gl.enable(gl.DEPTH_TEST);
        gl.bindTexture(gl.TEXTURE_2D, sombra.t); gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindFramebuffer(gl.FRAMEBUFFER, reflexo.f); gl.viewport(0, 0, reflexo.w, reflexo.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); letras(foco, 1, foco === b ? mb : ma);
        gl.bindTexture(gl.TEXTURE_2D, reflexo.t); gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, tela.width, tela.height); gl.clearColor(NOITE[0], NOITE[1], NOITE[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (a) {
        if (foco !== a) sa.nome = 0;
        if (sa.postas < 1 || sa.sobe > .02) { contrapiso(a, sa, ca, ma); sombras(a, sa, ma); }
        obra(a, sa, ca, ma);
      } else if (b) contrapiso(b, Object.assign({}, sb, { nivel: 1 }), cb, mb);
      if (b) { if (foco !== b) sb.nome = 0; sombras(b, sb, mb); gl.clear(gl.DEPTH_BUFFER_BIT); obra(b, sb, cb, mb); }
    }

    /* ------------------------------------------------------------- relógio */
    var medidas = [], ultimo = 0;
    function quadro(agora) {
      pedido = 0; if (!vivo || !W) return;
      var dt = Math.min(60, agora - antes || 16); antes = agora;
      var f = 1 - Math.exp(-dt / 190); mx += (alvoX - mx) * f; my += (alvoY - my) * f;
      if (vindo && agora >= vindo.ini + vindo.dura) {
        atual = vindo.para; chegou = agora; vindo = null; if (op.aoChegar) op.aoChegar(atual);
        if (fila >= 0 && fila !== atual) { var p = fila; fila = -1; comeca(p, agora); } else fila = -1;
      }
      pinta(agora);
      afina(agora);
      if (mexendo(agora)) agenda();
    }
    function mexendo(agora) { return visivel && !document.hidden && !fixo && (vindo || Math.abs(alvoX - mx) + Math.abs(alvoY - my) > .002 || (!calmo && atual >= 0 && rola < .7 && agora - chegou < 32000)); }
    function agenda() { if (!pedido && vivo) pedido = requestAnimationFrame(quadro); }
    /* se a placa não acompanha, baixa a resolução antes de perder a fluidez */
    function afina(agora) {
      var d = agora - ultimo; ultimo = agora; if (d > 200 || d < 2) return; medidas.push(d); if (medidas.length < 45) return;
      medidas.sort(function (a, b) { return a - b; }); var m = medidas[22]; medidas = [];
      if (m > 25 && nitidez > .5) { nitidez *= .8; dimensiona(); }
    }
    function dimensiona() {
      D = Math.min(window.devicePixelRatio || 1, W < 760 ? 2 : 1.6) * nitidez; var teto = Math.sqrt(3.4e6 / (W * H)); D = Math.min(D, teto);
      tela.width = Math.round(W * D); tela.height = Math.round(H * D);
      if (reflexo) { gl.deleteTexture(reflexo.t); gl.deleteRenderbuffer(reflexo.f.r); gl.deleteFramebuffer(reflexo.f); }
      reflexo = alvo(Math.max(2, tela.width >> 1), Math.max(2, tela.height >> 1), true);
    }
    function comeca(i, agora) {
      if (!cenas[i].tex || !W) { fila = i; return; }
      vindo = { de: atual, para: i, ini: agora, dura: atual < 0 ? 2900 : 2300, idade: atual < 0 ? 0 : (agora - chegou) / 1000 };
      if (op.aoTrocar) op.aoTrocar(i, atual); agenda();
    }

    /* -------------------------------------------------------------- fotos */
    /* a foto vira ImageBitmap a partir dos bytes: assim o navegador decodifica fora da linha principal */
    function bytes(nome) {
      var url = (op.pasta || 'img/cenas/') + nome;
      if (location.protocol !== 'file:') {
        var busca = function () { return fetch(url + '.webp').then(function (r) { if (!r.ok) throw new Error('foto ' + nome); return r.blob(); }); };
        return busca().catch(function () { return new Promise(function (ok) { setTimeout(ok, 700); }).then(busca); });
      }
      /* aberto do computador, o navegador não deixa usar o arquivo como textura: a mesma foto vem dentro de um script */
      return new Promise(function (ok, erro) {
        var s = document.createElement('script'); s.src = url + '.js'; s.onerror = function () { erro(new Error('foto ' + nome)); };
        s.onload = function () {
          var d = window.CENAS_IMG[nome], b = atob(d.slice(d.indexOf(',') + 1)), u = new Uint8Array(b.length); window.CENAS_IMG[nome] = null;
          for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
          ok(new Blob([u], { type: 'image/webp' }));
        };
        document.head.append(s);
      });
    }
    function imagem(nome) {
      return bytes(nome).then(function (blob) {
        var comum = function () { return new Promise(function (ok, erro) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = erro; im.src = URL.createObjectURL(blob); }); };
        return window.createImageBitmap ? createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(comum) : comum();
      });
    }
    function carrega(i) {
      var c = cenas[i]; if (c.vem) return c.vem;
      return (c.vem = Promise.all([imagem(c.o.id), c.o.frente ? imagem(c.o.id + '-frente') : null, pronto]).then(function (r) { if (!vivo) return; monta(c, r[0], r[1]); r.forEach(function (b) { if (b && b.close) b.close(); }); if (fila === i && !vindo) { fila = -1; comeca(i, performance.now()); } }));
    }

    tela.addEventListener('webglcontextlost', function (e) { e.preventDefault(); vivo = false; if (op.aoFalhar) op.aoFalhar(); });

    this.obras = OBRAS; this.rolagem = R;
    this.carrega = carrega;
    /* ate: onde termina o texto do topo, em pixels */
    this.mede = function (w, h, ate) { ate = ate || 0; if (w === W && h === H && ate === livre) return; W = w; H = h; livre = ate; dimensiona(); cenas.forEach(function (c) { if (c.tex) arruma(c); }); if (fila >= 0 && !vindo && cenas[fila].tex) { var i = fila; fila = -1; comeca(i, performance.now()); } pinta(performance.now()); agenda(); };
    this.vai = function (i) {
      if (vindo) { if (vindo.para === i) return; fila = i; var n = performance.now(), t = trecho(n, vindo.ini, vindo.ini + vindo.dura); vindo.dura *= .5; vindo.ini = n - t * vindo.dura; return; }
      if (i === atual) return; comeca(i, performance.now());
    };
    this.salta = function (i) { var c = cenas[i]; if (!c.tex) { return carrega(i).then(this.salta.bind(this, i)); } vindo = null; fila = -1; atual = i; chegou = performance.now(); if (op.aoTrocar) op.aoTrocar(i, -1); agenda(); };
    this.role = function (r) { r = aperta(r, 0, R.fim); if (r === rola) return; rola = r; if (vindo && r > .05) { var n = performance.now(); vindo.ini = Math.min(vindo.ini, n - vindo.dura * .999); } agenda(); };
    this.aponta = function (x, y) { alvoX = x; alvoY = y; agenda(); };
    this.visivel = function (v) { visivel = v; if (v) { antes = ultimo = 0; agenda(); } };
    this.estado = function () { return { atual: atual, indo: vindo ? vindo.para : -1, rola: rola, d: D, nitidez: nitidez, tabuas: cenas.map(function (c) { return c.pecas ? c.pecas.length : 0; }) }; };
    /* para conferir um instante exato: { de, para, t } ou { cena, rola, idade } */
    this.congela = function (q) {
      if (!q) { fixo = null; vindo = null; agenda(); return; }
      fixo = { t: q.t || 0, agora: 1e6 }; if (q.para !== undefined) { vindo = { de: q.de === undefined ? -1 : q.de, para: q.para, ini: 1e6, dura: 1, idade: q.idade || 6 }; } else { vindo = null; atual = q.cena || 0; chegou = 1e6 - (q.idade || 0) * 1000; rola = q.rola || 0; }
      pinta(1e6); var e = gl.getError(); return e ? 'gl ' + e : 'ok';
    };
  }
  Palco.OBRAS = OBRAS;
  window.Palco = Palco;
})();
