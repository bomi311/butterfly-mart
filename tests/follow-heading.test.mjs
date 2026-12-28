import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults} from "../js/storage.js";
import {Camera} from "../js/camera.js";
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const near=(a,b)=>Math.abs(delta(a,b))<1e-6;
const start=()=>{const g=new Game(defaults());g.switchStage(2);g.start();g.player.x=0;g.player.z=4.95;g.cameraAngle=0;return g;};
const tick=(g,keys,n=1)=>{for(let i=0;i<n;i++)g.tick(1/60,new Set(keys));};
for(const view of ["close","third"]){
 for(const [keys,targetFace] of [[["w"],Math.PI],[["a"],-Math.PI/2],[["d"],Math.PI/2],[["s"],0],[["w","d"],3*Math.PI/4]]){
  const g=start();g.data.view=view;const c=new Camera();c.update(g,16/9,.016);
  const old={x:g.player.x,z:g.player.z};tick(g,keys);
  assert(near(g.player.face,targetFace),"movement changes the actual body facing");
  const dx=g.player.x-old.x,dz=g.player.z-old.z;
  assert(dx*Math.sin(targetFace)+dz*Math.cos(targetFace)>0,"character moves in its facing direction");
  // Hold the same key: it walks, rather than spinning due to the feedback from the camera.
  tick(g,keys,30);assert(near(g.player.face,targetFace),"held direction must not rotate again");
  for(let i=0;i<45;i++)c.update(g,16/9,.033);
  assert(near(c.angle,g.player.face-Math.PI),"camera follows actual heading");
  assert((c.eye[0]-g.player.x)*Math.sin(g.player.face)+(c.eye[2]-g.player.z)*Math.cos(g.player.face)<0);
 }
}
// A separate mouse turn updates the real character and the active walk direction.
const g=start();const c=new Camera();c.update(g,16/9);
tick(g,["w"]);g.rotate(-Math.PI/2);const p={x:g.player.x,z:g.player.z};tick(g,["w"],4);
assert(near(g.player.face,Math.PI/2));assert(g.player.x>p.x&&Math.abs(g.player.z-p.z)<1e-6);
c.update(g,16/9,.016);assert(!near(c.angle,0)&&!near(c.angle,-Math.PI/2),"camera eases towards changed body heading");
for(let i=0;i<45;i++)c.update(g,16/9,.033);assert(near(c.angle,-Math.PI/2));
tick(g,[]);tick(g,["d"]);assert(near(g.player.face,0),"release/repress allows a new turn");
g.data.reduced=true;g.rotate(Math.PI/2);c.update(g,16/9,.016);assert(near(c.angle,g.player.face-Math.PI),"reduced motion is immediate");
const path=start();path.moveTo(2,4.95);const cam=new Camera();cam.update(path,16/9);
for(let i=0;i<4;i++)tick(path,[]);
assert(Math.abs(delta(path.player.face,Math.PI/2))<.8,"click-path body faces its movement, not the previous viewpoint");
for(let i=0;i<45;i++)cam.update(path,16/9,.033);
assert(near(cam.angle,path.player.face-Math.PI));
console.log("PASS real WASD body heading, held input stability, diagonal turn, mouse steering, eased follow camera, reduced motion and click routing in both views");
