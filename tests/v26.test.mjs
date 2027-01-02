import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";
import {characterHead} from "../js/character-head.js";
import {makeStore} from "../js/store-art.js";
const g=new Game(defaults());g.enableStory();g.chooseCharacter("yuna");
assert.equal(g.limit,120);
assert.equal(decode(JSON.stringify({...defaults(),limit:45})).limit,120);
const reach=id=>{const p=g.point(id);assert(p);g.player.x=p.x;g.player.z=p.z;assert(g.canInteract(p));};
reach("water");g.setHover("water");let n=g.inputCount;g.interact();assert.equal(g.inputCount,n+1);assert.equal(g.run.waterDrunk,1);
reach("restroom");g.setHover("restroom");g.interact();assert.equal(g.run.restroomUsed,1);
reach("broom");g.interact("broom");assert.equal(g.run.inventory.hand,"broom");
reach("mess-opening");let reward=g.run.inventory.money;
g.interact("mess-opening");g.interact("mess-opening");assert.equal(g.point("mess-opening").kind,"pile");
reach("broom");g.interact("broom");reach("mess-opening");g.interact("mess-opening");assert.equal(g.run.inventory.hand,"trash-bag");
reach("trash-bin");g.interact("trash-bin");assert.equal(g.run.inventory.money,reward+300);assert(!g.point("mess-opening"));
g.run.elapsed=60;g.tick(.02);reach("mop");g.interact("mop");reach("mess-closing");for(let i=0;i<3;i++)g.interact("mess-closing");g.tick(.01);assert(!g.point("mess-closing"));
reach("mop");g.interact("mop");
assert.equal(g.run.cleaned,2);
g.save();const saved=decode(JSON.stringify(g.data)),next=new Game(saved);next.enableStory();assert(next.continueStory());assert.equal(next.run.waterDrunk,1);assert.equal(next.run.restroomUsed,1);assert.equal(next.run.cleaned,2);assert.equal(next.limit,120);
for(const stage of g.stores){const store=makeStore(stage, (await import("../js/stages/layout.js")).layoutFor(stage));assert(store.signs.some(p=>p.id==="sign-warm-food"));assert(store.signs.some(p=>p.id==="sign-water"));assert(store.signs.some(p=>p.id==="sign-restroom"));}
const tris=[];const mesh={tri(a,b,c,n,col){tris.push({a,b,c,col});},quad(a,b,c,d,n,col){this.tri(a,b,c,n,col);this.tri(a,c,d,n,col);}};
characterHead(mesh,(...v)=>v,(...v)=>v,"#59453f");
const edges=new Map(),key=v=>v.map(n=>Math.round(n*1e6)).join(",");
for(const t of tris.slice(0,32*20*2)){
 const v=[t.a,t.b,t.c].map(key);
 if(new Set(v).size!==3)continue;
 for(let k=0;k<3;k++){const edge=[v[k],v[(k+1)%3]].sort().join("|");edges.set(edge,(edges.get(edge)||0)+1);}
}
assert([...edges.values()].every(n=>n===2),"head mesh has no disconnected seam");
const eyes=tris.filter(t=>t.col==="#293b42"),left=eyes.filter(t=>t.a[0]<0).flatMap(t=>[t.a,t.b,t.c]),right=eyes.filter(t=>t.a[0]>0).flatMap(t=>[t.a,t.b,t.c]);
assert.equal(left.length,right.length);
const reflected=new Set(right.map(v=>key([-v[0],v[1],v[2]])));assert(left.every(v=>reflected.has(key(v))),"eye surface is bilaterally symmetric");
console.log("PASS V26 120s, old settings migration, water/restroom, opening and closing cleaning and restore, differentiated food displays, watertight scalp and symmetrical eye geometry");
