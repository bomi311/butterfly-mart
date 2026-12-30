import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults} from "../js/storage.js";
import {Camera} from "../js/camera.js";
import {TURN_RATE} from "../js/movement.js";
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const near=(a,b)=>Math.abs(delta(a,b))<1e-6;
assert(TURN_RATE<=2.4,"rotation must be much slower than v8.3");
const start=()=>{const g=new Game(defaults());g.switchStage(2);g.start();g.player.x=0;g.player.z=4.95;g.cameraAngle=0;return g;};
const tick=(g,keys,n=1,dt=1/60)=>{for(let i=0;i<n;i++)g.tick(dt,new Set(keys));};
const settle=(c,g)=>{for(let i=0;i<170;i++)c.update(g,16/9,.033);};
for(const view of ["close","third"]){
 for(const [keys,targetFace] of [[["w"],Math.PI],[["a"],-Math.PI/2],[["d"],Math.PI/2],[["s"],0],[["w","d"],3*Math.PI/4]]){
  const g=start();g.data.view=view;const c=new Camera();c.update(g,16/9,.016);
  const first={x:g.player.x,z:g.player.z,face:g.player.face};tick(g,keys);
  const turn=keys.length>1||keys[0]!=="w";
  if(turn){
   assert(!near(g.player.face,targetFace),"no instant body snap");
   assert(Math.abs(delta(g.player.face,first.face))<=TURN_RATE/60+1e-9);
   assert(Math.hypot(g.player.x-first.x,g.player.z-first.z)<1e-9,"pivot in place before walking; no sideways slip");
  }
  tick(g,keys,85);assert(near(g.player.face,targetFace),"held direction finishes turning and remains steady");
  const old={x:g.player.x,z:g.player.z};tick(g,keys,2);
  const dx=g.player.x-old.x,dz=g.player.z-old.z;
  if(Math.hypot(dx,dz)>.001)assert(dx*Math.sin(targetFace)+dz*Math.cos(targetFace)>0);
  assert(near(g.player.face,targetFace));
  settle(c,g);assert(near(c.angle,g.player.face-Math.PI),"camera follows actual heading");
  assert((c.eye[0]-g.player.x)*Math.sin(g.player.face)+(c.eye[2]-g.player.z)*Math.cos(g.player.face)<0);
 }
}
// Mouse steering eases the body and the camera; holding W never creates side movement.
const g=start();const c=new Camera();c.update(g,16/9);
tick(g,["w"]);g.rotate(-Math.PI/2);const p={x:g.player.x,z:g.player.z};tick(g,["w"],4);
assert(!near(g.player.face,Math.PI/2));assert(Math.abs(g.player.x-p.x)<1e-6&&Math.abs(g.player.z-p.z)<1e-6);
c.update(g,16/9,.016);assert(!near(c.angle,0)&&!near(c.angle,-Math.PI/2));
tick(g,["w"],44);assert(near(g.player.face,Math.PI/2));assert(g.player.x>p.x&&Math.abs(g.player.z-p.z)<1e-6);
settle(c,g);assert(near(c.angle,-Math.PI/2));
tick(g,[]);tick(g,["d"]);tick(g,[],42);assert(near(g.player.face,0),"a short tap finishes the turn in place");
g.data.reduced=true;settle(c,g);g.rotate(Math.PI/2);tick(g,[],1);c.update(g,16/9,1/60);assert(near(c.angle,g.player.face-Math.PI),"reduced motion follows gradual physical body with no extra camera lag");assert(!near(g.player.face,Math.PI/2));tick(g,[],42);assert(near(g.player.face,Math.PI/2));
const path=start();path.moveTo(2,4.95);const cam=new Camera();cam.update(path,16/9);
for(let i=0;i<4;i++)tick(path,[]);
assert(Math.abs(delta(path.player.face,Math.PI/2))<.8,"click-path body faces its movement");
const before=cam.angle;cam.update(path,16/9,.033);
assert(Math.abs(delta(cam.angle,before))<=TURN_RATE*.033+1e-9,"click camera is rate limited");
settle(cam,path);assert(near(cam.angle,path.player.face-Math.PI));
// Test every camera frame while the body turns, including reduced motion.
for(const reduced of [false,true])for(const hz of [30,60,120]){
 const g=start();g.data.reduced=reduced;const c=new Camera();c.update(g,16/9);
 for(let i=0;i<hz*2;i++){
  const before=c.angle,face=g.player.face;
  tick(g,["s"],1,1/hz);
  c.update(g,16/9,1/hz);
  assert(Math.abs(delta(c.angle,before))<=TURN_RATE/hz+1e-8,"camera speed limit");
  assert(Math.abs(delta(g.player.face,face))<=TURN_RATE/hz+1e-8,"physical turn speed limit");
 }
 assert(near(g.player.face,0));
}
console.log("PASS eased body pivot, no sideways movement, stable held and short-tap turns, mouse steering, click camera yaw limit, both views and reduced motion");
