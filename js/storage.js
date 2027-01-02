import {newStory,decodeStory} from "./systems/story.js?v=28";
import {DEFAULT_TURN_SPEED,validTurnSpeed,DEFAULT_WALK_FACTOR,validWalkFactor} from "./movement.js?v=28";
import {mergeClear} from "./systems/campaign.js?v=28";
export const KEY = "butterfly-mart-v7";
const LEGACY_KEYS=["butterfly-mart-v5","butterfly-mart-v4","butterfly-mart-v3","butterfly-mart-v2","butterfly-mart-v1"];

export function defaults() {
    return {version:1,story:newStory(),stage:0,loops:0,best:0,notes:{},records:[],clears:{},attempts:{},complexity:5,turnSpeed:DEFAULT_TURN_SPEED,walkFactor:DEFAULT_WALK_FACTOR,reduced:false,comfort:true,worldNames:false,directoryDefault28:true,musicEnabled:true,effectsEnabled:true,musicVolume:35,effectsVolume:65,wait:30,limit:120,view:"close",tutorialDone:false,tutorialPromptSeen:false,turnDefault120:true,turnDefault135:true};
}

function validRecord(r) {
    return r && Number.isInteger(r.stage) && r.stage > 0 && r.stage <= 6 &&
        (r.complexity===undefined||[3,5].includes(r.complexity)) &&
        (r.variant===undefined||[0,1,2].includes(r.variant)) &&
        (r.inspections===undefined||Number.isInteger(r.inspections)&&r.inspections>=0&&r.inspections<=5) &&
        [30,33,36].includes(r.wait) && [45,60,120].includes(r.limit) &&
        Number.isFinite(r.score) && r.score >= 0 &&
        Number.isFinite(r.duration) && r.duration >= 0 && r.duration <= r.limit &&
        ["성공","완벽","실패"].includes(r.result) &&
        typeof r.reason === "string";
}

export function decode(raw) {
    try {
        const v = JSON.parse(raw);
        if (!v || v.version !== 1) return defaults();
        const d = defaults();
        d.stage = Number.isInteger(v.stage) && v.stage >= 0 ? v.stage : 0;
        d.loops = Number.isSafeInteger(v.loops) && v.loops >= 0 ? v.loops : 0;
        d.best = Number.isFinite(v.best) && v.best >= 0 ? v.best : 0;
        d.wait = 30;
        d.complexity=v.complexity===3?3:5;
        if(v.attempts&&typeof v.attempts==="object")for(const id of [1,2,3,4,5,6])if(Number.isSafeInteger(v.attempts[id])&&v.attempts[id]>=0)d.attempts[id]=v.attempts[id]%3000;
        if(v.clears&&typeof v.clears==="object")for(const id of [1,2,3]){const r=v.clears[id];if(validRecord(r)&&r.stage===id)mergeClear(d.clears,r);}
        d.limit = 120;
        d.view = ["close","eye","third"].includes(v.view)?v.view:"close";
        d.reduced = v.reduced === true;d.comfort=v.comfort!==false;d.worldNames=v.directoryDefault28===true&&v.worldNames===true;
        d.musicEnabled = v.musicEnabled !== false;
        d.effectsEnabled = v.effectsEnabled !== false;
        for(const key of ["musicVolume","effectsVolume"])if(typeof v[key]==="number"&&Number.isFinite(v[key]))d[key]=Math.round(Math.max(0,Math.min(100,v[key])));
        // Migrate 8.7/8.8 slow / normal / fast tiers to the quicker 8.9 settings.
        const oldTier=[36,54,72].indexOf(v.turnSpeed);
        // Migrate the former 90°/s default once; keep other saved preferences.
        d.turnSpeed = oldTier>=0 ? [60,90,120][oldTier] : (v.turnSpeed===90&&v.turnDefault120!==true||v.turnSpeed===120&&v.turnDefault135!==true)?DEFAULT_TURN_SPEED:validTurnSpeed(v.turnSpeed);
        d.walkFactor = validWalkFactor(v.walkFactor);
        d.tutorialDone = v.tutorialDone === true;
        d.story=decodeStory(v.story);
        d.tutorialPromptSeen = v.tutorialPromptSeen===true || d.tutorialDone || !!d.story.active || d.story.endings.length>0;
        if (v.notes && typeof v.notes === "object") {
            for (const [id, notes] of Object.entries(v.notes)) {
                if (/^\d+$/.test(id) && Array.isArray(notes)) {
                    d.notes[id] = [...new Set(notes.filter(n => typeof n === "string"))].slice(0,50);
                }
            }
        }
        d.records = Array.isArray(v.records) ? v.records.filter(validRecord).slice(-300) : [];
        for(const r of d.records)mergeClear(d.clears,r);
        return d;
    } catch {
        return defaults();
    }
}

export function load() {
    try {
        const raw=localStorage.getItem(KEY);
        if(raw!==null)return decode(raw);
        // V6.2 changes evidence timing and V6.1 introduced early completion.
        // Preserve progress/preferences; leave the older test records untouched.
        const previous=localStorage.getItem("butterfly-mart-v6.2")??localStorage.getItem("butterfly-mart-v6.1")??localStorage.getItem("butterfly-mart-v6");
        if(previous!==null){
            const next=decode(previous);next.records=[];next.limit=120;next.view="close";next.best=0;
            localStorage.setItem(KEY,JSON.stringify(next));return next;
        }
        // Preserve preferences; old case clues and scores do not match the new investigation.
        const old=decode(LEGACY_KEYS.map(k=>localStorage.getItem(k)).find(raw=>raw!==null)),next=defaults();
        next.stage=old.stage;next.loops=old.loops;next.notes=old.notes[1]?{"1":old.notes[1]}:{};next.reduced=old.reduced;next.wait=old.wait;
        localStorage.setItem(KEY,JSON.stringify(next));
        return next;
    }catch{return defaults();}
}

export function save(data) {
    try {
        localStorage.setItem(KEY, JSON.stringify(data));
        return true;
    } catch { return false; }
}
