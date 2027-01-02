// Walkable community interiors. These are fictional in-game services, not real advice.
import {LANDMARKS,recharge,energyOf} from "./town.js?v=28";
import {Mesh} from "../mesh.js?v=28";
export const FACILITY_BOUNDS={minX:-5.8,maxX:5.8,minZ:-4.2,maxZ:4.9};
export const FACILITY_EXIT={id:"facility-exit",name:"출입구 · 마을로 돌아가기",x:0,z:4.5,y:1.5};
export const FACILITY_DATA={
 "town-hospital":{title:"나비길 병원",description:"안내 데스크에서 아파트에 전달할 안내 봉투를 받아요. 휴게실에서 체력도 회복할 수 있어요.",color:"#b7d1d5",points:[{id:"facility-desk",name:"병원 안내 데스크",x:-3,z:-.5,y:1.4},{id:"facility-rest",name:"회복실",x:3,z:-.5,y:1.4}]},
 "town-apartment":{title:"하늘빛 아파트 · 관리실",description:"병원에서 가져온 안내 봉투를 전달하고, 주택가에 전달할 작은 택배를 받아요.",color:"#c5c7e2",points:[{id:"facility-desk",name:"아파트 관리실",x:-3,z:-.5,y:1.4},{id:"facility-parcel",name:"택배 보관함",x:3,z:-.5,y:1.4}]},
 "town-house":{title:"나비길 주택 · 주민의 집",description:"택배를 전달하고 이웃과 이야기해요. 식탁에서 간단한 간식으로 체력을 회복할 수 있어요.",color:"#dfbea2",points:[{id:"facility-desk",name:"집주인",x:-3,z:-.5,y:1.4},{id:"facility-rest",name:"식탁 · 간식",x:3,z:-.5,y:1.4}]}
};
const box=(x,z,w,d,height)=>({x,z,w,d,height,type:"furniture"});
export const FACILITY_OBSTACLES=[box(-3,-2.2,3.2,1.2,1.05),box(3,-2.2,3.1,1.2,.85),box(-5.5,0,.35,7,2.9),box(5.5,0,.35,7,2.9),box(0,-4,11.5,.25,2.9),box(-3.45,4.0,4.2,.24,2.9),box(3.45,4.0,4.2,.24,2.9)];
export const newTownProgress=()=>({errand:0,houseMeal:false});
export function decodeTown(v){return {errand:Number.isInteger(v?.errand)&&v.errand>=0&&v.errand<=4?v.errand:0,houseMeal:v?.houseMeal===true};}
export function facilityPoints(id){return [...(FACILITY_DATA[id]?.points||[]),FACILITY_EXIT];}
export function facilityHint(g,id){
 const k=g.facility?.id,t=g.activeStory?.town||newTownProgress();
 if(id==="facility-exit")return "E · 마을로 돌아가기";
 if(id==="facility-rest")return k==="town-hospital"?"회복 서비스 · 400원 / 체력 +60":t.houseMeal?"오늘 간식은 이미 먹었어요":"주민이 내어준 간식 · 체력 +35";
 if(id==="facility-parcel")return t.errand===2?"주택가 택배 받기":t.errand>=3?"택배 인수 완료":"안내 봉투를 먼저 전달하세요";
 if(k==="town-hospital")return t.errand===0?"아파트 안내 봉투 받기":"안내 봉투 업무 진행 중";
 if(k==="town-apartment")return t.errand===1?"봉투 전달 · 사례금 600원":"병원 안내 봉투 필요";
 return t.errand===3?"택배 전달 · 사례금 600원":t.errand===4?"택배 전달 완료":"아파트 택배 필요";
}
export function facilityAction(g,id){
 const a=g.activeStory,k=g.facility?.id;if(!a||!FACILITY_DATA[k])return false;
 if(id==="facility-exit")return g.exitFacility();
 const t=a.town??=newTownProgress();let message="";
 if(id==="facility-rest"&&k==="town-hospital"){
  if(energyOf(g)>=100)message="체력이 충분해요. 비용이 차감되지 않았어요.";
  else if(a.wallet<400)message="회복 서비스에 400원이 필요해요.";
  else{a.wallet-=400;recharge(g,60);message="편안하게 쉬었어요. 체력 "+Math.round(energyOf(g))+"% · 400원 사용";}
 }else if(id==="facility-rest"&&k==="town-house"){
  if(t.houseMeal)message="오늘의 간식은 이미 먹었어요.";
  else{t.houseMeal=true;recharge(g,35);message="이웃이 준 간식을 먹었어요. 체력 "+Math.round(energyOf(g))+"%";}
 }else if(id==="facility-desk"&&k==="town-hospital"){
  if(t.errand===0){t.errand=1;message="아파트 관리실에 이 안내 봉투를 전해 주세요.";}else message="안내 봉투를 부탁했어요. 아파트 관리실에 들러 주세요.";
 }else if(id==="facility-desk"&&k==="town-apartment"){
  if(t.errand===1){t.errand=2;a.wallet+=600;message="봉투 잘 받았어요! 사례금 600원. 오른쪽 보관함에서 주택가 택배도 받아 주세요.";}
  else message=t.errand===0?"병원 안내 데스크에서 봉투를 받아 오세요.":"안내 봉투 전달 완료. 오른쪽 택배 보관함을 확인하세요.";
 }else if(id==="facility-parcel"&&k==="town-apartment"){
  if(t.errand===2){t.errand=3;message="주택가 주민에게 택배를 부탁해요.";}else message=t.errand>=3?"택배는 이미 인수했어요.":"먼저 관리실에 안내 봉투를 전달하세요.";
 }else if(id==="facility-desk"&&k==="town-house"){
  if(t.errand===3){t.errand=4;a.wallet+=600;message="택배 고마워요! 사례금 600원. 오른쪽 식탁에서 간식도 드세요.";}
  else message=t.errand===4?"다시 와 줘서 고마워요.":"아파트 관리실의 택배가 도착하기를 기다려요.";
 }else return false;
 g.announce(message);g.facility.message=message;g.emitSound("pickup");g.save();return true;
}
export function townTask(g){const n=g.activeStory?.town?.errand||0;return ["병원에서 주민의 안내 봉투 받기","아파트 관리실에 안내 봉투 전달","아파트 택배 보관함에서 택배 받기","주택가에 택배 전달","동네 심부름 모두 완료"][n];}
export function facilityMesh(id){
 const d=FACILITY_DATA[id],m=new Mesh();m.lightMode="indoor";
 m.box(0,-.11,0,12,.20,9.2,"#dfd7cb");
 for(let x=-5;x<=5;x++)m.box(x,.002,0,.018,.012,8.8,"#c3bcae");
 for(let z=-4;z<=4;z++)m.box(0,.003,z,11.8,.012,.018,"#c3bcae");
 for(const x of [-5.8,5.8])m.box(x,1.52,0,.22,3.04,8.9,d.color);
 m.box(0,1.52,-4.35,11.8,3.04,.22,d.color);
 for(const x of [-3.6,3.6])m.box(x,1.52,4.2,4.55,3.04,.22,d.color);
 m.box(0,3.03,4.2,2.6,.2,.22,d.color);m.box(0,.045,4.08,2.5,.07,.8,"#677e86");
 // Reception desk and seated service area.
 m.box(-3,.52,-2.2,3.2,1.04,1.2,"#94866f");m.box(-3,1.07,-2.2,3.34,.10,1.28,"#f4ebd6");
 m.box(-3.65,1.30,-2.32,.48,.40,.12,"#465b6d");m.box(-3.65,1.11,-2.32,.11,.10,.2,"#465b6d");
 m.box(-2.25,1.15,-2.03,.36,.04,.28,"#fbf3dd");
 if(id==="town-hospital"){
  m.box(3,.46,-2.2,3.0,.65,1.2,"#8fabae");m.box(3,.85,-2.2,2.9,.13,1.12,"#e8f0eb");m.box(4.1,.98,-2.2,.6,.16,.77,"#f6f4f0");
  m.box(0,2.45,-4.20,.27,.92,.04,"#cf6e69");m.box(0,2.45,-4.19,.92,.27,.04,"#cf6e69");
 }else if(id==="town-apartment"){
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){const x=2+i,y=.42+j*.66;m.box(x,y,-2.3,.82,.61,1.05,"#909eb5");m.box(x+.23,y,-1.75,.05,.08,.03,"#efcf91");}
  m.box(3,.86,-2.2,3.1,.10,1.2,"#586982");
 }else{
  m.box(3,.78,-2.2,3.1,.12,1.2,"#a97954");for(const x of [1.65,4.35])m.box(x,.38,-2.2,.16,.76,.17,"#785d48");
  m.box(3,.88,-2.2,.44,.04,.4,"#e6ddca");m.sphere(3,1,-2.2,.17,.09,.12,"#d99d60",10,5);
  m.box(-.2,1.82,-4.1,1.3,.86,.06,"#6e8799");
 }
 for(const x of [-3,3]){m.box(x,2.3,-4.18,2.05,1.2,.08,"#829faf");m.box(x,2.3,-4.11,.07,1.2,.075,"#e6e1d4");}
 for(const x of [-4.8,4.8]){m.cylinder(x,.22,-3.6,.32,.23,.44,"#aa876e");m.sphere(x,.90,-3.6,.45,.65,.38,"#789a79",10,6);}
 return m;
}
