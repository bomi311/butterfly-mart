import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";

// Programmatic core tests. They do not fabricate the user's play-test records.
for(let k=0;k<3;k++){
    const game=new Game(defaults());game.switchStage(k);game.start();
    const advance=(seconds)=>{for(let j=0;j<Math.round(seconds*30);j++)game.tick(1/30);};
    const until=(predicate,max=6)=>{for(let j=0;j<max*30&&!predicate();j++)game.tick(1/30);assert(predicate(),"Stage "+(k+1)+" timed out");};
    const interact=id=>{game.navigate(id);until(()=>game.dialogTarget===id,8);};
    interact("stock");game.choose("restock");assert.equal(game.run.inventory.drinks,3);
    until(()=>game.run.present.guest,12);interact("guest");game.choose("sell");game.choose("wait");
    until(()=>game.run.present.finder,18);interact("finder");game.choose("gift");
    if(game.stage.evidence==="window")interact("window");
    interact(game.stage.itemLocation);game.choose("take");assert(game.run.inventory.item);
    interact("guest");game.choose("return");assert(game.run.returned);
    assert.equal(game.run.inventory.money,2000);
    const t=game.elapsed;game.pause();advance(3);assert.equal(game.elapsed,t);game.resume();
    until(()=>game.phase==="success",60);assert.equal(game.run.result.result,"완벽");
    assert.equal(game.run.result.score,10000);
    assert.equal(game.data.records.length,1);
    game.tick(100);assert.equal(game.data.records.length,1);
    const notes=game.notes.length;game.start();assert.equal(game.notes.length,notes);
    assert.equal(game.run.inventory.money,0);assert.equal(game.run.inventory.drinks,0);assert.equal(game.elapsed,0);
    advance(61);assert.equal(game.phase,"failure");
    game.start();assert.equal(game.phase,"running");assert.equal(game.elapsed,0);
    const decoded=decode(JSON.stringify(game.data));assert.equal(decoded.records.length,2);
    console.log("PASS stage "+(k+1)+" – navigation, stock, sale, clue, perfect ending, pause, failure and restart");
}
assert.equal(decode("{bad").records.length,0);
assert.equal(decode(null).loops,0);
assert.equal(decode('{"version":1,"records":"oops"}').records.length,0);
const game=new Game(defaults());game.start();const n=game.inputCount;
for(let i=0;i<10;i++)game.interact("counter");
assert.equal(game.inputCount-n,10);
console.log("PASS empty and corrupt storage, 10 valid interactions");
