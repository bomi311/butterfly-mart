import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults} from "../js/storage.js";
import {precisionSeconds} from "../js/movement.js";
import {Camera} from "../js/camera.js";
import {WORLD_SCALE} from "../js/street.js";
const epsilon=1e-6;
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const step=(g,n,keys=new Set())=>{for(let i=0;i<n;i++)g.tick(1/30,keys);};
const assertFacing=(g,camera)=>{
  for(let i=0;i<170;i++)camera.update(g,16/9,.033);
  assert(Math.abs(angleDiff(camera.angle,g.cameraAngle))<epsilon);
  assert(Math.abs(angleDiff(g.player.face,camera.angle+Math.PI))<epsilon,"avatar must face with camera");
  const fx=Math.sin(g.player.face),fz=Math.cos(g.player.face);
  assert(fx*(camera.eye[0]-g.player.x)+fz*(camera.eye[2]-g.player.z)<0,"the view stays behind the character");
};
for(let stage=0;stage<3;stage++){
  const g=new Game(defaults());g.switchStage(stage);g.start();
  const l=g.layout,wall=l.partitions.find(o=>o.d>3),main=l.shelves.filter(o=>["noodles","snacks","supplies"].includes(o.id)).sort((a,b)=>a.x-b.x);
  const left=main[0].x-main[0].w/2,right=wall.x+wall.w/2,gap=left-right;
  assert(gap>=1.9,"stockroom-to-shelf aisle must be at least 1.9 logical units");
  for(let i=1;i<main.length;i++){
    assert(main[i].x-main[i].w/2-(main[i-1].x+main[i-1].w/2)>=1.65,"both central aisles must be wide");
  }
  const middle=(left+right)/2;
  g.player.x=middle;g.player.z=2.35;g.cameraAngle=0;g.movement.reset();
  const start=g.player.z;step(g,36,new Set(["w"]));
  assert(g.player.z<start-5.8,"W can walk directly along the previously blocked corridor");
  assert(Math.abs(g.player.x-middle)<epsilon,"no forced lateral move");
  assert(!g.player.blocked(g.player.x,g.player.z,g.obstacles,g.player.clearance));
  step(g,36,new Set(["s"]));assert(Math.abs(g.player.z-start)<.04,"S walks backwards through the same aisle without turning");
  assert(Math.abs(angleDiff(g.player.face,Math.PI))<epsilon);
  // Reach each shelf aisle with enough clearance for both the body and held prop.
  for(const x of [(main[0].x+main[1].x)/2,(main[1].x+main[2].x)/2]){
    g.player.x=x;g.player.z=2.35;g.cameraAngle=0;g.movement.reset();step(g,36,new Set(["w"]));assert(g.player.z<-3.45);
  }
  g.player.x=1.5;g.player.z=4.70;const camera=new Camera();
  for(const mode of ["close","third"]){
    g.data.view=mode;
    for(let i=0;i<8;i++){g.rotate(Math.PI/4);step(g,18);assertFacing(g,camera);}
    g.rotate(-g.cameraAngle);step(g,65);g.movement.reset();
    const p={x:g.player.x,z:g.player.z,face:g.player.face};step(g,10,new Set(["d"]));
    assert.equal(g.player.x,p.x);assert.equal(g.player.z,p.z);
    assert(Math.abs(angleDiff(g.player.face,p.face-Math.PI/2*precisionSeconds(1/3)))<epsilon,"D rotates with precise initial acceleration");
    assertFacing(g,camera);
    const facing=g.player.face;step(g,6,new Set(["s"]));assert(Math.abs(angleDiff(g.player.face,facing))<epsilon,"S backpedals without changing direction");assertFacing(g,camera);
  }
  console.log("PASS stage",stage+1,"stock corridor width",gap.toFixed(2),"scaled", (gap*WORLD_SCALE).toFixed(2),"both directions; central aisles and camera-body sync");
}
