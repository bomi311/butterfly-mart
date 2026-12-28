export const KEY = "butterfly-mart-v7";
const LEGACY_KEYS=["butterfly-mart-v5","butterfly-mart-v4","butterfly-mart-v3","butterfly-mart-v2","butterfly-mart-v1"];

export function defaults() {
    return {version:1,stage:0,loops:0,best:0,notes:{},records:[],reduced:false,wait:30,limit:45,view:"close",tutorialDone:false};
}

function validRecord(r) {
    return r && Number.isInteger(r.stage) && r.stage > 0 &&
        r.wait===30 && [45,60].includes(r.limit) &&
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
        d.limit = [45,60].includes(v.limit) ? v.limit : 45;
        d.view = v.view === "third" ? "third" : "close";
        d.reduced = v.reduced === true;
        d.tutorialDone = v.tutorialDone === true;
        if (v.notes && typeof v.notes === "object") {
            for (const [id, notes] of Object.entries(v.notes)) {
                if (/^\d+$/.test(id) && Array.isArray(notes)) {
                    d.notes[id] = [...new Set(notes.filter(n => typeof n === "string"))].slice(0,50);
                }
            }
        }
        d.records = Array.isArray(v.records) ? v.records.filter(validRecord).slice(-300) : [];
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
            const next=decode(previous);next.records=[];next.limit=45;next.view="close";next.best=0;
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
