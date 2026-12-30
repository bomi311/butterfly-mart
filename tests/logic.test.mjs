import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";
import {paperMatches} from "../js/cases.js";
import {Camera} from "../js/camera.js";
import {actorIds} from "../js/customers.js";

const step=g=>g.tick(1/30);
const until=(g,p,max=10)=>{
    for(let j=0;j<max*30&&!p()&&g.phase==="running";j++)step(g);
    assert(p(),"stage "+g.stage.id+" timeout at "+g.elapsed.toFixed(1)+" / "+g.pending+" / "+JSON.stringify(Object.values(g.run.actors).map(a=>[a.id,a.state])));
};
const moveAct=(g,id)=>{
    const n=g.inputCount;g.navigate(id);until(g,()=>g.inputCount>n,11);
    assert.equal(g.inputCount,n+1);assert.equal(g.lastInteraction,id);
};
const advance=(g,t)=>{for(let j=0;j<Math.round(t*30);j++)step(g);};
for(let k=0;k<3;k++){
    const g=new Game(defaults());g.switchStage(k);g.start();
    advance(g,2);assert.equal(g.line,null,"No greeting monologue on entry");
    assert.equal(g.run.actors.regular.state,"browse");
    until(g,()=>g.checkoutCustomer,10);assert.equal(g.checkoutCustomer.id,"regular");
    moveAct(g,"counter");assert.equal(g.run.inventory.money,1200);
    if(k===0){
        until(g,()=>g.run.actors.guest?.stockAsked,15);
        assert(g.line.text.includes("재고"));assert.equal(g.run.inventory.drinks,0);
        moveAct(g,"stock");assert.equal(g.run.inventory.hand,"box");
        moveAct(g,"fridge");assert.equal(g.run.inventory.drinks,3);
    }
    let tries=0;
    while(!g.run.served.guest&&tries++<4){
        moveAct(g,"counter");until(g,()=>g.checkoutCustomer||g.run.served.guest,15);
        if(g.checkoutCustomer)g.interact("counter");
    }
    assert(g.run.served.guest);assert.equal(g.run.inventory.money,3200);
    if(k!==0)assert.equal(g.run.actors.guest.stockAsked,false,"In-stock shopper doesn't request restock");
    until(g,()=>g.run.foundAvailable,20);
    if(!g.run.clues.claim){until(g,()=>g.canHearLoss(),15);moveAct(g,"guest");}
    until(g,()=>g.run.clues.claim,15);
    if(g.run.case.needsWitness&&!g.run.clues.witness){until(g,()=>g.run.present.finder,20);moveAct(g,"finder");}
    moveAct(g,"window");assert.equal(g.phase,"inspecting");g.closeInspection();
    moveAct(g,"evidence");
    if(k===2){
        assert.equal(g.inspection.kind,"route");assert(g.run.clues.route);g.closeInspection();
        moveAct(g,"window");assert.equal(g.inspection.kind,"sign");
        const t=g.elapsed;advance(g,5);assert.equal(g.elapsed,t);
        // Initial draft is deliberately wrong; choosing the right slot is a real operation.
        assert.equal(g.inspection.draft.time,"00:20");
        for(const f of ["time","stop"])for(let j=0;g.inspection.draft[f]!==g.run.case.correct[f]&&j<5;j++)g.changeSign(f,1);
        assert.deepEqual(g.inspection.draft,g.run.case.correct);
        assert(g.saveSign());assert(g.run.signSaved);assert.equal(g.run.returned,false);
    }else{
        assert.equal(g.inspection.kind,"tray");
        const doc=g.run.case.papers.find(p=>paperMatches(g.run.case,p));
        g.choosePaper(doc.id);assert.equal(g.run.observed[doc.id].mark,undefined);
        assert.equal(g.takeInspected(),false);
        const at=g.elapsed;g.tick(10);assert.equal(g.elapsed,at);
        g.flipInspection();assert(g.takeInspected());assert(g.run.inventory.item);
        if(k===1){
            assert(!g.run.labelled[doc.id]);
            moveAct(g,"counter");
            if(g.checkoutCustomer)g.interact("counter");
            if(!g.run.labelled[doc.id])g.interact("counter");
            assert(g.run.labelled[doc.id]);
        }
    }
    moveAct(g,"guest");assert(g.run.returned);
    moveAct(g,"gift");assert.equal(g.run.inventory.hand,"gift");
    moveAct(g,"finder");assert(g.run.gifted);
    console.log("Stage",k+1,"success actions completed at",g.elapsed.toFixed(1),"s");
    assert.equal(g.phase,"success","all three goals immediately end the shift");
    assert(g.elapsed<g.limit);assert(g.run.result.early);
    assert.equal(g.run.result.chain.at(-1).time,Math.floor(g.elapsed+1e-7));
    const t=g.elapsed;advance(g,3);assert.equal(g.elapsed,t);
    assert.equal(g.run.result.result,"완벽");assert(g.run.result.score>=10000);assert(g.run.result.chain.some(e=>e.type==="resolved"));
    assert.equal(g.data.records.length,1);g.tick(100);assert.equal(g.data.records.length,1);
    assert.equal(g.data.records[0].duration,t);
    const notes=g.notes.length;g.start();assert.equal(g.notes.length,notes);assert.equal(g.run.inventory.money,0);assert.equal(g.elapsed,0);
    assert.equal(g.run.inventory.drinks,[0,2,1][k]);assert.equal(g.run.queue.length,0);
    advance(g,61);assert.equal(g.phase,"failure");g.start();assert.equal(g.phase,"running");assert.equal(g.elapsed,0);
    assert.equal(decode(JSON.stringify(g.data)).records.length,2);
}
const absent=new Game(defaults());absent.start();absent.moveTo(-1.9,1.8);
until(absent,()=>absent.run.actors.regular?.state==="seekCashier",12);
const x=absent.run.actors.regular.x;
until(absent,()=>absent.line?.text.includes("계산 좀"),10);
assert(Math.abs(absent.run.actors.regular.x-x)>1);
moveAct(absent,"counter");until(absent,()=>absent.checkoutCustomer,10);absent.interact("counter");
assert(absent.run.served.regular);
console.log("PASS ordinary shopper leaves queue, walks to missing cashier, requests checkout, returns and pays");
assert.equal(decode("{bad").records.length,0);
assert.equal(decode(null).loops,0);
assert.equal(decode('{"version":1,"records":"oops"}').records.length,0);
const g=new Game(defaults());g.start();const pausedAt=g.elapsed;g.pause();advance(g,3);assert.equal(g.elapsed,pausedAt);g.resume();const n=g.inputCount;for(let i=0;i<10;i++)g.interact("counter");assert.equal(g.inputCount-n,10);
g.run.inventory.take("box");g.drop();assert.equal(g.run.inventory.hand,null);g.interact("drop-1");assert.equal(g.run.inventory.hand,"box");
const c=new Camera();c.update(g,16/9);
assert(c.close);assert(!c.firstPerson);assert(c.eye[1]>2.6);
const avatar=c.project([g.player.x,1.85,g.player.z],1366,768);
assert(avatar.visible&&avatar.x>=0&&avatar.x<=1366&&avatar.y>=0&&avatar.y<=768,"avatar head must remain in frame");
const center=c.project(c.target,1366,768);assert(center.visible);assert(Math.abs(center.x-683)<1e-6);assert(Math.abs(center.y-384)<1e-6);
g.data.reduced=true;g.rotate(0,.55);c.update(g,16/9);assert(c.forward[1]>0);
g.toggleView();assert.equal(g.data.view,"eye");c.update(g,16/9);assert(c.firstPerson);g.toggleView();assert.equal(g.data.view,"third");c.update(g,16/9);assert(!c.close);const p=c.project([g.player.x,0,g.player.z],1366,768);assert(p.visible);
const q=c.ground(p.x,p.y,1366,768);assert(Math.hypot(q.x-g.player.x,q.z-g.player.z)<1e-6);
g.rotate(Math.PI/2);g.data.reduced=true;c.update(g,16/9);assert(c.project([g.player.x,1,g.player.z],1366,768).visible);
console.log("PASS storage, 10 event calls, pause/restart, carry/drop, perspective camera");

const wrong=new Game(defaults());wrong.start();
until(wrong,()=>wrong.checkoutCustomer,10);wrong.interact("counter");
until(wrong,()=>wrong.run.actors.guest?.stockAsked,15);moveAct(wrong,"stock");moveAct(wrong,"fridge");
moveAct(wrong,"counter");until(wrong,()=>wrong.checkoutCustomer,15);wrong.interact("counter");
until(wrong,()=>wrong.run.foundAvailable,20);if(!wrong.run.clues.claim){until(wrong,()=>wrong.canHearLoss(),15);moveAct(wrong,"guest");}until(wrong,()=>wrong.run.clues.claim,15);
if(!wrong.run.clues.witness){until(wrong,()=>wrong.run.present.finder,20);moveAct(wrong,"finder");}
moveAct(wrong,"window");wrong.closeInspection();moveAct(wrong,"evidence");
const bad=wrong.run.case.papers.find(p=>!paperMatches(wrong.run.case,p));wrong.choosePaper(bad.id);wrong.flipInspection();assert(wrong.takeInspected());
moveAct(wrong,"guest");assert.equal(wrong.run.returned,false);assert.equal(wrong.run.inventory.hand,bad.id);assert.equal(wrong.run.wrongReturns,1);
wrong.drop();wrong.interact("drop-1");assert.equal(wrong.run.inventory.hand,bad.id);
wrong.inspectHeld();assert.equal(wrong.inspection.id,bad.id);wrong.closeInspection();
console.log("PASS wrong-document rejection, dropped paper recovery, reinspection");

// Ten minutes of simulated time to guard long-running game state and route loops.
// Not a substitute for a real-time browser console/viewport test.
const long=new Game({...defaults(),limit:60});
for(let i=0;i<10;i++){
    long.switchStage(i%3);long.start();
    for(let j=0;j<60*30+1;j++)step(long);
    assert.equal(long.phase,"failure");
}
assert.equal(long.data.records.length,10);
console.log("PASS 600 seconds simulated time and ten consecutive rounds");

// If only the case is solved, optional goals remain available; no early finish.
const partial=new Game(defaults());partial.start();partial.run.returned=true;partial.finishIfComplete();assert.equal(partial.phase,"running");
advance(partial,61);assert.equal(partial.phase,"success");assert.equal(partial.run.result.result,"성공");assert.equal(partial.data.records[0].duration,45);
console.log("PASS partial success remains playable until the deadline");

// Evidence exists and is reachable before any courier arrives. No cocoa checkout required.
for(let k=0;k<3;k++){
    const early=new Game(defaults());early.switchStage(k);early.start();
    assert(early.run.foundAvailable);assert(early.point("evidence"));assert(!early.run.arrived.finder);
    moveAct(early,"evidence");assert.equal(early.phase,"inspecting");
    assert(!early.run.arrived.finder);assert(!early.run.served.guest);
    assert.equal(early.inspection.kind,k===2?"route":"tray");
    if(k<2){early.choosePaper("paper-a");early.flipInspection();assert(early.paperRead("paper-a"));}
    early.closeInspection();early.start();
    assert(early.run.foundAvailable);assert(early.point("evidence"));assert.deepEqual(early.run.observed,{});
    if(k===1)assert(Math.hypot(early.layout.points.stock.x-early.layout.item.approach.x,early.layout.points.stock.z-early.layout.item.approach.z)>.9);
}
console.log("PASS all three evidence sites are reachable and inspectable before courier/guest checkout; reserved shelf is separate");

// Cocoa restock and cake inspection must not compete for E at their own locations.
const cocoa=new Game(defaults());cocoa.switchStage(1);cocoa.start();
moveAct(cocoa,"stock");assert.equal(cocoa.run.inventory.hand,"box");assert.equal(cocoa.run.inventory.boxes,3);
moveAct(cocoa,"fridge");assert.equal(cocoa.run.inventory.hand,null);assert.equal(cocoa.run.inventory.drinks,5);
const stockPoint=cocoa.layout.points.stock;
cocoa.player.x=stockPoint.x;cocoa.player.z=stockPoint.z;
assert.equal(cocoa.nearest().id,"stock");cocoa.interact();assert.equal(cocoa.run.inventory.hand,"box");
cocoa.drop();const reserved=cocoa.layout.item.approach;
cocoa.player.x=reserved.x;cocoa.player.z=reserved.z;
assert.equal(cocoa.nearest().id,"evidence");cocoa.interact();assert.equal(cocoa.inspection.kind,"tray");
console.log("PASS stage 2 cocoa boxes are independently clickable and keyboard-accessible beside reserved cakes");
