import {newTownProgress,decodeTown} from "./facilities.js?v=28";
import {applyIncome,balance,grossSales} from "./economy.js?v=28";
import {decodeEncounter,finalizeStreet} from "./street-events.js?v=28";
import {START_CLOCK,WORK_RATE,nextOpening,penaltyFor,scheduleLabel} from "./clock.js?v=28";
import {usableSnapshot} from "./story-checkpoint.js?v=28";
// A single continuing story, separate from per-shift measurements and practice.
import {STORY_STORES} from "../stages/story-stores.js?v=28";
export const PEOPLE=[
 {id:"yuna",name:"유나",role:"첫 출근",description:"낯선 밤, 새로운 인연을 만난다.",start:0,color:"#80aa8b",hair:"#59453f"},
 {id:"dohyun",name:"도현",role:"경력직",description:"익숙한 손님들 사이에서 뜻밖의 일을 마주한다.",start:1,color:"#8b9ec2",hair:"#353d4e"},
 {id:"seorin",name:"서린",role:"심야 근무",description:"새벽 배달이 끝나는 곳에서 이야기가 시작된다.",start:2,color:"#b09abf",hair:"#55444e"},
 {id:"jun",name:"준",role:"비가 그친 뒤",description:"잊혀진 골목을 다시 찾아간다.",start:4,color:"#c69b72",hair:"#4d403a",secret:true}
];
export const ENDINGS={
 dawn:{title:"비가 그친 새벽",text:"작은 친절들이 이어져 손님들에게 새로운 아침이 찾아왔다."},
 crossroads:{title:"엇갈린 약속",text:"모든 약속을 지키지는 못했지만, 누군가는 당신 덕분에 다시 시작할 수 있었다."},
 neighbour:{title:"낯선 이의 우산",text:"서로 무관해 보였던 손님들이 한 골목에서 만나고, 또 다른 인연을 만들었다."},
 quiet:{title:"평범한 퇴근길",text:"그날 밤은 조용히 지나갔다. 알아차리지 못한 사건들은 다른 미래로 흘러갔다."},
 return:{title:"다시 만난 사람들",text:"이전 근무에서 도왔던 사람들의 발걸음이 이어져 다른 편의점의 미래도 달라졌다."},
 midnight:{title:"시간 너머의 약속",text:"오래된 영수증이 가리킨 골목에서 잊혔던 약속을 되찾았다.",secret:true}
};
export const SECRETS={
 store:{title:"불이 켜진 마지막 골목",text:"오래된 영수증을 따라 평소에는 보이지 않던 편의점을 찾았다."},
 midnight:{title:"시간 너머의 약속",text:"숨겨진 편의점의 사건을 해결하고 새로운 미래를 만났다."},
 jun:{title:"준의 이야기",text:"밤길을 걸었던 배달원의 관점으로 새로운 이야기를 시작할 수 있게 되었다."}
};
export const personBy=id=>PEOPLE.find(p=>p.id===id);
export const newStory=()=>({active:null,endings:[],secrets:[]});
export const availablePeople=story=>PEOPLE.filter(p=>!p.secret||story.secrets.includes("jun"));
export const beginStory=id=>({character:id,store:personBy(id).start,path:[],next:[],receipt:false,phase:"work",variant:null,clock:START_CLOCK[id],caseClock:true,wallet:0,energy:100,town:newTownProgress(),facilityVisit:null,street:null,streetPosition:null});
export const findSecret=(story,id)=>{if(SECRETS[id]&&!story.secrets.includes(id))story.secrets.push(id);};
export function shiftOutcome(g){
 const r=g.run;
 return {store:g.stageIndex,resolved:!!r.returned,helped:!!r.gifted,guestPaid:!!r.served.guest,
  sales:Object.values(r.served).filter(Boolean).length,restocked:r.restocked,delivered:r.delivered,cleaned:r.cleaned,calm:r.calm,disruptions:r.disruptions,
  revenue:grossSales(r),elapsed:r.elapsed,reason:r.result.reason,chain:r.result.chain.map(e=>({time:e.time,text:e.text})),score:r.result.score};
}
const untouched=o=>!o.resolved&&!o.helped&&!o.sales&&!o.restocked&&!o.delivered&&!o.cleaned&&!o.calm;
const uniq=a=>[...new Set(a)];
const ROUTES=[[1,2,3,4],[4,3,2,0],[4,1,3,0],[2,4,0,1],[0,2,1,3]];
export function workMessages(active,stores){
 const o=active?.path.at(-1);if(!o)return [];
 const b=ROUTES[o.store]||[];
 return active.next.map(i=>{
  const destination=stores[i].store, hours=scheduleLabel(i);
  let from="나비길 구인 게시판",message=destination+"에서 단기 근무자를 찾습니다. 매장 문 앞 공고를 확인해 주세요.";
  if(i===5){from="낡은 영수증";message="나비길 끝의 심야점. 자정 이후에 찾아오세요. 잠깐의 도움이 필요합니다.";}
  else if(i===b[0]&&o.resolved){from=stores[o.store].guest.name;message="아까 정말 고마웠어요. "+destination+" 사장님도 직원을 찾고 계신대요. 들러 보세요!";}
  else if(i===b[1]&&o.helped){from=stores[o.store].finder.name;message="덕분에 배송 잘 마쳤어요. "+destination+"에 사람이 필요하다고 하네요. 제 이름을 말해 주세요.";}
  else if(i===b[2]&&(o.restocked||o.delivered||o.cleaned||o.calm)){from=destination+" 점장";message="업무 지원 부탁드립니다. 근무하실 수 있으면 매장으로 와 주세요.";}
  return {from,message,hours};
 });
}
export function nextChoices(active){
 const o=active.path.at(-1);if(!o)return [];
 if(active.path.length===2&&active.path.every(untouched))return active.receipt?[5]:[];
 const visited=new Set(active.path.map(p=>p.store)),options=[];
 const add=i=>{if(!visited.has(i)&&!options.includes(i))options.push(i);};
 // A receipt is only meaningful after a second act of help, not a menu unlock.
 if(active.receipt&&active.path.length>=2&&active.path.some(p=>p.resolved)&&o.helped)add(5);
 const branches=ROUTES[o.store]||[];
 if(o.resolved)add(branches[0]);if(o.helped)add(branches[1]);
 if(o.restocked||o.delivered||o.cleaned||o.calm)add(branches[2]);
 if(!options.length)add(branches[3]);
 if(!options.length&&o.store!==5)for(const i of branches)add(i);
 return options.filter(i=>Number.isInteger(i)&&i>=0&&i<STORY_STORES.length).slice(0,3);
}
export function finishShift(story,o){
 const a=story.active;
 if(!a||a.phase!=="work"||a.store!==o.store)return null;
 o.penalty=penaltyFor(o);a.clock=(a.clock??START_CLOCK[a.character])+(Number.isFinite(o.elapsed)?o.elapsed:120)*WORK_RATE+o.penalty.delay;
 applyIncome(a,o);a.path.push(o);a.snapshot=null;
 const p=a.path,dead=p.length>=2&&p.slice(-2).every(untouched);
 const options=nextChoices(a);
 if(dead&&!options.length){a.phase="dead";a.next=[];return {dead:true};}
 // A regular route lasts three shifts, except a discovered special destination
 // can be visited for a fourth. The hidden store itself closes the story.
 if(o.store===5||p.length>=4||p.length>=3&&!options.includes(5)||!options.length){
  const solved=p.filter(x=>x.resolved).length,helps=p.filter(x=>x.helped).length;
  const key=o.store===5&&o.resolved?"midnight":activeCross(a)&&solved>=2?"return":solved===p.length&&helps>=2?"dawn":helps>=2?"neighbour":solved?"crossroads":"quiet";
  const e={key,character:a.character,path:p.map(x=>({...x})),receipt:a.receipt,wallet:a.wallet};
  const fingerprint=JSON.stringify([key,a.character,p.map(x=>[x.store,x.resolved,x.helped,x.guestPaid])]);
  const old=story.endings.findIndex(e=>e.fingerprint===fingerprint);
  if(old>=0)story.endings.splice(old,1);
  story.endings.unshift({...e,fingerprint});story.endings=story.endings.slice(0,100);
  if(key==="midnight"){findSecret(story,"midnight");findSecret(story,"jun");}
  a.phase="ending";a.next=[];a.ending=fingerprint;
  return {ending:e};
 }
 a.phase="travel";a.next=options;return {next:options};
}
function activeCross(a){return a.path.some(p=>p.helped&&p.store!==personBy(a.character).start&&PEOPLE.some(x=>x.id!==a.character&&x.start===p.store))&&a.path.length>=3;}
export function arrive(story,i){
 const a=story.active;if(!a||a.phase!=="travel"||!a.next.includes(i))return false;
 finalizeStreet(a);a.facilityVisit=null;a.store=i;a.phase="work";a.caseClock=true;a.next=[];a.variant=null;a.snapshot=null;
 if(i===5)findSecret(story,"store");return true;
}
// Explicit validation keeps malformed saved story data away from routing code.
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const cleanText=(x,max=300)=>typeof x==="string"?x.slice(0,max):"";
const cleanOutcome=o=>{
 if(!o||!integer(o.store,0,5))return null;
 const n=k=>integer(o[k],0,1000000)?o[k]:0;
 return {store:o.store,resolved:o.resolved===true,helped:o.helped===true,guestPaid:o.guestPaid===true,sales:n("sales"),restocked:n("restocked"),delivered:n("delivered"),cleaned:n("cleaned"),calm:n("calm"),disruptions:n("disruptions"),elapsed:Number.isFinite(o.elapsed)&&o.elapsed>=0&&o.elapsed<=120?o.elapsed:120,penalty:penaltyFor(o),score:n("score"),revenue:n("revenue"),wage:n("wage"),salesTargetMet:o.salesTargetMet===true,streetKind:integer(o.streetKind,0,2)?o.streetKind:null,streetHelp:o.streetHelp===true,streetPack:o.streetPack===true,reason:cleanText(o.reason),chain:Array.isArray(o.chain)?o.chain.slice(0,30).filter(e=>e&&integer(e.time,0,120)&&typeof e.text==="string").map(e=>({time:e.time,text:cleanText(e.text)})):[]};
};
export function decodeStory(v){
 const out=newStory();if(!v||typeof v!=="object")return out;
 out.secrets=Array.isArray(v.secrets)?uniq(v.secrets.filter(k=>Object.hasOwn(SECRETS,k))):[];
 const canUse=id=>availablePeople(out).some(p=>p.id===id);
 if(Array.isArray(v.endings))for(const e of v.endings.slice(0,100)){
  if(!e||!Object.hasOwn(ENDINGS,e.key)||!personBy(e.character)||!Array.isArray(e.path))continue;
  const path=e.path.map(cleanOutcome);if(path.length<1||path.length>4||path.some(x=>!x))continue;
  const fingerprint=JSON.stringify([e.key,e.character,path.map(x=>[x.store,x.resolved,x.helped,x.guestPaid])]);
  out.endings.push({key:e.key,character:e.character,path,receipt:e.receipt===true,wallet:balance(e.wallet),fingerprint});
 }
 const a=v.active;if(!a||!canUse(a.character)||!integer(a.store,0,5)||!["work","travel","ending","dead"].includes(a.phase)||!Array.isArray(a.path)||a.path.length>4)return out;
 const path=a.path.map(cleanOutcome);if(path.some(p=>!p)||new Set(path.map(p=>p.store)).size!==path.length)return out;
 if(a.phase==="work"&&path.some(p=>p.store===a.store)||a.phase!=="work"&&path.at(-1)?.store!==a.store)return out;
 const active={character:a.character,store:a.store,path,phase:a.phase,receipt:a.receipt===true,variant:integer(a.variant,0,2999)?a.variant:null,next:[],clock:Number.isFinite(a.clock)&&a.clock>=0&&a.clock<=1e8?a.clock:nextOpening(a.store,START_CLOCK[a.character]+path.length*180),caseClock:a.caseClock===true,wallet:balance(a.wallet),energy:Number.isFinite(a.energy)?Math.max(0,Math.min(100,a.energy)):100,town:decodeTown(a.town),facilityVisit:null,street:decodeEncounter(a.street),streetPosition:null};
 if(a.phase==="travel"&&a.streetPosition&&Number.isFinite(a.streetPosition.x)&&Number.isFinite(a.streetPosition.z)&&Number.isFinite(a.streetPosition.face))active.streetPosition={x:a.streetPosition.x,z:a.streetPosition.z,face:a.streetPosition.face};
 if(a.phase==="travel"&&a.facilityVisit&&["town-hospital","town-apartment","town-house"].includes(a.facilityVisit.id)){
  const v=a.facilityVisit,p=v.position;
  if(p&&Number.isFinite(p.x)&&Math.abs(p.x)<=5.8&&Number.isFinite(p.z)&&p.z>=-4.2&&p.z<=4.9&&Number.isFinite(p.face))active.facilityVisit={id:v.id,position:{x:p.x,z:p.z,face:p.face},message:cleanText(v.message)};
 }
 if(a.phase==="travel"){active.next=nextChoices(active);if(!active.next.length)return out;}
 if(a.phase==="ending"){if(!out.endings.some(e=>e.fingerprint===a.ending))return out;active.ending=a.ending;}
 if(a.phase==="work"&&usableSnapshot(a.snapshot)&&a.snapshot.store===a.store&&a.snapshot.variant===active.variant)active.snapshot=a.snapshot;
 out.active=active;return out;
}
