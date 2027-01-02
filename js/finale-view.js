import {campaignSummary} from "./systems/campaign.js?v=8.10";
import {STAGES} from "./stages/index.js?v=8.10";
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
const FUTURES=[
 ["민아의 첫 무대","오디션 확인서를 되찾은 민아는 마지막 버스를 탔다.","준도 우산을 쓰고 함께 정류장에 도착했다."],
 ["수아의 생일","뒤바뀐 케이크가 제 주인을 찾아 생일 파티가 열렸다.","도윤은 따뜻한 손으로 마지막 배송을 마쳤다."],
 ["하린의 새벽","하린은 바뀐 정류장에서 셔틀을 타고 전시회로 떠났다.","시우도 따뜻한 차를 마시고 무사히 일을 마쳤다."]
];
export class FinaleView{
 constructor(game,onRender){
  this.g=game;this.onRender=onRender;this.opened=false;this.seen=-1;this.signature="";
  $("finale-open").onclick=()=>{this.open();onRender();};
  $("finale-close").onclick=()=>{this.opened=false;onRender();};
  $("finale-replay").onclick=()=>{
   const summary=campaignSummary(game.data);
   const id=[1,2,3].find(id=>summary.clears[id]?.result!=="완벽")||1;
   this.opened=false;game.switchStage(id-1);game.start();onRender();
  };
 }
 open(){if(campaignSummary(this.g.data).count===3&&!["running","paused","inspecting","offDuty","street"].includes(this.g.phase)){this.opened=true;this.openedSerial=this.g.serial;this.signature="";}}
 render(){
  const g=this.g,s=campaignSummary(g.data),running=["running","paused","inspecting","offDuty","street"].includes(g.phase)||!!g.tutorial;
  $("finale-open").textContent=s.count===3?"엔딩 다시 보기":"사건 해결 "+s.count+"/3";
  $("finale-open").disabled=running||s.count!==3;
  if(running||s.count!==3||this.openedSerial!==g.serial)this.opened=false;
  if(g.phase==="success"&&g.run?.finale&&!g.run.aftermath?.remaining&&this.seen!==g.serial){this.seen=g.serial;this.open();}
  $("finale").hidden=!this.opened;
  if(!this.opened)return;
  const sig=JSON.stringify(s);if(sig===this.signature)return;this.signature=sig;
  const perfect=s.perfect===3;
  $("finale-badge").textContent=perfect?"TRUE ENDING · 모든 미래를 지켰습니다":"GOOD ENDING · 세 사건 해결";
  $("finale-title").textContent=perfect?"당신이 만든 내일":"새로운 아침이 찾아왔습니다";
  $("finale-text").textContent=perfect?"따뜻한 우산, 손난로, 한 잔의 차. 당신의 작은 선택이 여섯 사람의 하루를 바꾸었습니다. 긴 밤이 끝나고, 편의점 밖으로 아침이 밝아옵니다.":"세 매장의 사건을 해결했습니다. 누군가의 내일이 달라졌어요. 아직 더 다정한 시간선이 남아 있습니다.";
  $("finale-rank").textContent=perfect?"S":"A";
  $("finale-score").textContent=s.total.toLocaleString()+"점";
  $("finale-count").textContent="사건 3/3 · 완벽 "+s.perfect+"/3";
  $("finale-replay").textContent=perfect?"새 시간선 시작":"완벽한 시간선에 도전";
  const list=$("finale-stories");list.replaceChildren();
  STAGES.forEach((stage,i)=>{
   const r=s.clears[stage.id],row=node("article","","finale-memory");
   const mark=node("span",r.result==="완벽"?"★":"✓","finale-mark");
   const copy=node("div","","finale-memory-copy");
   copy.append(node("small",stage.store+" · "+r.result),node("h3",FUTURES[i][0]),node("p",FUTURES[i][1]+(r.result==="완벽"?" "+FUTURES[i][2]:"")));
   row.append(mark,copy);list.append(row);
  });
 }
}
