import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults} from "../js/storage.js";
import {paperMatches} from "../js/cases.js";
// Isolate the case-specific gating, in addition to full route simulations.
const prepare=index=>{
    const g=new Game(defaults());g.switchStage(index);g.start();
    g.run.foundAvailable=true;g.run.elapsed=30;return g;
};
const parcel=prepare(1),r=parcel.run,c=r.case,doc=c.papers.find(p=>paperMatches(c,p));
parcel.inspectTray();parcel.choosePaper(doc.id);parcel.flipInspection();assert(parcel.takeInspected());
assert.equal(parcel.investigation.relabel(),false); // no clues
parcel.recordClue("claim",r.case.guestLine);parcel.recordClue("witness",r.case.finderLine);parcel.readNotice();parcel.closeInspection();
assert(parcel.investigation.relabel());assert(r.labelled[doc.id]);assert.equal(r.returned,false);
const sign=prepare(2),sr=sign.run;
sign.readNotice();assert.equal(sign.saveSign(),false);sign.closeInspection();
sign.recordClue("claim",sr.case.guestLine);sign.recordClue("witness",sr.case.finderLine);
sign.inspectTray();sign.closeInspection();sign.readNotice();
assert(sign.saveSign());assert.deepEqual(sr.sign,sr.case.initial);assert.equal(sr.returned,false);
sign.readNotice();for(const f of ["time","stop"])for(let j=0;sign.inspection.draft[f]!==sr.case.correct[f]&&j<5;j++)sign.changeSign(f,1);assert(sign.saveSign());assert.deepEqual(sr.sign,sr.case.correct);
assert.equal(sr.milestones.filter(m=>m.type==="sign").length,1);
assert(sr.milestones.find(m=>m.type==="sign").text.includes("00:10"));
assert.equal(sr.returned,false,"guest must be told; editing alone does not solve");
sign.start();assert.deepEqual(sign.run.sign,sign.run.case.initial);assert(!sign.investigation.knows("route"));assert(sign.notes.length>0);assert.notEqual(sign.run.case.variant,sr.case.variant);
console.log("PASS case-specific clue gates, label issuance, editable signage, memory persistence and world reset");

// All nine scenarios have exactly one valid answer in both difficulty settings.
for(const complexity of [3,5])for(let stage=0;stage<3;stage++)for(let variant=0;variant<3;variant++){
 const g=new Game({...defaults(),complexity,attempts:{[stage+1]:variant}});g.switchStage(stage);g.start();
 const c=g.run.case;assert.equal(c.variant,variant);
 if(c.kind==="sign"){
  const eligible=c.routes.filter(r=>r[0]===c.destination&&r[1]===c.mode&&(complexity===3||r[4]==="운행 확정"));
  assert.equal(eligible.length,1);assert.equal(eligible[0][2],c.correct.time);assert.equal(eligible[0][3],c.correct.stop);
 }else{
  assert.equal(c.papers.length,complexity);assert.equal(c.papers.filter(p=>paperMatches(c,p)).length,1);
  if(complexity===5)assert(c.papers.some(p=>p.code===c.code&&p.mark.split(" · ")[0]===c.mark.split(" · ")[0]&&!paperMatches(c,p)));
 }
}
console.log("PASS 18 generated case configurations, unique correct evidence, cancelled-route rejection");
