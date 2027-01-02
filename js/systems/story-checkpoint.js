import {Player} from "../player.js?v=28";
import {Inventory} from "../inventory.js?v=28";
import {actorIds} from "../customers.js?v=28";
import {caseFor,isPaper} from "../cases.js?v=28";
const finite=(v,min=-100,max=100)=>Number.isFinite(v)&&v>=min&&v<=max;
const whole=(v,min=0,max=1000000)=>Number.isInteger(v)&&v>=min&&v<=max;
const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const clone=v=>JSON.parse(JSON.stringify(v));
const isPoint=p=>obj(p)&&finite(p.x,-100,100)&&finite(p.z,-100,100);
const item=k=>k===null||isPaper(k)||["delivery-box","box","drink","paidDrink","gift","lost","snack","paidSnack","decoy","broom","mop","trash-bag"].includes(k);
const booleans=["held","returned","gifted","foundAvailable","finderTalked","windowChecked","signSaved"];
const counts=["restocked","wrongReturns","deliveries","delivered","cleaned","calm","disruptions"];
const actorStates=new Set(["enter","browse","looking","seekStock","queue","seekCashier","afterPay","checkBag","seekLost","waitStory","deliver","report","waitGift","toSeat","eating","argue","leaving"]);
const actorFlags=["paid","stockAsked","lossAsked","reported","giftAsked","calmed"];
const actorNums=["since","repathAt","talkedAt","searchAfter","queueAt","deadline","eatingAt","angryAt"];
const actorsFields=[...actorFlags,...actorNums,"state","basket","goal","face","walk","route","speed","x","z","id","clearance"];
export function captureShift(g){
 if(!g.storyMode||g.tutorial||g.activeStory?.phase!=="work"||!g.run||!["running","paused","inspecting"].includes(g.phase))return null;
 const r=g.run;
 return clone({version:1,store:g.stageIndex,variant:g.activeStory.variant,complexity:r.case.complexity,limit:r.limit,elapsed:r.elapsed,
  player:{x:g.player.x,z:g.player.z,face:g.player.face},pitch:g.cameraPitch,
  inventory:r.inventory,actors:r.actors,present:r.present,arrived:r.arrived,served:r.served,queue:r.queue,
  clues:r.clues,observed:r.observed,taken:r.taken,labelled:r.labelled,sign:r.sign,milestones:r.milestones,mess:r.mess,complaints:r.complaints,
  guestLeftAt:r.guestLeftAt,waterDrunk:r.waterDrunk,restroomUsed:r.restroomUsed,trashSource:r.trashSource??null,notes:r.tutorialNotes,recalled:r.recalled,
  ...Object.fromEntries([...booleans,...counts].map(k=>[k,r[k]]))});
}
export function usableSnapshot(s){
 if(!obj(s)||s.version!==1||!whole(s.store,0,5)||!whole(s.variant,0,2999)||![3,5].includes(s.complexity)||!finite(s.elapsed,0,119.9999999)||!isPoint(s.player)||!finite(s.player.face,-10,10)||!finite(s.pitch,-1.2,.7)||!obj(s.inventory)||!obj(s.actors))return false;
 const i=s.inventory;
 if(i.revenue!==undefined&&!whole(i.revenue))return false;
 if(!["drinks","snacks","boxes","gifts","money","nextDrop"].every(k=>whole(i[k]))||i.drinks>8||!item(i.hand)||!Array.isArray(i.dropped)||i.dropped.length>100||!i.dropped.every(d=>isPoint(d)&&typeof d.id==="string"&&/^drop-\d+$/.test(d.id)&&item(d.kind)&&d.kind!==null))return false;
 if(!booleans.every(k=>typeof s[k]==="boolean")||!counts.every(k=>whole(s[k])))return false;
 if(!["present","arrived","served","clues","observed","taken","labelled"].every(k=>obj(s[k])))return false;
 for(const key of ["present","arrived","served"])if(Object.keys(s[key]).some(k=>!actorIds.includes(k)||typeof s[key][k]!=="boolean"))return false;
 if(!Array.isArray(s.queue)||s.queue.length>6||s.queue.some(id=>!actorIds.includes(id)||!s.actors[id]))return false;
 if(Object.keys(s.actors).some(id=>!actorIds.includes(id)))return false;
 for(const [id,a] of Object.entries(s.actors)){
  if(!isPoint(a)||a.id!==id||!finite(a.speed,.1,20)||!finite(a.face,-10,10)||!finite(a.walk,-100000,100000)||!actorStates.has(a.state)||!finite(a.clearance,0,.8)||(!item(a.basket))||!Array.isArray(a.route)||a.route.length>200||!a.route.every(isPoint)||a.goal!=null&&!isPoint(a.goal))return false;
 }
 if(Object.entries(s.present).some(([id,value])=>value&&!s.actors[id]))return false;
 if(!Array.isArray(s.milestones)||s.milestones.length>100||!s.milestones.every(m=>obj(m)&&typeof m.type==="string"&&typeof m.text==="string"&&finite(m.time,0,120)))return false;
 if(!Array.isArray(s.mess)||s.mess.length>10||!s.mess.every(m=>isPoint(m)&&["trash","broken","opening","closing","pile"].includes(m.kind)&&typeof m.id==="string"&&typeof m.name==="string"&&finite(m.y,0,3)))return false;
 if(!Array.isArray(s.complaints)||s.complaints.length>30||!s.complaints.every(m=>obj(m)&&actorIds.includes(m.id)&&typeof m.name==="string"&&typeof m.text==="string"))return false;
 if(!Array.isArray(s.notes)||s.notes.length>100||s.notes.some(n=>typeof n!=="string"||n.length>500))return false;
 return true;
}
export function restoreShift(g,s){
 if(!usableSnapshot(s)||s.store!==g.stageIndex||s.variant!==g.activeStory.variant)return false;
 const r=g.run,p=g.player,c=caseFor(g.stage,s.complexity,s.variant,g.activeStory.caseClock?g.activeStory.clock:null),allowed=new Set(c.papers.map(p=>p.id));
 if(Object.keys(s.observed).some(k=>!allowed.has(k)||!obj(s.observed[k])||Object.entries(s.observed[k]).some(([side,v])=>!["code","mark"].includes(side)||c.papers.find(p=>p.id===k)[side]!==v)))return false;
 for(const key of ["taken","labelled"])if(Object.keys(s[key]).some(k=>!allowed.has(k)||typeof s[key][k]!=="boolean"))return false;
 if(Object.values(s.clues).some(v=>typeof v!=="string"||v.length>2000)||Object.keys(s.clues).some(k=>!["claim","notice","witness","route"].includes(k)))return false;
 if(c.kind==="sign"&&(!obj(s.sign)||!c.times.includes(s.sign.time)||!c.stops.includes(s.sign.stop)))return false;
 if(!finite(s.player.x,p.bounds.minX,p.bounds.maxX)||!finite(s.player.z,p.bounds.minZ,p.bounds.maxZ)||p.blocked(s.player.x,s.player.z,g.obstacles,p.clearance))return false;
 const i=new Inventory();
 for(const k of ["drinks","snacks","boxes","gifts","money","nextDrop","hand"])i[k]=s.inventory[k];
 i.revenue=s.inventory.revenue??Math.max(0,i.money-s.delivered*500-s.cleaned*300-s.calm*300);
 i.dropped=clone(s.inventory.dropped);
 const actors={};
 for(const [id,a] of Object.entries(s.actors)){
  const actor=new Player(a.x,a.z,a.speed);
  for(const k of actorsFields)if(Object.hasOwn(a,k))actor[k]=clone(a[k]); 
  if(id==="guest"&&Number.isFinite(actor.deadline))actor.deadline+=Math.max(0,r.limit-(s.limit??45));
  if(a.state==="leaving")actor.bounds={...actor.bounds,maxZ:7.1};
  actors[id]=actor;
 }
 const fields=["present","arrived","served","queue","clues","observed","taken","labelled","milestones","mess","complaints",...booleans,...counts];
 for(const k of fields)r[k]=clone(s[k]);
 r.trashSource=obj(s.trashSource)&&typeof s.trashSource.id==="string"&&typeof s.trashSource.name==="string"?clone(s.trashSource):null;r.waterDrunk=whole(s.waterDrunk)?s.waterDrunk:0;r.restroomUsed=whole(s.restroomUsed)?s.restroomUsed:0;r.case=c;r.inventory=i;r.actors=actors;r.elapsed=s.elapsed;r.sign=c.kind==="sign"?clone(s.sign):null;r.tutorialNotes=clone(s.notes);
 if(finite(s.guestLeftAt,0,120))r.guestLeftAt=s.guestLeftAt;
 if(obj(s.recalled))r.recalled=Object.fromEntries(Object.entries(s.recalled).filter(([k,v])=>actorIds.includes(k)&&v===true));
 p.x=s.player.x;p.z=s.player.z;p.face=s.player.face;g.cameraPitch=s.pitch;g.pending=null;g.inspection=null;g.phase="running";return true;
}
