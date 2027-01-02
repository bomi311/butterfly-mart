import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";
import {paperMatches} from "../js/cases.js";
import {availablePeople} from "../js/systems/story.js";
import {streetDoor} from "../js/street.js";
const fresh=(data=defaults())=>{const g=new Game(data);g.enableStory();return g;};
const step=g=>g.tick(1/30);
const until=(g,p,seconds=20)=>{for(let n=0;n<seconds*30&&!p();n++)step(g);assert(p(),g.stage.store+" timeout "+g.elapsed+" "+g.phase+" target="+g.pending);};
const moveAct=(g,id)=>{const n=g.inputCount;g.navigate(id);until(g,()=>g.inputCount>n,15);assert.equal(g.lastInteraction,id);};
const solve=(g,{receipt=false}={})=>{
 if(receipt){moveAct(g,"old-receipt");assert(g.activeStory.receipt);}
 until(g,()=>g.checkoutCustomer,12);moveAct(g,"counter");
 if(!g.run.inventory.drinks&&!g.run.actors.guest?.basket){
  // Proactive restocking, no need to wait for a complaint. 
  moveAct(g,"stock");moveAct(g,"fridge");
 }
 for(let n=0;n<5&&!g.run.served.guest;n++){
  moveAct(g,"counter");until(g,()=>g.checkoutCustomer||g.run.served.guest,15);if(g.checkoutCustomer)g.interact("counter");
 }
 assert(g.run.served.guest);
 if(!g.run.clues.claim){until(g,()=>g.canHearLoss(),15);moveAct(g,"guest");}
 if(g.run.case.needsWitness&&!g.run.clues.witness){until(g,()=>g.run.present.finder,16);moveAct(g,"finder");}
 moveAct(g,"window");g.closeInspection();moveAct(g,"evidence");
 if(g.run.case.kind==="sign"){
  g.closeInspection();moveAct(g,"window");
  for(const f of ["time","stop"])for(let n=0;n<5&&g.inspection.draft[f]!==g.run.case.correct[f];n++)g.changeSign(f,1);
  assert(g.saveSign());
 }else{
  const doc=g.run.case.papers.find(p=>paperMatches(g.run.case,p));g.choosePaper(doc.id);g.flipInspection();assert(g.takeInspected());
  if(g.run.case.kind==="parcel"){moveAct(g,"counter");if(!g.run.labelled[doc.id])g.interact("counter");assert(g.run.labelled[doc.id]);}
 }
 moveAct(g,"guest");assert(g.run.returned);
 moveAct(g,"gift");moveAct(g,"finder");assert(g.run.gifted);assert.equal(g.phase,"success");
 until(g,()=>!g.run.aftermath?.remaining,8);
 console.log("SOLVED",g.stage.store,g.elapsed.toFixed(1));
};
function travel(g,i){
 assert(g.availableStores.includes(i));assert(g.depart());g.navigate("exit");until(g,()=>g.phase==="street",15);
 assert.equal(g.enterStore(i),false,"cannot enter a distant shop");
 const closed=[0,1,2,3,4,5].find(j=>!g.availableStores.includes(j));
 assert.equal(g.point("store-"+closed),null);
 g.navigate("store-"+i);until(g,()=>g.phase==="running"&&g.stageIndex===i||g.phase==="street"&&!g.pending&&Math.hypot(g.player.x-streetDoor(i).x,g.player.z-streetDoor(i).z)<1.45,65);
 if(g.phase==="street"){
   assert(!g.storeOpen(i));const before=g.worldClock;g.interact("store-"+i);assert(g.storeOpen(i));assert(g.worldClock>before);assert.equal(g.phase,"street");g.interact("store-"+i);
 }
 assert.equal(g.phase,"running");
 assert.equal(g.activeStory.store,i);
}
const g=fresh();
assert.equal(g.phase,"home");
assert.deepEqual(availablePeople(g.story).map(p=>p.id),["yuna","dohyun","seorin"]);
assert.equal(g.story.endings.length,0);assert.equal(g.story.secrets.length,0);
assert(g.chooseCharacter("yuna"));assert.equal(g.stageIndex,0);
solve(g,{receipt:true});assert.equal(g.activeStory.phase,"travel");assert(g.availableStores.includes(1)&&g.availableStores.includes(2)&&g.availableStores.includes(3));assert(!g.availableStores.includes(5));
const persisted=decode(JSON.stringify(g.data));const reload=fresh(persisted);
assert(reload.continueStory());assert.equal(reload.phase,"street");assert.deepEqual(reload.availableStores,g.availableStores);
travel(g,1);assert(g.run.inventory.drinks>=3,"previous restock changes later stock");solve(g);assert(g.availableStores.includes(5));assert.equal(g.story.secrets.length,0,"secret store isn't collected merely by opening the route");
travel(g,5);assert(g.story.secrets.includes("store"));solve(g);assert.equal(g.activeStory.phase,"ending");assert.equal(g.story.endings[0].key,"midnight");assert(g.story.secrets.includes("midnight"));assert(g.story.secrets.includes("jun"));assert.equal(availablePeople(g.story).length,4);
assert.deepEqual(g.story.endings[0].path.map(x=>x.store),[0,1,5]);
assert.equal(decode(JSON.stringify(g.data)).story.endings[0].key,"midnight");
g.goHome();assert(g.chooseCharacter("jun"));assert.equal(g.stageIndex,4);assert.equal(g.story.endings.length,1);solve(g);assert(g.availableStores.includes(0)||g.availableStores.includes(2));console.log("PASS secret path, real travel, secret ending, new character and persistent discoveries");
// Two distinctly neglected shifts cause a dead end, not an ending or deletion.
const failed=fresh();failed.chooseCharacter("yuna");until(failed,()=>failed.phase==="failure",121);until(failed,()=>!failed.run.aftermath?.remaining,8);
assert.equal(failed.activeStory.phase,"travel");assert.deepEqual(failed.availableStores,[4]);travel(failed,4);
until(failed,()=>failed.phase==="failure",121);until(failed,()=>!failed.run.aftermath?.remaining,8);
assert.equal(failed.activeStory.phase,"dead");assert.equal(failed.story.endings.length,0);assert(failed.chooseCharacter("dohyun"));assert.equal(failed.stageIndex,1);
// Alternate actual physical destinations and normal endings without mandatory perfect rounds.
const alt=fresh();alt.chooseCharacter("yuna");solve(alt);travel(alt,3);solve(alt);
const last=alt.availableStores[0];travel(alt,last);solve(alt);assert.equal(alt.activeStory.phase,"ending");assert.notEqual(alt.story.endings[0].key,"midnight");assert.equal(alt.story.secrets.length,0);
assert(alt.chooseCharacter("seorin"));assert.equal(alt.stageIndex,2);assert.equal(alt.story.endings.length,1);
console.log("PASS branch-dependent entry, normal ending, choices after failure, alternate starting locations");
// Restore a live shift without losing elapsed time, checked-out goods, actors or coordinates.
const live=fresh();live.chooseCharacter("dohyun");
until(live,()=>!!live.checkoutCustomer,12);moveAct(live,"counter");moveAct(live,"stock");live.save();
const restored=fresh(decode(JSON.stringify(live.data)));assert(restored.continueStory());
assert.equal(restored.elapsed,live.elapsed);assert.equal(restored.run.inventory.hand,"box");assert.equal(restored.run.inventory.money,live.run.inventory.money);assert.equal(restored.player.x,live.player.x);assert.equal(restored.player.z,live.player.z);
assert.equal(typeof restored.run.actors.regular.follow,"function");moveAct(restored,"fridge");assert.equal(restored.run.inventory.hand,null);assert(restored.run.restocked);
const broken=JSON.parse(JSON.stringify(live.data));broken.story.active.snapshot.inventory.money="oops";
const repaired=fresh(decode(JSON.stringify(broken)));assert(repaired.continueStory());assert.equal(repaired.elapsed,0);assert.equal(repaired.run.inventory.money,0);
assert.equal(decode('{"version":1,"story":{"active":{"character":"fake"}}}').story.active,null);
console.log("PASS exact shift checkpoint, usable actor/inventory methods, malformed snapshot recovery");
