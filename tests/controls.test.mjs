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
for(let j=0;j<8;j++){walk.tick(1/30,new Set(["w"]));run.tick(1/30,new Set(["w","shift"]));}
assert(Math.abs(run.player.z-4.95)>Math.abs(walk.player.z-4.95));
console.log("PASS unified E/Q/F/Tab/Esc controls, key repeat, held item inspection, sprint, keyboard modal access");

// Drive the real input controller through keyboard event handlers.
const {InputController}=await import("../js/input.js");
function eventSurface(){
 const listeners=new Map();
 return {addEventListener(type,fn){const fns=listeners.get(type)||[];fns.push(fn);listeners.set(type,fns);},
    emit(type,e={}){for(const fn of listeners.get(type)||[])fn(e);}};
}
const keyboardGame=new Game(defaults());keyboardGame.start();keyboardGame.player.x=0;keyboardGame.player.z=4.95;keyboardGame.cameraAngle=0;
const keySurface=eventSurface(),docSurface=eventSurface(),canvas=eventSurface(),labelSurface=eventSurface();
globalThis.window=keySurface;
globalThis.document={...docSurface,hidden:false,getElementById(id){return id==="modal"?{open:false}:labelSurface;}};
const input=new InputController(keyboardGame,{...ui,modalType:""},{canvas});
function event(type,key,repeat=false){keySurface.emit(type,{key,repeat,target:{matches:()=>false},preventDefault(){}});}
function frames(n){for(let i=0;i<n;i++)keyboardGame.tick(1/60,input.update());}
const face0=keyboardGame.player.face;
for(let j=0;j<10;j++){
 event("keydown","d");frames(3);event("keydown","d",true);event("keyup","d");frames(3);
}
const expected=face0-keyboardGame.turnRate*.5;
assert(Math.abs(keyboardGame.player.face-expected)<1e-8,"ten short taps add only their held durations");
assert.equal(keyboardGame.player.x,0);assert.equal(keyboardGame.player.z,4.95);
frames(60);assert(Math.abs(keyboardGame.player.face-expected)<1e-8,"no delayed rotation after key release");
// A down/up within the same animation frame is still a tiny nudge.
event("keydown","d");event("keyup","d");const beforeTap=keyboardGame.player.face;
keyboardGame.tick(.20,input.update());const afterTap=keyboardGame.player.face;
assert(afterTap<beforeTap&&Math.abs(beforeTap-afterTap-keyboardGame.turnRate/60)<1e-8,"slow frame sub-frame tap is exactly one 60Hz sample");
frames(10);assert.equal(keyboardGame.player.face,afterTap);
// Restarting a turn gives the same displacement as a sustained turn.
event("keydown","a");frames(30);event("keyup","a");event("keydown","a");
const beforeRepress=keyboardGame.player.face;frames(1);
assert(Math.abs(Math.atan2(Math.sin(keyboardGame.player.face-beforeRepress-keyboardGame.turnRate/60),Math.cos(keyboardGame.player.face-beforeRepress-keyboardGame.turnRate/60)))<1e-8);
frames(4);keySurface.emit("blur");const face=keyboardGame.player.face;
frames(60);assert.equal(keyboardGame.phase,"paused");assert.equal(keyboardGame.player.face,face);
keyboardGame.resume();frames(60);assert.equal(keyboardGame.player.face,face,"focus loss clears held keys");
delete globalThis.window;delete globalThis.document;
console.log("PASS real input handler: ten short taps with repeated key events, key release, and no stuck steering on refocus");
