import * as THREE from 'three';
export function noiseTex(rep=1,lo=0,hi=255){const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),d=g.createImageData(n,n);
const r=(x,y,p)=>{const s=Math.sin((x%p)*127.1+(y%p)*311.7+p)*43758.5;return s-Math.floor(s)};
for(let y=0;y<n;y++)for(let x=0;x<n;x++){let v=0,a=.5;for(let p=8;p<=64;p*=2){const u=x*p/n,w=y*p/n,i=u|0,j=w|0,f=u-i,h=w-j,l=(a,b,t)=>a+(b-a)*t*t*(3-2*t);v+=a*l(l(r(i,j,p),r(i+1,j,p),f),l(r(i,j+1,p),r(i+1,j+1,p),f),h);a/=2}
const k=lo+(hi-lo)*v,o=(y*n+x)*4;d.data[o]=d.data[o+1]=d.data[o+2]=k;d.data[o+3]=255}
g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);return t}
export function createGraphics(canvas){const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.shadowMap.enabled=true;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(55,1,1,6000),pm=new THREE.PMREMGenerator(renderer);
const hemi=new THREE.HemisphereLight(0xffc08a,0x1a0c10,1.2),sun=new THREE.DirectionalLight(0xffb366,2.6);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,far:300});sun.shadow.mapSize.set(2048,2048);scene.add(hemi,sun,sun.target);
function setLoka(glow){const s=new THREE.Scene();s.add(new THREE.Mesh(new THREE.SphereGeometry(50,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{g:{value:new THREE.Color(glow)}},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 g;varying vec3 p;void main(){float h=abs(normalize(p).y);gl_FragColor=vec4(mix(g*1.5,vec3(.012,.008,.025),smoothstep(0.,.5,h)),1.);}'})));
scene.environment=pm.fromScene(s).texture;const f=new THREE.Color(glow).multiplyScalar(.12);scene.background=f;scene.fog=new THREE.FogExp2(f,.0022)}
const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()};addEventListener('resize',resize);resize();
return{renderer,scene,camera,sun,setLoka}}
let ao;export function aoPlane(w,d){if(!ao){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'rgba(0,0,0,.7)');r.addColorStop(1,'transparent');g.fillStyle=r;g.fillRect(0,0,64,64);ao=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false})}
const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),ao);m.rotation.x=-Math.PI/2;m.position.y=.15;return m}
