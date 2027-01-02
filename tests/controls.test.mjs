import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults} from "../js/storage.js";
import {handleKey,CONTROLS} from "../js/controls.js";
const g=new Game(defaults());g.start();
const ui={notesCount:0,render(){},toggleNotes(){this.notesCount++;}};
const n=g.inputCount;
for(let i=0;i<10;i++)handleKey(g,ui,"e");
assert.equal(g.inputCount-n,10);
for(let i=0;i<10;i++)handleKey(g,ui,"e",{repeated:true});
assert.equal(g.inputCount-n,10,"held E does not duplicate actions");
const angle=g.cameraAngle;
g.run.inventory.take("box");
handleKey(g,ui,CONTROLS.inspect);assert.equal(g.inspection.kind,"held");assert.equal(g.cameraAngle,angle);
const t=g.elapsed;g.tick(3);assert.equal(g.elapsed,t);
handleKey(g,ui,CONTROLS.inspect);assert.equal(g.phase,"running");
handleKey(g,ui,CONTROLS.drop);assert.equal(g.run.inventory.hand,null);
handleKey(g,ui,CONTROLS.notes);assert.equal(ui.notesCount,1);
assert.equal(handleKey(g,ui,"tab",{modalOpen:true,modalType:"settings"}),false);
handleKey(g,ui,"escape");assert.equal(g.phase,"paused");handleKey(g,ui,"escape");assert.equal(g.phase,"running");
assert.equal(handleKey(g,ui,"r"),false);
const walk=new Game(defaults()),run=new Game(defaults());walk.start();run.start();
for(const g of [walk,run]){g.player.x=0;g.player.z=4.95;g.cameraAngle=0;}
for(let j=0;j<8;j++){walk.tick(1/30,new Set(["arrowup"]));run.tick(1/30,new Set(["arrowup","shift"]));}
assert(Math.abs(run.player.z-4.95)>Math.abs(walk.player.z-4.95));
console.log("PASS unified E/Q/F/Tab/Esc controls, key repeat, held item inspection, sprint, keyboard modal access");

// Drive the real input controller through keyboard event handlers.
const {InputController}=await import("../js/input.js");
function eventSurface(){
 const listeners=new Map();
 return {addEventListener(type,fn){const fns=listeners.get(type)||[];fns.push(fn);listeners.set(type,fns);},
    emit(type,e={}){for(const fn of listeners.get(type)||[])fn(e);}};
}
const keyboardGame=new Game({...defaults(),comfort:false});keyboardGame.start();keyboardGame.player.x=0;keyboardGame.player.z=4.95;keyboardGame.cameraAngle=0;
const keySurface=eventSurface(),docSurface=eventSurface(),canvas=eventSurface(),labelSurface=eventSurface();
globalThis.window=keySurface;
globalThis.document={...docSurface,hidden:false,getElementById(id){return id==="modal"?{open:false}:labelSurface;}};
canvas.getBoundingClientRect=()=>({left:0,top:0});
canvas.setPointerCapture=()=>{};canvas.releasePointerCapture=()=>{};
let picks=0,navigations=0,groundCalls=0;
keyboardGame.navigate=()=>{navigations++;};
const input=new InputController(keyboardGame,{...ui,modalType:""},{canvas,pick:()=>{picks++;return {id:"counter"};},ground:()=>{groundCalls++;return {x:0,z:0};}});
function event(type,key,repeat=false){keySurface.emit(type,{key,repeat,target:{matches:()=>false},preventDefault(){}});}
function frames(n){for(let i=0;i<n;i++)keyboardGame.tick(1/60,input.update());}
const face0=keyboardGame.player.face;
for(let j=0;j<10;j++){
 event("keydown","ArrowRight");frames(3);event("keydown","ArrowRight",true);event("keyup","ArrowRight");frames(3);
}
const expected=face0-keyboardGame.turnRate*.5;
assert(Math.abs(keyboardGame.player.face-expected)<1e-8,"ten short taps add only their held durations");
assert.equal(keyboardGame.player.x,0);assert.equal(keyboardGame.player.z,4.95);
frames(60);assert(Math.abs(keyboardGame.player.face-expected)<1e-8,"no delayed rotation after key release");
// A down/up within the same animation frame is still a tiny nudge.
event("keydown","ArrowRight");event("keyup","ArrowRight");const beforeTap=keyboardGame.player.face;
keyboardGame.tick(.20,input.update());const afterTap=keyboardGame.player.face;
assert(afterTap<beforeTap&&Math.abs(beforeTap-afterTap-keyboardGame.turnRate/60)<1e-8,"slow frame sub-frame tap is exactly one 60Hz sample");
frames(10);assert.equal(keyboardGame.player.face,afterTap);
// Restarting a turn gives the same displacement as a sustained turn.
event("keydown","ArrowLeft");frames(30);event("keyup","ArrowLeft");event("keydown","ArrowLeft");
const beforeRepress=keyboardGame.player.face;frames(1);
assert(Math.abs(Math.atan2(Math.sin(keyboardGame.player.face-beforeRepress-keyboardGame.turnRate/60),Math.cos(keyboardGame.player.face-beforeRepress-keyboardGame.turnRate/60)))<1e-8);
frames(4);keySurface.emit("blur");const face=keyboardGame.player.face;
frames(60);assert.equal(keyboardGame.phase,"paused");assert.equal(keyboardGame.player.face,face);
keyboardGame.resume();frames(60);assert.equal(keyboardGame.player.face,face,"focus loss clears held keys");
// Both button drags rotate. Clicking the world or a label never navigates.
const pointer=(type,x,y,button=0,pointerId=1)=>canvas.emit(type,{button,pointerId,clientX:x,clientY:y,preventDefault(){}});
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
let yaw=keyboardGame.cameraAngle,pitch=keyboardGame.cameraPitch;
pointer("pointerdown",100,100);assert.equal(navigations,0);
pointer("pointermove",130,80);pointer("pointerup",130,80);
assert(Math.abs(delta(keyboardGame.cameraAngle,yaw)+.12)<1e-8);assert(keyboardGame.cameraPitch>pitch);assert.equal(picks,0);assert.equal(navigations,0);
yaw=keyboardGame.cameraAngle;pointer("pointerdown",100,100,2);pointer("pointermove",80,120,2);pointer("pointerup",80,120,2);
assert(Math.abs(delta(keyboardGame.cameraAngle,yaw)-.08)<1e-8);assert.equal(picks,0);
const beforeClick=[keyboardGame.player.x,keyboardGame.player.z,keyboardGame.cameraAngle],beforeActions=keyboardGame.inputCount;
pointer("pointerdown",100,100);pointer("pointerup",100,100);
pointer("pointerdown",100,100,2);pointer("pointerup",100,100,2);
labelSurface.emit("click",{target:{closest:()=>({dataset:{id:"counter"}})}});
frames(10);
assert.equal(picks,0);assert.equal(groundCalls,0);assert.equal(navigations,0);
assert.equal(keyboardGame.inputCount,beforeActions);assert.deepEqual([keyboardGame.player.x,keyboardGame.player.z,keyboardGame.cameraAngle],beforeClick);
pointer("pointerdown",100,100);pointer("pointercancel",100,100);pointer("pointerup",100,100);assert.equal(navigations,0);
// A D strafe, W S and up/down translate, left/right arrows turn.
keyboardGame.player.x=0;keyboardGame.player.z=4.95;keyboardGame.cameraAngle=0;
const tap=key=>{event("keydown",key);event("keyup",key);keyboardGame.tick(.2,input.update());};
tap("d");assert(Math.abs(keyboardGame.player.x-.093)<1e-8);assert.equal(keyboardGame.player.z,4.95);assert.equal(keyboardGame.cameraAngle,0);
tap("a");assert(Math.abs(keyboardGame.player.x)<1e-8);
const pitch0=keyboardGame.cameraPitch;
tap("w");assert(Math.abs(keyboardGame.player.z-4.857)<1e-8);
tap("s");assert(Math.abs(keyboardGame.player.z-4.95)<1e-8);
tap("ArrowUp");assert(Math.abs(keyboardGame.player.z-4.857)<1e-8);
tap("ArrowDown");assert(Math.abs(keyboardGame.player.z-4.95)<1e-8);
assert.equal(keyboardGame.cameraPitch,pitch0);
let pos=[keyboardGame.player.x,keyboardGame.player.z];
tap("ArrowRight");assert(Math.abs(delta(keyboardGame.cameraAngle,0)+keyboardGame.turnRate/60)<1e-8);assert.deepEqual([keyboardGame.player.x,keyboardGame.player.z],pos);
tap("ArrowLeft");assert(Math.abs(keyboardGame.cameraAngle)<1e-8);
tap("PageUp");assert(keyboardGame.cameraPitch>pitch0);assert.deepEqual([keyboardGame.player.x,keyboardGame.player.z],pos);
tap("PageDown");assert(Math.abs(keyboardGame.cameraPitch-pitch0)<1e-8);
console.log("PASS both mouse drags, no click movement on canvas or world labels, WASD move, arrow yaw/forward/back, PageUp/Down pitch");
delete globalThis.window;delete globalThis.document;
console.log("PASS real input handler: ten short taps with repeated key events, key release, and no stuck steering on refocus");
