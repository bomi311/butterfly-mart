import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";
import {clockLabel,period,isOpen,nextOpening,penaltyFor,START_CLOCK} from "../js/systems/clock.js";
import {newStory,beginStory,finishShift,workMessages} from "../js/systems/story.js";
import {caseFor} from "../js/cases.js";
import {STORY_STORES} from "../js/stages/story-stores.js";
import {streetDoor} from "../js/street.js";
assert.equal(clockLabel(1441),"00:01");assert.equal(period(60),"dawn");assert.equal(period(720),"day");assert.equal(period(1190),"night");
assert(!isOpen(2,23*60));assert(isOpen(2,0));assert(!isOpen(2,360));assert.equal(nextOpening(2,23*60),1440);
for(const [person,time] of Object.entries(START_CLOCK)){
 if(person==="jun")continue;
 const g=new Game(defaults());g.enableStory();assert(g.chooseCharacter(person));assert.equal(g.worldClock,time);assert(isOpen(g.stageIndex,time));
 g.tick(1);assert.equal(g.worldClock,time+3);g.pause();g.tick(10);assert.equal(g.worldClock,time+3);g.resume();
}
const g=new Game(defaults());g.enableStory();g.chooseCharacter("yuna");g.tick(120);
assert.equal(g.activeStory.phase,"travel");assert.equal(g.worldClock,START_CLOCK.yuna+360+25);
assert.deepEqual(g.activeStory.path[0].penalty,{delay:25,boxes:1,drinks:1});
assert(workMessages(g.activeStory,g.stores)[0].message.includes("골목마트"));
const saved=decode(JSON.stringify(g.data));const next=new Game(saved);next.enableStory();assert(next.continueStory());
const target=next.availableStores[0];next.player.x=streetDoor(target).x;next.player.z=streetDoor(target).z;
// Explicit wait at a permitted but closed shop. Merely walking to it never advances time to opening.
next.activeStory.clock=8*60;assert(!next.storeOpen(target));assert(!next.enterStore(target));assert.equal(next.worldClock,8*60);
next.interact("store-"+target);assert.equal(next.phase,"street");assert.equal(next.worldClock,16*60);
next.interact("store-"+target);assert.equal(next.phase,"running");assert.equal(next.run.inventory.boxes,3);assert.equal(next.run.inventory.drinks,0);
const c=caseFor(STORY_STORES[2],5,0,60);assert(c.times.includes(c.correct.time));assert(c.guestLine.includes(c.initial.time));assert.notEqual(c.correct.time,"00:10");
const rescue=newStory();rescue.active=beginStory("yuna");rescue.active.receipt=true;
const failed=store=>({store,elapsed:45,resolved:false,helped:false,guestPaid:false,sales:0,restocked:0,delivered:0,cleaned:0,calm:0,disruptions:0});
finishShift(rescue,failed(0));rescue.active.store=4;rescue.active.phase="work";finishShift(rescue,failed(4));assert.deepEqual(rescue.active.next,[5]);assert.equal(rescue.active.phase,"travel");
assert.deepEqual(decode(JSON.stringify({...defaults(),story:rescue})).story.active.next,[5]);
assert.deepEqual(penaltyFor({...failed(0),disruptions:1}),{delay:45,boxes:1,drinks:1});
console.log("PASS world clock, opening boundaries, pause/restore, closed-door wait, shortage penalties and alternative failed route");
