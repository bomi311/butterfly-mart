import {prepareAftermath} from "../customers.js?v=27";
import {campaignSummary,mergeClear} from "./campaign.js?v=27";
// Each result is derived from performed actions. Only real rounds enter test records.
export const DURATION=120;
export function milestone(g,type,text,latest=false){
    if(!g.run)return;
    if(latest)g.run.milestones=g.run.milestones.filter(e=>e.type!==type);
    else if(g.run.milestones.some(e=>e.type===type))return;
    g.run.milestones.push({type,time:Math.floor(g.elapsed),text});
    if(type.startsWith("sale"))g.emitSound?.("register");
    else if(type.startsWith("clue-")||type==="receipt"||type==="resolved")g.emitSound?.("clue");
}
export function allGoalsComplete(r){return !!(r?.returned&&r.gifted&&r.served.guest);}
export function finishTimeline(g){
    const r=g.run,s=g.stage;if(!r||r.recorded||g.tutorial)return;
    r.recorded=true;
    prepareAftermath(g);
    const before=campaignSummary(g.data);
    const success=r.returned,perfect=allGoalsComplete(r);
    const result=perfect?"완벽":success?"성공":"실패";
    let reason=perfect?s.perfect:success?s.ending:
        !r.clues.claim&&!g.investigation.knows("claim")?"손님의 사연을 듣지 못해 사건을 발견하지 못했다.":
        r.case.kind==="sign"?(r.signSaved?"안내판을 바꿨지만 손님에게 올바른 정보를 전달하지 못했다.":"잘못된 셔틀 안내판을 수정하지 못했다."):
        r.wrongReturns?"잘못 고른 물건을 전달했고 시간 안에 바로잡지 못했다.":
        r.case.kind==="parcel"&&r.inventory.hand?.startsWith("paper-")&&!r.labelled[r.inventory.hand]?"예약 상품의 새 픽업 라벨을 발급하지 못했다.":
        Object.keys(r.observed).length?"증거를 조사했지만 올바른 물건을 전달하지 못했다.":"사건에 필요한 물건을 조사하지 못했다.";
    if(!success&&r.guestLeftAt!==undefined)reason+=" 손님이 "+Math.floor(r.guestLeftAt)+"초에 떠났다.";
    const score=Math.max(0,r.inventory.money+(success?5000:0)+(perfect?3000:0)-r.disruptions*350);
    r.result={result,reason,score,early:perfect&&r.elapsed<r.limit,chain:[...r.milestones,{type:"outcome",time:Math.floor(r.elapsed+1e-7),text:reason}]};
    g.phase=success?"success":"failure";g.emitSound?.(success?"success":"failure");g.player.route=[];g.player.walk=0;g.pending=null;r.speech=null;
    g.data.best=Math.max(g.data.best,score);
    g.data.records.push({stage:s.id,limit:r.limit,wait:r.wait,continued:!!(g.storyMode&&g.activeStory?.path.length),complexity:r.case.complexity,variant:r.case.variant,wrongReturns:r.wrongReturns,inspections:Object.keys(r.observed).length,score,duration:r.elapsed,result,reason});
    g.data.records=g.data.records.slice(-300);
    g.data.clears??={};mergeClear(g.data.clears,g.data.records.at(-1));
    const after=campaignSummary(g.data);
    r.finale=!g.storyMode&&success&&after.count===3&&(before.count<3||after.perfect>before.perfect||s.id===3);
    g.finishStoryShift?.();g.save();g.log(reason);
}
