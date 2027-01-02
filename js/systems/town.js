// Peripheral destinations, pedestrian sidewalks, energy, and retail visits.
// All coordinates are located within the original playable neighbourhood.
export const LANDMARKS=[
 {id:"town-hospital",name:"나비길 병원",short:"병원",x:-30,z:23.8,bx:-30,bz:27.2,w:13,h:5.0,color:"#e5e7e6",kind:"clinic",recover:40},
 {id:"town-apartment",name:"하늘빛 아파트",short:"아파트",x:-4,z:23.8,bx:-4,bz:27.5,w:14,h:9.5,color:"#aab7cb",kind:"apartment",recover:30},
 {id:"town-house",name:"나비길 주택가",short:"주택가",x:23,z:23.8,bx:23,bz:27.1,w:11,h:4.1,color:"#dbc1a2",kind:"house",recover:30}
];
export const clampEnergy=n=>Number.isFinite(n)?Math.max(0,Math.min(100,n)):100;
export const energyOf=g=>clampEnergy(g.activeStory?.energy);
export function recharge(g,amount){if(g.activeStory)g.activeStory.energy=clampEnergy(energyOf(g)+amount);}
export const VISIT_PRICES={drink:500,snack:350};
export function pedestrians(g){
 const t=g.worldClock*.28;
 return Array.from({length:6},(_,i)=>{
  const from=[-39,-23,2,18,-20,1][i],length=[8,9,7,8,9,12][i],z=[-6.15,-6.15,-6.15,-6.15,18.35,18.35][i];
  const p=((t+i*3.13)%(length*2)+length*2)%(length*2),forward=p<length;
  return {id:"town-person-"+i,name:["산책 중인 주민","퇴근길 직장인","동네 학생","이웃 주민","야간 근무자","장 보러 가는 주민"][i],x:from+(forward?p:length*2-p),z,y:2.02,face:forward?Math.PI/2:-Math.PI/2,walk:t*3,streetActor:true,color:["#ca986d","#7889b1","#b5a8c9","#91b6a4","#ba7f83","#b9a575"][i]};
 });
}
export function townPoints(g){
 if(!g.storyMode||g.scene!=="street")return [];
 return [...LANDMARKS.flatMap(p=>[{...p,y:1.4},{id:"enter-"+p.id,name:p.short+" 출입구",x:p.x+2.3,z:23.1,y:1.5}]),...pedestrians(g)];
}
export function townHint(g,id){
 if(id?.startsWith("enter-town-"))return "건물 안으로 들어가기";
 if(id?.startsWith("town-person-"))return "인사하기";
 if(LANDMARKS.some(p=>p.id===id))return "벤치에서 쉬기 · 체력 회복";
 if(id?.startsWith("visit-"))return "손님으로 들어가기";
 return null;
}
export function townInteract(g,id){
 if(id?.startsWith("enter-town-"))return g.enterFacility(id.slice(6));
 const p=LANDMARKS.find(p=>p.id===id);
 if(p){recharge(g,p.recover);g.announce(p.short+" 앞에서 휴식 · 체력 "+Math.round(energyOf(g))+"%");g.save();return true;}
 if(id?.startsWith("town-person-")&&pedestrians(g).some(p=>p.id===id)){g.announce("안녕하세요! 오늘도 좋은 하루 보내세요.");return true;}
 return false;
}
