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
parcel.recordClue("claim",parcel.stage.guest.line);parcel.recordClue("witness",parcel.stage.finder.line);parcel.readNotice();parcel.closeInspection();
assert(parcel.investigation.relabel());assert(r.labelled[doc.id]);assert.equal(r.returned,false);
const sign=prepare(2),sr=sign.run;
sign.readNotice();assert.equal(sign.saveSign(),false);sign.closeInspection();
sign.recordClue("claim",sign.stage.guest.line);sign.recordClue("witness",sign.stage.finder.line);
sign.inspectTray();sign.closeInspection();sign.readNotice();
assert(sign.saveSign());assert.deepEqual(sr.sign,sr.case.initial);assert.equal(sr.returned,false);
sign.readNotice();sign.changeSign("time",1);sign.changeSign("stop",-1);assert(sign.saveSign());assert.deepEqual(sr.sign,sr.case.correct);
assert.equal(sr.milestones.filter(m=>m.type==="sign").length,1);
assert(sr.milestones.find(m=>m.type==="sign").text.includes("00:10"));
assert.equal(sr.returned,false,"guest must be told; editing alone does not solve");
sign.start();assert.deepEqual(sign.run.sign,sign.run.case.initial);assert(sign.investigation.knows("route"));
console.log("PASS case-specific clue gates, label issuance, editable signage, memory persistence and world reset");
