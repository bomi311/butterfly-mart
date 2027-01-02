import assert from "node:assert/strict";
import fs from "node:fs";
import {Game} from "../js/game.js";
import {defaults} from "../js/storage.js";
import {paperMatches} from "../js/cases.js";

// Matched scripted rounds; this is not a record of human play.
const delays=[0,.3,.6,.9,1.2,1.5,1.8,2.1,2.4,2.7];
const rows=[];
const complexity=5;
for(const limit of [45,120])for(const [index,delay] of delays.entries()){
    const g=new Game({...defaults(),limit,complexity,attempts:{1:index%3}});g.enableStory();g.chooseCharacter("yuna");
    const active=()=>g.phase==="running";
    const tick=()=>g.tick(1/30);
    const advance=s=>{for(let n=0;n<Math.round(s*30)&&active();n++)tick();};
    const until=(predicate,seconds=15)=>{
        for(let n=0;n<seconds*30&&active()&&!predicate();n++)tick();
        return !!predicate();
    };
    const act=id=>{
        advance(delay);
        if(!active()||!g.point(id))return false;
        const before=g.inputCount;
        g.navigate(id);
        return until(()=>g.inputCount>before,11);
    };
    const run=()=>{
        if(!until(()=>g.checkoutCustomer,10)||!act("counter"))return;
        if(!until(()=>g.run.actors.guest?.stockAsked,15))return;
        if(!act("stock")||!act("fridge"))return;
        for(let tries=0;tries<4&&active()&&!g.run.served.guest;tries++){
            if(!act("counter"))return;
            if(!until(()=>g.checkoutCustomer||g.run.served.guest,15))return;
            if(g.checkoutCustomer&&!act("counter"))return;
        }
        if(!g.run.served.guest)return;
        if(!g.run.clues.claim){
            if(!until(()=>g.canHearLoss(),15)||!act("guest"))return;
        }
        if(!until(()=>g.run.clues.claim,15))return;
        if(g.run.case.needsWitness&&!g.run.clues.witness){
            if(!until(()=>g.run.present.finder,20)||!act("finder"))return;
        }
        if(!act("window")||g.phase!=="inspecting")return;
        g.closeInspection();
        if(!act("evidence")||g.inspection?.kind!=="tray")return;
        for(const doc of g.run.case.papers){
            g.choosePaper(doc.id);g.flipInspection();
            if(paperMatches(g.run.case,g.run.observed[doc.id])){g.takeInspected();break;}
            g.backToTray();
        }
        if(!act("guest")||!g.run.returned)return;
        if(!act("gift"))return;
        act("finder");
    };
    run();
    if(g.phase==="inspecting")g.closeInspection();
    advance(121);
    const record=g.data.records.at(-1);assert(record);
    rows.push({round:index+1,method:"scripted simulation",delay, ...record,
        resolvedAt:g.run.milestones.find(e=>e.type==="resolved")?.time??"",
        guestLeftAt:g.run.guestLeftAt??""});
}
assert.equal(rows.length,20);
const cols=["round","method","stage","limit","wait","complexity","variant","wrongReturns","inspections","delay","score","duration","result","reason","resolvedAt","guestLeftAt"];
const csv=[cols,...rows.map(r=>cols.map(c=>r[c]))].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\n");
if(process.argv[2])fs.writeFileSync(process.argv[2],"\ufeff"+csv+"\n");
const median=a=>{const s=[...a].sort((a,b)=>a-b);return (s[4]+s[5])/2;};
for(const limit of [45,120]){
    const a=rows.filter(r=>r.limit===limit);
    console.log(JSON.stringify({limit,complexity,rounds:a.length,perfect:a.filter(r=>r.result==="완벽").length,success:a.filter(r=>r.result==="성공").length,failed:a.filter(r=>r.result==="실패").length,scoreMedian:median(a.map(r=>r.score)),inspectionsMedian:median(a.map(r=>r.inspections)),durationMedian:median(a.map(r=>r.duration)),scoreRange:[Math.min(...a.map(r=>r.score)),Math.max(...a.map(r=>r.score))],results:a.map(r=>[r.delay,r.result,Math.round(r.duration*10)/10,r.score,r.inspections])}));
}
