// 지하 창고의 물, 계량실 유리창의 그림자, 커피 김.
import * as THREE from 'three';
const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;

// 평면 거울: 높이 lv 인 수평면에 비친 방을 찍도록 cam 을 놓고, 그 그림의 화면 좌표로 바꾸는 행렬 mat4 를 채운다. clip 아래는 그리지 않는다
const up = new THREE.Vector3(0, 1, 0), p_ = new THREE.Vector3(), d_ = new THREE.Vector3(), pl_ = new THREE.Plane(), q4 = new THREE.Vector4(), Q = new THREE.Vector4();
export function mirrorCam(c, lv, cam, mat4, clip = lv) {
  c.getWorldDirection(d_); p_.copy(c.position); p_.y = 2 * lv - p_.y; d_.y = -d_.y;
  cam.position.copy(p_); cam.up.set(0, 1, 0).applyQuaternion(c.quaternion).reflect(up); cam.lookAt(d_.add(p_)); cam.near = c.near; cam.far = c.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(c.projectionMatrix);
  mat4.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  pl_.setFromNormalAndCoplanarPoint(up, p_.set(0, clip, 0)).applyMatrix4(cam.matrixWorldInverse); q4.set(pl_.normal.x, pl_.normal.y, pl_.normal.z, pl_.constant); const M = cam.projectionMatrix.elements;
  Q.set((Math.sign(q4.x) + M[8]) / M[0], (Math.sign(q4.y) + M[9]) / M[5], -1, (1 + M[10]) / M[14]); q4.multiplyScalar(2 / q4.dot(Q)); M[2] = q4.x; M[6] = q4.y; M[10] = q4.z + 1; M[14] = q4.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

// 물: 거울처럼 뒤집어 찍은 방(PC)이나 미리 찍어 둔 방(휴대폰)을 물결로 흔들어 비춘다
// wtN: 이번에 더한 물빛(더 탁한 물, 수면 먼지 막)의 세기. 0이면 예전 물
export function makeWater(C, cube, mirror, wtN = { value: 1 }) {
  const rt = mirror ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }) : null, mat4 = new THREE.Matrix4(), cam = new THREE.PerspectiveCamera(), own = [];
  const u = { t: { value: 0 }, lv: { value: .1 }, live: { value: mirror ? 1 : 0 }, tR: { value: rt?.texture ?? null }, tC: { value: cube }, tm: { value: mat4 }, bMin: { value: new THREE.Vector3(...C.box[0]) }, bMax: { value: new THREE.Vector3(...C.box[1]) }, bPos: { value: C.probe }, L: { value: C.lights.slice(0, 2) }, bolt: { value: 0 }, wtN, pm: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
    vertexShader: 'varying vec3 w;varying vec4 q;uniform mat4 tm;void main(){w=(modelMatrix*vec4(position,1.)).xyz;q=tm*vec4(w,1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec3 w;varying vec4 q;uniform float t,lv,live,bolt,wtN,pm;uniform sampler2D tR;uniform samplerCube tC;uniform vec3 bMin,bMax,bPos,L[2];
${NOISE}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec2 ring(vec2 p,float i){float T=2.6+i*.37,k=floor(t/T+i*.31),a=fract(t/T+i*.31);vec2 c=vec2(h(vec2(k,i))*7.-3.5,h(vec2(i,k+3.))*4.6-2.3);vec2 d=p-c;float r=length(d),R=a*.75;return d/max(r,.001)*sin((r-R)*62.)*exp(-pow((r-R)*17.,2.))*(1.-a)*(1.-a)*.17;}
void main(){vec2 p=w.xz;float e=.02;vec2 a=p*3.1+vec2(t*.07,-t*.05),b=p*9.3+vec2(-t*.13,t*.10);
 vec2 g=vec2(n(a+vec2(e*3.,0.))-n(a),n(a+vec2(0.,e*3.))-n(a))*.30+vec2(n(b+vec2(.16,0.))-n(b),n(b+vec2(0.,.16))-n(b))*.055;{vec2 c=p*27.+vec2(t*.31,-t*.23);g+=vec2(n(c+vec2(.2,0.))-n(c),n(c+vec2(0.,.2))-n(c))*.022*smoothstep(6.,1.,distance(cameraPosition,w));}for(int i=0;i<7;i++)g+=ring(p,float(i));
 vec3 N=normalize(vec3(-g.x,1.,-g.y)),V=normalize(cameraPosition-w);float c=max(dot(N,V),.02),F=.02+.98*pow(1.-c,5.);F=clamp(F*1.25+.03,0.,1.);
 vec3 R=reflect(-V,N),r;R.y=abs(R.y);
 if(live>.5){vec2 s=q.xy/q.w+g*vec2(.55,1.1)/max(1.,q.w*.35);r=texture2D(tR,clamp(s,.002,.998)).rgb*.6+(texture2D(tR,clamp(s+vec2(0.,.006),.002,.998)).rgb+texture2D(tR,clamp(s-vec2(0.,.006),.002,.998)).rgb)*.2;}
 else{vec3 iv=1./(R+vec3(1e-5)),m=max((bMax-w)*iv,(bMin-w)*iv);r=textureCube(tC,w+R*min(m.x,min(m.y,m.z))-bPos).rgb;}
 r=min(r,vec3(9.));vec3 l=vec3(0.);for(int i=0;i<2;i++){vec3 d=L[i]-w;l+=vec3(1.,.66,.36)/(1.+dot(d,d));}l+=bolt*vec3(.5,.6,.8)*smoothstep(3.,-3.,p.x);
 float silt=.75+.5*n(p*1.3+t*.02)*n(p*5.+3.),A=1.-exp(-lv*mix(8.,10.5,wtN)*silt/max(V.y,.25));vec3 mud=mix(vec3(.030,.027,.018),vec3(.044,.042,.025)*(.8+.4*n(p*.6+9.)),wtN)*l*silt;
 F*=mix(1.,.5+.5*smoothstep(.28,.72,n(p*.9+vec2(2.,t*.004))*.7+n(p*4.1)*.3),wtN*.7);
 vec2 q2=abs(p)-vec2(bMax.x,bMax.z);float ed=-max(q2.x,q2.y);                                    // 벽에 몰린 거품과 마대 부스러기
 float sc=n(p*7.+vec2(t*.03,0.))*.6+n(p*23.-vec2(0.,t*.02))*.4,scum=smoothstep(.12,.0,ed-.10*(n(p*3.)-.35))*smoothstep(.38,.62,sc);
 vec2 cp=p*34.+vec2(t*.05,-t*.035)+n(p*2.)*3.,ci=floor(cp),cf=fract(cp)-.5;float cr=h(ci);cf+=(vec2(h(ci+3.),h(ci+5.))-.5)*.6;float an=cr*40.;cf=mat2(cos(an),-sin(an),sin(an),cos(an))*cf;float fleck=step(.80,cr)*smoothstep(.22,.12,length(cf*vec2(1.,2.6)))*smoothstep(.50,.72,n(p*.9+4.));float top=clamp(scum*.62+fleck*.8,0.,.9);
 float vis=1.;if(pm>0.){float pd=n3(vec3(p*1.5,3.))*.65+n3(vec3(p*4.7,8.))*.35,fd=smoothstep(3.5,1.2,distance(cameraPosition,w)),pe=pd+(n3(vec3(p*24.,2.))-.5)*.05+(n3(vec3(p*85.,4.))-.5)*.022*fd,mk=smoothstep(-.006,.002,pe-.505);
  vis=mix(1.,mk*wtN,pm);A=mix(A,.16*silt,pm);F=min(1.,F+4.*mk*(1.-mk)*.3*pm);top*=1.-.6*pm;}
 vec3 col=r*F+mud*A*(1.-F);float al=F+(1.-F)*A;col=mix(col,mix(vec3(.10,.092,.070),vec3(.085,.060,.032),fleck)*l,top);al=mix(al,1.,top);
 gl_FragColor=vec4(col,al)*vis;}` });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(C.half[0] * 2, C.half[2] * 2), m); o.rotation.x = -Math.PI / 2; o.renderOrder = 1; own.push(m, o.geometry); if (rt) own.push(rt);
  return { mesh: o, own, u, size(w, h) { rt?.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); },
    // 물이 바닥 아래로 빠지면(pm=1) 바닥 웅덩이 자리(바닥 셰이더와 같은 무늬)에만 얇은 물 표면을 남겨 방이 비치게 한다
    set(v) { u.lv.value = Math.max(0, v); u.pm.value = Math.min(1, Math.max(0, (.012 - v) / .012)); o.position.y = Math.max(v, .005); o.visible = v > .001 || u.pm.value > 0; },
    // 물 아래에서 올려다본 카메라로 방을 한 번 더 그린다
    render(renderer, scene, c, on) {
      u.live.value = rt && on ? 1 : 0; if (!rt || !on || !o.visible) return; mirrorCam(c, o.position.y, cam, mat4);
      const old = renderer.getRenderTarget(), au = renderer.shadowMap.needsUpdate; o.visible = false; renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.shadowMap.needsUpdate = au; o.visible = true;
    } };
}

// 계량실 문의 골유리: 안에서 움직이는 두 사람의 그림자
// R: 중절모를 쓴 사람, G: 앉은 사람, B: 탁자와 드리퍼. 윤곽은 손으로 따고 흐림은 셰이더에서 준다
function people() {
  const c = document.createElement('canvas'), W = c.width = 512, H = c.height = 576, x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
  const path = (col, a) => { x.fillStyle = col; x.beginPath(); x.moveTo(a[0][0] * W, a[0][1] * H); for (const q of a.slice(1)) q.length === 2 ? x.lineTo(q[0] * W, q[1] * H) : x.quadraticCurveTo(q[0] * W, q[1] * H, q[2] * W, q[3] * H); x.closePath(); x.fill(); };
  path('#f00', [[.505, .275], [.52, .262, .568, .254], [.566, .205, .585, .158], [.600, .128, .636, .140], [.660, .150, .690, .132], [.735, .118, .752, .165], [.766, .205, .770, .248], [.820, .246, .846, .256], [.850, .266, .826, .272], [.790, .282, .748, .283], [.752, .330, .742, .372], [.740, .398, .752, .412], [.780, .418, .806, .440], [.872, .462, .906, .512], [.942, .590, .952, .720], [.962, .880, .962, 1.01], [.480, 1.01], [.470, .880, .486, .760], [.474, .700, .492, .640], [.498, .560, .546, .505], [.580, .476, .606, .462], [.600, .448, .606, .432], [.580, .436, .562, .424], [.552, .410, .558, .396], [.548, .390, .552, .382], [.546, .376, .550, .368], [.536, .360, .532, .350], [.546, .326, .554, .310], [.552, .294, .556, .286], [.524, .284, .505, .275]]);
  path('#f00', [[.520, .620], [.470, .640, .430, .690], [.400, .722, .372, .716], [.350, .706, .336, .716], [.350, .730, .344, .742], [.380, .756, .420, .752], [.470, .742, .530, .716]]);
  path('#0f0', [[.198, .520], [.240, .492, .286, .510], [.318, .528, .326, .560], [.334, .576, .332, .588], [.350, .606, .352, .616], [.342, .622, .338, .624], [.344, .634, .338, .640], [.340, .650, .332, .656], [.330, .676, .312, .682], [.292, .684, .280, .682], [.284, .704, .300, .716], [.350, .742, .368, .800], [.384, .880, .392, 1.01], [-.01, 1.01], [-.01, .790], [.040, .742, .110, .720], [.160, .706, .172, .680], [.160, .640, .158, .600], [.160, .548, .198, .520]]);
  x.fillStyle = '#00f'; x.fillRect(.30 * W, .905 * H, .40 * W, .2 * H); path('#00f', [[.405, .905], [.392, .880, .402, .858], [.418, .842, .416, .828], [.398, .800, .390, .782], [.480, .782], [.472, .800, .454, .828], [.452, .842, .468, .858], [.478, .880, .465, .905]]);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; return t;
}
export const shadowGlass = () => new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, off: { value: 0 }, fl: { value: 1 }, P: { value: people() } }, vertexShader: 'varying vec2 u;varying vec3 v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*p;}',
  fragmentShader: `varying vec2 u;varying vec3 v;uniform float t,off,fl;uniform sampler2D P;${NOISE}
vec3 S(vec2 p,float l,vec2 a,vec2 b){vec3 s=vec3(0.);for(int i=0;i<12;i++){float k=float(i),q=k*2.39996;vec2 o=vec2(cos(q),sin(q))*sqrt((k+.5)/12.);vec2 e=step(vec2(0.),p)*step(p,vec2(1.));s.r+=textureLod(P,clamp(p+o*.009-a,.0,1.),l).r;s.g+=textureLod(P,clamp(p+o*.017-b,.0,1.),l+.8).g;s.b+=textureLod(P,clamp(p+o*.016,.0,1.),l+.6).b;}return s/12.;}
void main(){vec2 p=u;float rw=fwidth(u.x*34.),rib=fract(u.x*34.)-.5,k=1.-smoothstep(.25,.9,rw);
 vec2 hm=vec2(n(u*vec2(38.,46.))-.5,n(u*vec2(44.,40.)+7.)-.5);vec2 r=vec2(rib*.030*k+hm.x*.016,hm.y*.014);p+=r;
 float sway=.010*sin(t*.63)+.016*smoothstep(.55,.85,sin(t*.21)),nod=.005*sin(t*.47+1.);
 vec3 s=S(p,1.2,vec2(sway,.003*sin(t*1.1)),vec2(nod,.004*sin(t*.39)));
 vec2 d=(p-vec2(.44,.30))*vec2(1.,1.1);float lamp=exp(-dot(d,d)*7.)*.85+.20+.16*exp(-length(d)*9.);
 vec3 L=mix(vec3(1.,.50,.19),vec3(1.,.68,.38),clamp(lamp,0.,1.))*lamp;L*=mix(1.,.045,s.r*.97);L*=mix(1.,.12,s.g*.94);L*=mix(1.,.10,s.b*.9);L+=vec3(.030,.017,.008);
 L*=.90+.34*rib*rib*4.*k+(hm.x+hm.y)*.22;                                                    // 골마다 맺히는 빛
 vec2 g=abs(fract(u*vec2(21.,23.5)+hm*.05)-.5),fw=fwidth(u*vec2(21.,23.5));float wire=max(smoothstep(.5-.045-fw.x,.5-.02,g.x),smoothstep(.5-.045-fw.y,.5-.02,g.y))*(1.-smoothstep(.4,1.1,max(fw.x,fw.y)));L*=1.-.50*wire;
 float e=min(min(u.x,1.-u.x),min(u.y,1.-u.y)),dirt=smoothstep(.20,.0,e+.10*(n(u*9.)-.5))*.62+smoothstep(.72,1.,u.y+.10*n(u*vec2(13.,3.)))*.35+.30*smoothstep(.55,.8,n(u*vec2(26.,2.2)+3.))*smoothstep(.1,.7,u.y);L*=1.-clamp(dirt,0.,.86);L*=.86+.26*n(u*6.);
 float gl=pow(1.-abs(normalize(v).z),3.)*.012;
 gl_FragColor=vec4(mix(L*1.25*fl+gl,vec3(.02,.015,.01),off),1.);}` });

export function makeSteam(P) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: `attribute float i;varying vec2 u;varying float s;void main(){u=uv;s=i;vec4 c=modelMatrix*vec4(position.x*0.,position.y,0.,1.);vec3 o=vec3(instanceMatrix[3]);vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));gl_Position=projectionMatrix*viewMatrix*vec4(o+r*position.x+vec3(0.,position.y,0.),1.);}`,
    fragmentShader: `varying vec2 u;varying float s;uniform float t,k;${NOISE}void main(){vec2 p=u;p.x+=(n(vec2(p.y*3.-t*.5,s*7.))-.5)*.5*p.y;float d=smoothstep(.34,.0,abs(p.x-.5)-.02)*n(vec2(p.x*5.+s*9.,p.y*4.-t*.7))*smoothstep(0.,.12,p.y)*smoothstep(1.,.35,p.y);gl_FragColor=vec4(vec3(1.,.86,.68)*d*d*k*.34,1.);}` });
  const g = new THREE.PlaneGeometry(.10, .24); g.translate(0, .12, 0); g.setAttribute('i', new THREE.InstancedBufferAttribute(new Float32Array(P.map((_, i) => i + 1)), 1)); const o = new THREE.InstancedMesh(g, m, P.length); P.forEach((p, i) => o.setMatrixAt(i, new THREE.Matrix4().setPosition(p))); o.frustumCulled = false; o.renderOrder = 4; return { mesh: o, u: m.uniforms, own: [m] };
}

// 냉각판에서 피어오르는 김과 연기: 방의 빛과 손전등 빛을 받아야 보인다
export function makeSmoke(P, w, h) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 }, amb: { value: new THREE.Color(0) }, tp: { value: new THREE.Vector3() }, td: { value: new THREE.Vector3(0, 0, -1) }, tc: { value: new THREE.Color(0) } },
    vertexShader: `attribute float i;varying vec2 u;varying float s;varying vec3 wp;uniform float t;void main(){u=uv;s=i;vec3 o=vec3(instanceMatrix[3]);vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));float gr=.55+uv.y*(1.1+.5*sin(i*5.1));wp=o+r*(position.x*gr+sin(t*.23+i*2.7)*.10*uv.y*uv.y)+vec3(0.,position.y,0.)+vec3(.05,0.,.03)*sin(t*.17+i)*uv.y;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `varying vec2 u;varying float s;varying vec3 wp;uniform float t,k;uniform vec3 amb,tp,td,tc;${NOISE}
void main(){vec2 p=u;float y=p.y;p.x+=(n(vec2(y*2.1-t*.26,s*7.))-.5)*.55*y;float a=n(vec2(p.x*2.4+s*9.,y*3.6-t*.50)),b=n(vec2(p.x*5.5-s*3.,y*8.-t*.85)+5.),body=smoothstep(.5,.05,abs(p.x-.5));
 float d=body*smoothstep(.30,.80,a*.70+b*.45+.10*body)*smoothstep(0.,.10,y)*pow(max(1.-y,0.),1.25);
 vec3 e=wp-tp;float d2=dot(e,e),c=dot(e,td)*inversesqrt(max(d2,1e-4));vec3 L=amb+tc*smoothstep(.80,.93,c)/(d2+.06);
 gl_FragColor=vec4(min(L*d*k,vec3(4.)),1.);}` });
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); g.setAttribute('i', new THREE.InstancedBufferAttribute(new Float32Array(P.map((_, i) => i + 1)), 1)); const o = new THREE.InstancedMesh(g, m, P.length); P.forEach((p, i) => o.setMatrixAt(i, new THREE.Matrix4().setPosition(p))); o.frustumCulled = false; o.renderOrder = 4; o.visible = false; return { mesh: o, u: m.uniforms, own: [m, g] };
}
