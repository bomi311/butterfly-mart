import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";
import {Camera} from "../js/camera.js";
import {TURN_RATE,turnRate,TURN_SPEEDS,AUTO_TURN_RATE,WALK_FACTORS,DEFAULT_WALK_FACTOR} from "../js/movement.js";
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const near=(a,b,e=1e-6)=>Math.abs(delta(a,b))<e;
const start=(prefs={})=>{const g=new Game({...defaults(),...prefs});g.switchStage(2);g.start();g.player.x=0;g.player.z=4.95;g.cameraAngle=0;return g;};
const tick=(g,keys,n=1,dt=1/60)=>{for(let i=0;i<n;i++)g.tick(dt,new Set(keys));};
const settle=(c,g)=>{for(let i=0;i<180;i++)c.update(g,16/9,.033);};
assert.equal(TURN_RATE,120*Math.PI/180);
// Every interval must be identical from the start, including past the old ramp.
for(const hz of [30,60,120]){
 for(const keys of [["arrowup"],["arrowdown"],["arrowup","shift"],["arrowdown","shift"]]){
  const g=start();g.player.bounds={minX:-100,maxX:100,minZ:-100,maxZ:100};
  const speed=keys.includes("shift")?6.2*1.48:5.58;
  const sign=keys[0]==="arrowup"?-1:1;
  for(let i=0;i<hz;i++){
   const z=g.player.z;
   g.movement.step(g.player,new Set(keys),1/hz,[],g.turnRate);
   assert(Math.abs((g.player.z-z)-sign*speed/hz)<1e-8,"constant walk and sprint on every frame");
  }
 }
}
for(const hz of [30,60,120])for(const key of ["arrowup","arrowdown"]){
 const g=start(),z=g.player.z,heading=g.player.face;
 tick(g,[key],hz/10,1/hz);
 assert(Math.abs(Math.abs(g.player.z-z)-0.558)<1e-8,"short up/down tap must move only 0.558 units");
 assert(near(g.player.face,heading));const stop=g.player.z;tick(g,[],60);assert.equal(g.player.z,stop);
}

for(const view of ["close","eye","third"])for(const reduced of [false,true]){
 for(const [key,sign] of [["arrowleft",1],["arrowright",-1]]){
   const g=start({view,reduced});const c=new Camera();c.update(g,16/9);
   const p={x:g.player.x,z:g.player.z,face:g.player.face};
   // A short 100ms tap rotates just 12 degrees then stops forever.
   for(let i=0;i<6;i++){
    const old=c.angle;tick(g,[key]);c.update(g,16/9,1/60);
    assert(Math.abs(delta(c.angle,old))<=TURN_RATE/60+1e-8);
   }
   assert(near(g.player.face,p.face+sign*TURN_RATE*.1),"0.1 sec tap turns 12 degrees");
   assert.equal(g.player.x,p.x);assert.equal(g.player.z,p.z);assert.equal(g.player.walk,0);
   const afterTap=g.player.face;tick(g,[],120);assert(near(g.player.face,afterTap),"no queued rotation after release");
   // Long holds are continuous, not fixed 90-degree steps.
   tick(g,[key],87);
   assert(near(g.player.face,afterTap+sign*TURN_RATE*(87/60)));
   assert.equal(g.player.x,p.x);assert.equal(g.player.z,p.z);
   const heading=g.player.face;tick(g,[],60);assert(near(g.player.face,heading));
   settle(c,g);assert(near(c.angle,heading-Math.PI),"camera follows heading");
   if(view==="eye"){assert.equal(c.eye[0],g.player.x);assert.equal(c.eye[2],g.player.z);}
   else assert((c.eye[0]-g.player.x)*Math.sin(heading)+(c.eye[2]-g.player.z)*Math.cos(heading)<0);
 }
 const g=start({view,reduced});const c=new Camera();c.update(g,16/9);
 const p={x:g.player.x,z:g.player.z,face:g.player.face};tick(g,["arrowup"],8);
 assert(g.player.z<p.z);assert(Math.abs(g.player.x-p.x)<1e-8);assert(near(g.player.face,p.face));
 const z=g.player.z;tick(g,["arrowdown"],8);assert(g.player.z>z);assert(near(g.player.face,p.face),"backpedal never turns the body");
 c.update(g,16/9,.15);assert(near(c.angle,0),"backpedal does not turn the camera");
 tick(g,["arrowup","arrowright"],10);
 assert(near(g.player.face,p.face-TURN_RATE*(1/6)));assert(g.player.x>p.x&&g.player.z<p.z);
 const old={x:g.player.x,z:g.player.z,face:g.player.face};
 tick(g,["arrowup","arrowdown","arrowleft","arrowright","w","s","a","d"],20);assert.equal(g.player.x,old.x);assert.equal(g.player.z,old.z);assert(near(g.player.face,old.face));
}
// Exact same elapsed time produces the same yaw at various frame rates/settings.
for(const speed of TURN_SPEEDS)for(const hz of [30,60,120]){
 const g=start({turnSpeed:speed}),rate=turnRate(speed),c=new Camera();c.update(g,16/9);
 for(let i=0;i<hz;i++){
  const old=c.angle,prev=g.player.face;tick(g,["arrowright"],1,1/hz);c.update(g,16/9,1/hz);
  assert(near(delta(prev,g.player.face),rate/hz),"no startup ramp or delayed acceleration");
  assert(near(c.angle,g.player.face-Math.PI),"keyboard camera has no lag");
  assert(Math.abs(delta(c.angle,old))<=rate/hz+1e-8);
 }
 assert(near(g.player.face,Math.PI-rate));
 assert(near(c.angle,-rate));
}
for(const speed of TURN_SPEEDS)assert.equal(decode(JSON.stringify({...defaults(),turnSpeed:speed})).turnSpeed,speed);
for(const speed of [undefined,"120",999,null])assert.equal(decode(JSON.stringify({...defaults(),turnSpeed:speed})).turnSpeed,120);
assert.equal(decode('{"version":1,"turnSpeed":90}').turnSpeed,120);
for(const [oldSpeed,newSpeed] of [[36,60],[54,90],[72,120]])assert.equal(decode(JSON.stringify({...defaults(),turnSpeed:oldSpeed})).turnSpeed,newSpeed);
// Manual rotate helper and internal scripted path camera remain functional.
const g=start();const c=new Camera();c.update(g,16/9);g.rotate(-Math.PI/2);tick(g,[],10);assert(!near(g.player.face,Math.PI/2));
tick(g,[],60);assert(near(g.player.face,Math.PI/2));settle(c,g);assert(near(c.angle,-Math.PI/2));
for(const reduced of [false,true]){
 const path=start({reduced}),cam=new Camera();cam.update(path,16/9);path.moveTo(2,4.95);
 for(let i=0;i<4;i++)tick(path,[]);
 const before=cam.angle;cam.update(path,16/9,.033);assert(Math.abs(delta(cam.angle,before))<=AUTO_TURN_RATE*.033+1e-9);
 settle(cam,path);assert(near(cam.angle,path.player.face-Math.PI));
}
console.log("PASS 12-degree short taps, continuous turn, release stop, separate movement and arrow yaw, combined steering, frame rates, both views/settings, saved sensitivity and internal path camera");

for(const view of ["close","eye","third"]){
 const g=start({view}),cam=new Camera();cam.update(g,16/9);
 for(let i=0;i<400;i++){
  g.tick(1/120,new Set(["arrowright"]));
  if(i%8===7){cam.update(g,16/9,.014);assert(near(cam.angle,g.cameraAngle),"camera exactly follows manual yaw even when render dt differs");}
 }
 g.tick(1/60,new Set());cam.update(g,16/9,.014);
 const eye=cam.eye.slice(),yaw=cam.angle;
 for(let i=0;i<60;i++){g.tick(1/60,new Set());cam.update(g,16/9,.014);}
 assert.deepEqual(cam.eye,eye);assert.equal(cam.angle,yaw);
 g.look(-.2,.1);cam.update(g,16/9,.014);assert(near(cam.angle,g.cameraAngle));
}
for(const hz of [30,60,120]){
 const g=start(),p=g.player;
 p.x=0;p.z=0;p.bounds={minX:-100,maxX:100,minZ:-100,maxZ:100};
 for(let i=0;i<hz;i++)g.movement.step(p,new Set(["arrowup","arrowright"]),1/hz,[],g.turnRate);
 const r=5.58/g.turnRate;
 assert(Math.abs(p.x-r*(1-Math.cos(g.turnRate)))<1e-6);
 assert(Math.abs(p.z+r*Math.sin(g.turnRate))<1e-6);
 assert(near(p.face,Math.PI-g.turnRate));
}
const eye=start({view:"eye"});const startPitch=eye.cameraPitch;tick(eye,["pageup"],15);
assert(eye.cameraPitch>startPitch);assert.equal(eye.player.x,0);assert.equal(eye.player.z,4.95);
assert.equal(decode(JSON.stringify({...defaults(),view:"eye"})).view,"eye");
console.log("PASS rigid camera pose, no release drift, instant pointer look, precise circular motion, eye-level camera and keyboard pitch");

// Adjustable walking speed persists and never changes sprint or yaw.
for(const factor of WALK_FACTORS){
 const g=start({walkFactor:factor});
 for(const key of ["arrowup","arrowdown"]){
  g.player.x=0;g.player.z=4.0;const z=g.player.z;
  tick(g,[key],6);assert(Math.abs(Math.abs(g.player.z-z)-.1*6.2*factor)<1e-8);
 }
 assert.equal(decode(JSON.stringify({...defaults(),walkFactor:factor})).walkFactor,factor);
 assert.equal(g.turnRate,TURN_RATE);
}
for(const value of [undefined,null,-1,99,".9"])assert.equal(decode(JSON.stringify({...defaults(),walkFactor:value})).walkFactor,DEFAULT_WALK_FACTOR);
console.log("PASS four walking speed choices, persistence, invalid setting recovery, unchanged yaw");

for(const hz of [30,60,120])for(const view of ["close","eye","third"]){
 const g=start({view});g.player.x=0;g.player.z=4.95;g.cameraAngle=0;
 const p={x:g.player.x,z:g.player.z,face:g.player.face},camera=new Camera();
 tick(g,["d"],hz/10,1/hz);assert(Math.abs(g.player.x-p.x-.558)<1e-8);
 assert(Math.abs(g.player.z-p.z)<1e-8);assert(near(g.player.face,p.face));
 tick(g,["a"],hz/10,1/hz);assert(Math.abs(g.player.x-p.x)<1e-8);
 tick(g,["w","d"],hz/10,1/hz);
 assert(Math.abs(Math.hypot(g.player.x-p.x,g.player.z-p.z)-.558)<1e-8,"diagonal normalized");
 assert(near(g.player.face,p.face));camera.update(g,16/9);
 assert(near(camera.angle,0),"strafe does not rotate camera");
 const pitch=g.cameraPitch,z=g.player.z;
 tick(g,["s"],hz/10,1/hz);assert(Math.abs(g.player.z-z-.558)<1e-8);assert.equal(g.cameraPitch,pitch);
 tick(g,["w"],hz/10,1/hz);assert(Math.abs(g.player.z-z)<1e-8);assert.equal(g.cameraPitch,pitch);
 const pos=[g.player.x,g.player.z];
 tick(g,["pageup"],hz/10,1/hz);assert(g.cameraPitch>pitch);assert.deepEqual([g.player.x,g.player.z],pos);
 tick(g,["pagedown"],hz/10,1/hz);assert(Math.abs(g.cameraPitch-pitch)<1e-8);assert.deepEqual([g.player.x,g.player.z],pos);
}
for(const key of ["w","s"]){
 const g=start(),alt=start();
 const arrow=key==="w"?"arrowup":"arrowdown";
 tick(g,[key,arrow],6);tick(alt,[arrow],6);
 assert.equal(g.player.x,alt.player.x);assert.equal(g.player.z,alt.player.z);
 assert(near(g.player.face,alt.player.face),"duplicate forward alias never doubles speed");
}
console.log("PASS independent left/right strafe, normalized diagonals, PageUp/Down pitch, camera heading and all frame rates");
