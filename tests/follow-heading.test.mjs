import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";
import {Camera} from "../js/camera.js";
import {TURN_RATE,turnRate,TURN_SPEEDS,precisionSeconds} from "../js/movement.js";
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const near=(a,b,e=1e-6)=>Math.abs(delta(a,b))<e;
const start=(prefs={})=>{const g=new Game({...defaults(),...prefs});g.switchStage(2);g.start();g.player.x=0;g.player.z=4.95;g.cameraAngle=0;return g;};
const tick=(g,keys,n=1,dt=1/60)=>{for(let i=0;i<n;i++)g.tick(dt,new Set(keys));};
const settle=(c,g)=>{for(let i=0;i<180;i++)c.update(g,16/9,.033);};
assert.equal(TURN_RATE,Math.PI/2);
assert(Math.abs(precisionSeconds(.1)-.018)<1e-9);
assert(Math.abs(precisionSeconds(1.1)-precisionSeconds(1)-.1)<1e-9,"long hold restores maximum speed");
for(const hz of [30,60,120])for(const key of ["w","s"]){
 const g=start(),z=g.player.z,heading=g.player.face;
 tick(g,[key],hz/10,1/hz);
 assert(Math.abs(Math.abs(g.player.z-z)-g.player.speed*.018)<1e-8,"short W/S tap must move only 0.112 units");
 assert(near(g.player.face,heading));const stop=g.player.z;tick(g,[],60);assert.equal(g.player.z,stop);
}

for(const view of ["close","third"])for(const reduced of [false,true]){
 for(const [key,sign] of [["a",1],["d",-1],["arrowleft",1],["arrowright",-1]]){
   const g=start({view,reduced});const c=new Camera();c.update(g,16/9);
   const p={x:g.player.x,z:g.player.z,face:g.player.face};
   // A short 100ms tap rotates just 1.62 degrees then stops forever.
   for(let i=0;i<6;i++){
    const old=c.angle;tick(g,[key]);c.update(g,16/9,1/60);
    assert(Math.abs(delta(c.angle,old))<=TURN_RATE/60+1e-8);
   }
   assert(near(g.player.face,p.face+sign*TURN_RATE*.018),"0.1 sec tap turns 1.62 degrees");
   assert.equal(g.player.x,p.x);assert.equal(g.player.z,p.z);assert.equal(g.player.walk,0);
   const afterTap=g.player.face;tick(g,[],120);assert(near(g.player.face,afterTap),"no queued rotation after release");
   // Long holds are continuous, not fixed 90-degree steps.
   tick(g,[key],87);
   assert(near(g.player.face,afterTap+sign*TURN_RATE*precisionSeconds(87/60)));
   assert.equal(g.player.x,p.x);assert.equal(g.player.z,p.z);
   const heading=g.player.face;tick(g,[],60);assert(near(g.player.face,heading));
   settle(c,g);assert(near(c.angle,heading-Math.PI),"camera follows heading");
   assert((c.eye[0]-g.player.x)*Math.sin(heading)+(c.eye[2]-g.player.z)*Math.cos(heading)<0);
 }
 const g=start({view,reduced});const c=new Camera();c.update(g,16/9);
 const p={x:g.player.x,z:g.player.z,face:g.player.face};tick(g,["w"],8);
 assert(g.player.z<p.z);assert(Math.abs(g.player.x-p.x)<1e-8);assert(near(g.player.face,p.face));
 const z=g.player.z;tick(g,["s"],8);assert(g.player.z>z);assert(near(g.player.face,p.face),"S never turns the body");
 c.update(g,16/9,.15);assert(near(c.angle,0),"backpedal does not turn the camera");
 tick(g,["arrowup","arrowright"],10);
 assert(near(g.player.face,p.face-TURN_RATE*precisionSeconds(1/6)));assert(g.player.x>p.x&&g.player.z<p.z);
 const old={x:g.player.x,z:g.player.z,face:g.player.face};
 tick(g,["w","s","a","d"],20);assert.equal(g.player.x,old.x);assert.equal(g.player.z,old.z);assert(near(g.player.face,old.face));
}
// Exact same elapsed time produces the same yaw at various frame rates/settings.
for(const speed of TURN_SPEEDS)for(const hz of [30,60,120]){
 const g=start({turnSpeed:speed}),rate=turnRate(speed),c=new Camera();c.update(g,16/9);
 for(let i=0;i<hz;i++){
  const old=c.angle;tick(g,["d"],1,1/hz);c.update(g,16/9,1/hz);
  assert(Math.abs(delta(c.angle,old))<=rate/hz+1e-8);
 }
 assert(near(g.player.face,Math.PI-rate*precisionSeconds(1)));
 assert(near(c.angle,-rate*precisionSeconds(1)));
}
for(const speed of TURN_SPEEDS)assert.equal(decode(JSON.stringify({...defaults(),turnSpeed:speed})).turnSpeed,speed);
for(const speed of [undefined,"120",999,null])assert.equal(decode(JSON.stringify({...defaults(),turnSpeed:speed})).turnSpeed,90);
// Mouse and click path look remain functional.
const g=start();const c=new Camera();c.update(g,16/9);g.rotate(-Math.PI/2);tick(g,[],10);assert(!near(g.player.face,Math.PI/2));
tick(g,[],60);assert(near(g.player.face,Math.PI/2));settle(c,g);assert(near(c.angle,-Math.PI/2));
for(const reduced of [false,true]){
 const path=start({reduced}),cam=new Camera();cam.update(path,16/9);path.moveTo(2,4.95);
 for(let i=0;i<4;i++)tick(path,[]);
 const before=cam.angle;cam.update(path,16/9,.033);assert(Math.abs(delta(cam.angle,before))<=TURN_RATE*.033+1e-9);
 settle(cam,path);assert(near(cam.angle,path.player.face-Math.PI));
}
console.log("PASS 1.62-degree short taps, continuous turn, release stop, separate W/S and A/D, combined steering, frame rates, both views/settings, saved sensitivity and click camera");
