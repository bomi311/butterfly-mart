// The practice story stays fixed. Live cases vary while remaining logically solvable.
const BASE=[
 {kind:"document",name:"오디션 참가 확인서",object:"서류",noticeTitle:"심야 오디션 접수표",field:"예약 시간",codeLabel:"접수 번호",markLabel:"확인 도장",color:"#759fc8",objective:"분실 확인서를 찾아 돌려주기",solved:"확인서를 주인에게 전달함"},
 {kind:"parcel",name:"생일 케이크 예약 상자",object:"상자",noticeTitle:"예약 상품 픽업표",field:"픽업 예약",codeLabel:"주문 번호",markLabel:"내용물 태그",color:"#e0bf6b",needsWitness:true,objective:"주문을 확인하고 잘못 붙은 배송 라벨 수정",solved:"새 라벨을 붙여 예약 상품 전달함"}
];
const DOCUMENTS=[
 {rows:[["00:10","A-02"],["00:20","A-07"],["00:30","B-04"]],requested:"00:20",mark:"별",other:"달",wrongCode:"B-04"},
 {rows:[["00:15","C-11"],["00:25","D-03"],["00:35","D-08"]],requested:"00:15",mark:"물결",other:"꽃",wrongCode:"D-08"},
 {rows:[["23:55","E-09"],["00:05","F-12"],["00:25","F-18"]],requested:"00:25",mark:"꽃",other:"별",wrongCode:"F-12"}
];
const PARCELS=[
 {rows:[["23:40","K-06"],["23:50","K-12"],["00:00","K-15"]],requested:"23:50",mark:"딸기",other:"초코",wrongCode:"K-15"},
 {rows:[["23:35","M-04"],["23:45","M-09"],["23:55","N-22"]],requested:"23:45",mark:"초코",other:"바닐라",wrongCode:"M-04"},
 {rows:[["00:05","P-03"],["00:15","P-19"],["00:25","R-02"]],requested:"00:05",mark:"바닐라",other:"딸기",wrongCode:"R-02"}
];
const SHUTTLES=[
 {destination:"바다 전시",mode:"임시",initial:{time:"00:20",stop:"정문 A"},correct:{time:"00:10",stop:"후문 C"},routes:[["바다 전시","정상","00:20","정문 A"],["바다 전시","임시","00:10","후문 C"],["도시 전시","임시","00:15","측문 B"]]},
 {destination:"도시 전시",mode:"정상",initial:{time:"00:15",stop:"측문 B"},correct:{time:"00:20",stop:"정문 A"},routes:[["도시 전시","임시","00:15","측문 B"],["바다 전시","정상","00:10","후문 C"],["도시 전시","정상","00:20","정문 A"]]},
 {destination:"숲 전시",mode:"임시",initial:{time:"00:10",stop:"후문 C"},correct:{time:"00:15",stop:"측문 B"},routes:[["숲 전시","정상","00:10","후문 C"],["숲 전시","임시","00:15","측문 B"],["바다 전시","임시","00:20","정문 A"]]}
];
export const isPaper=id=>typeof id==="string"&&/^paper-[a-e]$/.test(id);
export const paperLabel=(id,stage)=>((stage?.template??stage?.id)===2?"상자 ":"서류 ")+id.slice(-1).toUpperCase();
export const markSymbol=mark=>({"별":"★","달":"☾","물결":"≈","꽃":"✿","딸기":"🍓","초코":"🍫","바닐라":"🍰"})[String(mark).split(" · ")[0]]||"";
function rawCaseFor(stage,complexity=3,variant=0){
 const hard=complexity===5,v=((variant%3)+3)%3;
 if((stage.template??stage.id)===3){
  const a=SHUTTLES[v],routes=a.routes.map(row=>[...row]);
  if(hard)routes.push([a.destination,a.mode,"00:25","북문 D"],["야경 전시",a.mode,"00:15","측문 B"]);
  // Extra row has the same destination and mode but is cancelled.
  const statuses=routes.map((_,i)=>hard&&i===3?"운행 취소":"운행 확정");
  return {kind:"sign",name:"심야 셔틀 운행 안내판",object:"안내판",noticeTitle:"셔틀 출발 안내판",needsWitness:true,
   times:hard?["00:10","00:15","00:20","00:25"]:["00:10","00:15","00:20"],stops:hard?["정문 A","측문 B","후문 C","북문 D"]:["정문 A","측문 B","후문 C"],
   ...a,routes:hard?routes.map((row,i)=>[...row,statuses[i]]):routes,papers:[],complexity,variant:v,
   guestLine:v===0&&!hard?stage.guest.line:a.destination+" 셔틀을 타야 해요. 창문 안내판의 "+a.initial.time+" "+a.initial.stop+"가 맞을까요?",
   finderLine:v===0&&!hard?stage.finder.line:"오늘은 "+(a.mode==="임시"?"공사 때문에 임시편":"정상 운행편")+"이에요. 공식 배차표에서 "+(hard?"운행이 취소되지 않은 편인지도 ":"목적지도 ")+"확인해 주세요.",
   objective:"잘못된 셔틀 안내를 고치고 손님에게 알리기",solved:"셔틀 안내를 수정하고 손님에게 알림"};
 }
 const a=((stage.template??stage.id)===1?DOCUMENTS:PARCELS)[v],c={...BASE[(stage.template??stage.id)-1],...a,variant:v,complexity};
 const doc=(stage.template??stage.id)===1,code=a.rows.find(row=>row[0]===a.requested)[1];
 const seal=doc?"원본":"픽업 승인",otherSeal=doc?"사본":"픽업 취소";
 const correctMark=hard?a.mark+" · "+seal:a.mark;
 const wrongMark=hard?a.other+" · "+seal:a.other;
 let variants=[{code,mark:wrongMark},{code:a.wrongCode,mark:correctMark},{code,mark:correctMark}];
 if(doc===false)variants=[variants[2],variants[0],variants[1]];
 if(hard){
   const match=variants.find(p=>p.code===code&&p.mark===correctMark);
   const wrong=variants.filter(p=>p!==match);
   variants=[{code,mark:a.mark+" · "+otherSeal},...wrong,{code:a.wrongCode,mark:a.other+" · "+otherSeal},match];
 }
 // Different correct position each timeline; no fixed letter solution.
 const shift=hard?v*2:v;variants=variants.slice(shift).concat(variants.slice(0,shift));
 const extra=stage.id===4?{name:"디저트 예약 상자",noticeTitle:"디저트 픽업 예약표",objectName:"예약 디저트"}:stage.id===5?{name:"촬영 참가 확인서",noticeTitle:"심야 촬영 접수표"}:{};
 return {...c,...extra,code,mark:correctMark,needsWitness:hard||c.needsWitness,
  guestLine:stage.id===4?a.requested+"에 디저트를 예약했어요. 주문 라벨이 바뀌었어요. 어떤 맛인지는 배달 기사님이 아세요.":stage.id===5?"촬영 확인서를 잃어버렸어요. "+a.requested+" 예약에 "+a.mark+" 도장이 있었어요.":v===0&&!hard?stage.guest.line:doc?"오디션 확인서를 잃어버렸어요. "+a.requested+" 예약에 "+a.mark+" 도장이었어요. 접수 번호는 기억이 안 나요.":a.requested+"에 픽업하는 생일 케이크를 예약했어요. 라벨이 바뀌었어요. 맛은 친구가 주문해서 모르겠어요.",
  finderLine:stage.id===4?"디저트는 "+a.mark+" 맛이에요. "+(hard?"픽업 승인 태그도 확인하세요. ":"")+"예약표의 번호와 상자를 비교한 뒤 새 라벨을 발급하세요.":stage.id===5?"촬영 서류가 보관대에 있어요. "+(hard?"원본 확인서여야 해요. ":"")+"창문 접수표에서 번호를 확인하세요.":v===0&&!hard?stage.finder.line:doc?"분실 서류가 보관대에 있어요. "+(hard?"반드시 사본이 아닌 원본 확인서여야 해요. ":"")+"창문 접수표로 번호를 확인하세요.":"케이크는 "+a.mark+" 맛이에요. "+(hard?"픽업 취소 태그가 아니라 픽업 승인 태그인지도 확인하세요. ":"")+"창문 예약표로 번호를 확인해 새 라벨을 발급해 주세요.",
  papers:variants.map((p,i)=>({...p,id:"paper-"+"abcde"[i],label:c.object+" "+"ABCDE"[i]}))};
}
export function caseFor(stage,complexity=3,variant=0,clock=null){
 const c=rawCaseFor(stage,complexity,variant);
 if(!Number.isFinite(clock))return c;
 const shift=(Math.floor(clock/60)+2)*60;
 const change=v=>typeof v==="string"?v.replace(/\b(\d{2}):(\d{2})\b/g,(_,h,m)=>{
  const t=(Number(h)*60+Number(m)+shift)%1440;return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");
 }):Array.isArray(v)?v.map(change):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,change(x)])):v;
 return change(c);
}
export function paperMatches(c,p){return !!p&&p.code===c.code&&p.mark===c.mark;}
export const noticeText=c=>c.kind==="sign"?"기존 셔틀 안내판 · "+c.initial.time+" / "+c.initial.stop:c.noticeTitle+" · "+c.rows.map(([a,b])=>a+" → "+b).join(" / ");
export const routeText=c=>"공식 배차표 · "+c.routes.map(row=>row.join(" / ")).join(" | ");
export const evidenceName=r=>r.case.kind==="sign"?"공식 배차표":(r.case.kind==="parcel"?(r.case.objectName||"예약 케이크"):r.case.object)+" "+r.case.papers.filter(p=>!r.taken[p.id]).length+(r.case.kind==="parcel"?"개":"장");
export const evidenceAvailable=r=>!!r?.foundAvailable&&(r.case.kind==="sign"||r.case.papers.some(p=>!r.taken[p.id]));
