import {START_CLOCK,clockLabel,penaltyText} from "./systems/clock.js?v=28";
import {availablePeople,ENDINGS,SECRETS,personBy} from "./systems/story.js?v=28";
const $=id=>document.getElementById(id);
const node=(tag,text="",cls="")=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
const button=(text,fn,cls="")=>{const e=node("button",text,cls);e.type="button";e.onclick=fn;return e;};
function briefing(){
 const box=node("div","","shift-briefing");
 for(const line of ["WASD로 이동하고 E로 계산·재고 보충·조사하기.","2분 안에 사건 해결·손님 결제·목격자 부탁을 마치면 퇴근.","매출 보너스로 알바비·재고를 얻고, 내 지갑은 마을에서 사용."])box.append(node("p",line));
 return box;
}
export class StoryView{
 constructor(game,ui){this.g=game;this.ui=ui;this.page="home";this.sig="";
  $("home-button").onclick=()=>{
   if(game.canMove||game.phase==="paused"||game.phase==="inspecting"){
    if(!confirm("로비로 돌아갈까요? 현재 근무와 발견한 기록이 저장됩니다."))return;
   }
   this.page="home";game.goHome();ui.render();
  };
  $("home-button").hidden=false;
 }
 show(page){this.page=page;this.sig="";this.ui.render();}
 choose(){const a=this.g.activeStory;
  if(a&&["work","travel"].includes(a.phase)&&!confirm("진행 중인 이야기를 끝내고 새로 시작할까요? 이미 발견한 엔딩과 비밀은 남아요."))return;
  this.g.data.tutorialPromptSeen=true;this.g.save();this.show("characters");
 }
 render(){
  const g=this.g,a=g.activeStory,root=$("story-screen"),ended=["ending","dead"].includes(a?.phase)&&["success","failure"].includes(g.phase);
  const visible=g.phase==="home"||ended;
  root.hidden=!visible;$("home-button").hidden=g.phase==="home";if(!visible){this.sig="";return;}
  const page=ended?"result":this.page;
  root.dataset.page=page;root.dataset.lobby=String(page==="home"&&(g.data.tutorialPromptSeen||g.data.tutorialDone||!!a||g.story.endings.length>0));
  const sig=JSON.stringify([page,g.serial,g.story.endings.map(e=>e.fingerprint),g.story.secrets,g.data.tutorialPromptSeen,g.data.tutorialDone,a?.phase,a?.ending,a?.store]);
  if(sig===this.sig)return;this.sig=sig;
  const panel=$("story-screen-content");panel.replaceChildren();
  const heading=(title,desc)=>{panel.append(node("h2",title));if(desc)panel.append(node("p",desc,"story-lead"));};
  const actions=node("div","","story-actions");
  const back=()=>this.show("home");
  if(page==="home"){
   const isLobby=root.dataset.lobby==="true";
   const hero=node("div","","home-identity");
   const emblem=node("img","","home-emblem");emblem.src="./assets/emblem.png";emblem.alt="";const title=node("div","","home-wordmark");title.append(node("h2",isLobby?"나비길 로비":"Butterfly Mart"),emblem);hero.append(title,node("p",isLobby?"Butterfly Mart · 나의 이야기":"작은 행동이 누군가의 내일을 바꿉니다.","story-lead"));
   panel.append(hero);
   const playing=a&&["work","travel"].includes(a.phase);
   const first=!playing&&!g.story.endings.length&&!g.data.tutorialDone&&!g.data.tutorialPromptSeen;
   if(isLobby){
    const dashboard=node("section","","lobby-dashboard"),profile=node("div","","lobby-profile"),details=node("div","","lobby-profile-details");
    const who=personBy(a?.character),portrait=node("img","","lobby-portrait");portrait.src="./assets/characters/"+(who?.id||"yuna")+".png";portrait.alt=who?.name||"";
    details.append(node("small",playing?"진행 중인 이야기":a?.phase==="ending"?"이야기 완료":"다음 이야기"),node("h3",who?.name||"캐릭터 선택"),node("p",playing?(a.phase==="travel"?"다음 편의점 찾기":g.stores[a.store].store+" · 근무 이어하기"):a?.phase==="dead"?"새로운 이야기를 시작할 수 있어요.":"새 이야기에서 다른 미래를 발견하세요."));
    if(playing)details.append(node("p","게임 속 시각 "+clockLabel(a.clock||0),"lobby-clock"));
    profile.append(portrait,details);dashboard.append(profile);
    const stats=node("div","","lobby-stats");
    for(const [label,value] of [["내 지갑","₩"+(a?.wallet||0).toLocaleString("ko-KR")],["체력",Math.round(a?.energy??100)+"%"],["완료 근무",String(a?.path.length||0)],["발견한 엔딩",String(new Set(g.story.endings.map(e=>e.key)).size)]]){const cell=node("div","","lobby-stat");cell.append(node("small",label),node("strong",value));stats.append(cell);}
    dashboard.append(stats);
    if(a?.path.length){const record=node("div","","result-badges lobby-history");for(const o of a.path)record.append(node("span",g.stores[o.store].store+" · "+(o.resolved?"성공":"실패"),o.resolved?"shift-ok":"shift-fail"));dashboard.append(record);}
    if(playing&&a.phase==="travel")dashboard.append(node("p","근무 가능 연락 · "+(a.next||[]).map(i=>g.stores[i].store).join(" / "),"lobby-next"));
    dashboard.append(node("small",playing?"현재 진행 상황은 이 브라우저에 저장돼요.":"캐릭터의 엔딩 수집 기록은 보존돼요.","lobby-save-status"));
    panel.append(dashboard);
   }
   const practice=()=>{this.page="home";g.startTutorial();this.ui.render();};
   actions.className="story-actions home-menu";
   if(first){
    const intro=node("section","","story-onboarding");
    intro.append(node("h3","첫 출근이신가요?"),briefing(),button("튜토리얼 시작",practice,"tutorial-main"));
    actions.append(intro);
   }else{
    if(playing)actions.append(button("새로 시작하기",()=>this.choose()));
    actions.append(button("튜토리얼",practice));
   }
   actions.append(button("친구와 함께하기",()=>{location.href="./friends.html";}));
   actions.append(button("나의 엔딩",()=>this.show("endings")));
   if(g.story.secrets.length)actions.append(button("나의 비밀 컬렉션",()=>this.show("secrets")));
   actions.append(button("게임 방법",()=>this.ui.open("help")),button("플레이 테스트",()=>this.ui.open("test")),button("설정",()=>this.ui.open("settings")));
   actions.append(playing?button("이어하기",()=>{g.continueStory();this.ui.render();},"primary continue-main"):button(first?"바로 게임 시작":g.story.endings.length?"새로 시작하기":"게임 시작",()=>this.choose(),"primary continue-main"));
   panel.append(actions);
  }else if(page==="characters"){
   heading("누구의 이야기를 시작할까요?","");panel.append(briefing());
   const cards=node("div","","story-characters");
   for(const p of availablePeople(g.story)){
    const card=button("",()=>{g.chooseCharacter(p.id);this.page="home";this.ui.render();},"story-character");
    const portrait=node("div","","story-portrait");portrait.style.setProperty?.("--uniform",p.color);
    // A small original badge in the worker's uniform color, not a locked silhouette.
    const avatar=node("img","","story-avatar");avatar.src="./assets/characters/"+p.id+".png";avatar.alt="";portrait.append(avatar);
    card.append(portrait,node("strong",p.name),node("small",p.role),node("span",g.stores[p.start].store+" · "+clockLabel(START_CLOCK[p.id]),"story-shop"),node("p",p.description));
    cards.append(card);
   }
   panel.append(cards);actions.append(button("돌아가기",back));panel.append(actions);
  }else if(page==="endings"){
   const normal=Object.entries(ENDINGS).filter(([,ending])=>!ending.secret);
   const found=normal.filter(([key])=>g.story.endings.some(e=>e.key===key)).length;
   heading("나의 엔딩","발견한 일반 엔딩 "+found+" / "+normal.length+" · 플레이하며 나만의 이야기를 모아 보세요.");
   const grid=node("div","","ending-catalogue");
   for(const [key,ending] of Object.entries(ENDINGS)){
    const records=g.story.endings.filter(e=>e.key===key);
    if(ending.secret&&!records.length)continue;
    if(!records.length){
     const locked=node("article","","story-record ending-locked");
     const icon=node("span","?","ending-lock-mark");icon.setAttribute?.("aria-hidden","true");
     // Do not expose the undiscovered title/description in the DOM or accessibility tree.
     locked.append(icon,node("h3","???"),node("p","아직 발견하지 않은 엔딩"));
     grid.append(locked);
    }else{
     const unlocked=node("article","","story-record ending-unlocked");
     unlocked.append(node("small",ending.secret?"비밀 엔딩":"발견 완료","ending-state"),node("h3",ending.title),node("p",ending.text));
     for(const e of records){
      const detail=node("details","","story-detail");
      detail.append(node("summary",(personBy(e.character)?.name||"캐릭터")+"의 이야기 · 매장 "+e.path.length+"곳"),this.endingCard(e,false));
      unlocked.append(detail);
     }
     grid.append(unlocked);
    }
   }
   panel.append(grid);
   actions.append(button("돌아가기",back));panel.append(actions);
  }else if(page==="secrets"){
   heading("나의 비밀 컬렉션","");
   for(const id of g.story.secrets){const item=SECRETS[id];if(item){const card=node("article","","story-record");card.append(node("h3",item.title),node("p",item.text));panel.append(card);}}
   actions.append(button("돌아가기",back));panel.append(actions);
  }else if(page==="result"){
   const dead=a.phase==="dead",e=g.story.endings.find(e=>e.fingerprint===a.ending);
   const history=node("div","","result-badges");
   for(const shift of a.path)history.append(node("span",g.stores[shift.store].store+" · "+(shift.resolved?"성공":"실패"),shift.resolved?"shift-ok":"shift-fail"));
   panel.append(history);
   if(g.phase==="failure"){
    heading(dead?"막다른 길":"근무 실패","");
    panel.append(node("strong","실패 원인"),node("p",g.run?.result?.reason||a.path.at(-1)?.reason||"사건을 해결하지 못했어요.","story-record"));
   }else{
    heading(ENDINGS[e?.key]?.title||"이야기 종료",ENDINGS[e?.key]?.text);
    if(e)panel.append(node("p","나의 엔딩에 기록되었습니다.","story-lead"));
   }
   if(g.phase==="failure"&&g.retryState)actions.append(button("같은 근무 다시 하기",()=>{g.retryLastShift();this.ui.render();},"primary"));
   actions.append(button("새 이야기 시작",()=>{g.goHome();this.show("characters");},"primary"),button("로비로 돌아가기",()=>{g.goHome();this.show("home");}));panel.append(actions);
  }
 }
 endingCard(e,title=true){
  const g=this.g,ending=ENDINGS[e.key],card=node("article","","story-record");
  if(title)card.append(node("h3",ending.title),node("p",ending.text));
  card.append(node("small",personBy(e.character)?.name+"의 이야기 · "+e.path.map(p=>g.stores[p.store].store).join(" → ")));
  card.append(node("p","총 매출 ₩"+e.path.reduce((n,p)=>n+(p.revenue||0),0).toLocaleString("ko-KR")+" · 남은 알바비 ₩"+(e.wallet||0).toLocaleString("ko-KR")));
  const history=node("div","","result-badges");
  for(const shift of e.path)history.append(node("span",g.stores[shift.store].store+" · "+(shift.resolved?"성공":"실패"),shift.resolved?"shift-ok":"shift-fail"));
  card.append(history);
  for(const shift of e.path.filter(o=>!o.resolved)){
   const reason=node("div","","story-detail");
   reason.append(node("strong",g.stores[shift.store].store+" · 실패 원인"),node("p",shift.reason));
   card.append(reason);
  }
  return card;
 }
}
