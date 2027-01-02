import {FACILITY_DATA,facilityPoints,townTask} from "./systems/facilities.js?v=28";
import {actorIds} from "./customers.js?v=28";
import {LANDMARKS} from "./systems/town.js?v=28";
import {SALES_TARGET,PACK_PRICE,grossSales,won,shiftPay} from "./systems/economy.js?v=28";
import {eventPoints,ENCOUNTERS} from "./systems/street-events.js?v=28";
import {clockLabel,period,PERIOD_NAMES,scheduleLabel,penaltyText} from "./systems/clock.js?v=28";
import {workMessages} from "./systems/story.js?v=28";
import {StoryView} from "./story-view.js?v=28";
import {TURN_SPEEDS,validTurnSpeed,WALK_FACTORS,validWalkFactor} from "./movement.js?v=28";
import {STREET_ORIGINS,STREET_ROADS,streetDoor,EXIT} from "./street.js?v=28";
import {FinaleView} from "./finale-view.js?v=28";
import {campaignSummary} from "./systems/campaign.js?v=28";
import {isPaper} from "./cases.js?v=28";
import {renderInspection,evidenceTable,knownClue} from "./inspection-view.js?v=28";
import {STAGES} from "./stages/index.js?v=28";
import {decode} from "./storage.js?v=28";

const $=id=>document.getElementById(id);
const money=n=>"₩"+n.toLocaleString("ko-KR");
const median=a=>{
    const s=[...a].sort((x,y)=>x-y);
    return s.length?(s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2:"—";
};
const node=(tag,text,cls)=>{
    const e=document.createElement(tag);e.textContent=text;
    if(cls)e.className=cls;return e;
};
function button(label,fn,cls=""){
    const b=node("button",label,cls);b.onclick=fn;return b;
}

export class UI {
    constructor(game){
        this.g=game;this.directoryOpen=true;this.mapStage=0;this.mapOpen=true;this.dialogSignature="";
        this.logSignature="";this.overlaySignature="";this.resumeOnClose=false;this.inspectionSignature="";this.modalType="";
        for(const [i,s] of STAGES.entries()){
            const o=node("option",s.id+". "+s.store);o.value=i;$("stage-select").append(o);
        }
        $("stage-select").onchange=e=>{game.switchStage(Number(e.target.value));e.target.blur();};
        $("previous-stage").onclick=()=>game.switchStage(game.stageIndex-1);
        $("next-stage").onclick=()=>game.switchStage(game.stageIndex+1);
        $("start").onclick=()=>{
            if(game.storyMode&&!game.tutorial&&["success","failure"].includes(game.phase)){game.depart();this.render();return;}
            if(game.storyMode&&game.phase==="tutorialComplete"){const playing=["work","travel"].includes(game.activeStory?.phase);game.exitTutorial();this.storyView.show(playing?"home":"characters");return;}
            if(game.phase==="paused")game.resume();
            else if(game.phase==="success")game.depart();
            else if(game.phase==="ready"&&!game.data.tutorialDone)game.startTutorial();
            else game.start();this.render();
        };
        $("secondary-start").onclick=()=>{
            if(game.storyMode&&!game.tutorial&&game.phase==="failure"){game.retryLastShift();this.render();return;}
            if(game.storyMode&&!game.tutorial){game.goHome();this.storyView.show("home");return;}
            if(game.phase==="success")game.start();
            else if(game.tutorial)game.exitTutorial();
            else if(game.data.tutorialDone)game.startTutorial();else game.start();this.render();
        };
        $("tutorial").onclick=()=>{if(game.tutorial)game.exitTutorial();else game.startTutorial();if(game.storyMode)this.storyView.page="home";this.render();};
        $("pause").onclick=()=>{game.phase==="paused"?game.resume():game.pause();this.render();};
        $("interact").onclick=()=>this.performInteraction($("interact").dataset.id);
        $("interaction-hint").onclick=()=>this.performInteraction($("interaction-hint").dataset.id);
        $("inspect-held").onclick=()=>{game.inspectHeld();this.render();};
        $("inspection-close").onclick=()=>{game.closeInspection();this.render();};
        $("drop").onclick=()=>{game.drop();this.render();};
        $("map-toggle").onclick=()=>this.toggleMap();
        $("directory-toggle").onclick=()=>{this.directoryOpen=!this.directoryOpen;this.renderDirectory();};
        $("rotate-left").onclick=()=>game.rotate(Math.PI/36);
        $("view-mode").onclick=()=>{game.toggleView();this.render();};
        $("rotate-right").onclick=()=>game.rotate(-Math.PI/36);
        $("work-phone").onclick=()=>this.open("phone");
        for(const id of ["notes","settings","help","test"])$(id).onclick=()=>this.open(id);
        $("close-modal").onclick=()=>$("modal").close();
        $("modal").addEventListener("close",()=>{
            if(this.resumeOnClose)game.resume();
            this.resumeOnClose=false;this.modalType="";this.render();
        });
        this.finale=new FinaleView(game,()=>this.render());
        if(game.storyMode)this.storyView=new StoryView(game,this);
        this.render();
    }

    primaryAction(){
        const b=$("start");if($("overlay").hidden||b.hidden||b.disabled)return false;
        b.onclick();this.render();return true;
    }
    render(){
        const g=this.g,s=g.stage,r=g.run,i=r?.inventory;
        const portrait=$("hud-portrait"),image="./assets/characters/"+(g.character?.id||"yuna")+".png";
        if(portrait.dataset.image!==image){portrait.src=image;portrait.dataset.image=image;}
        $("episode").textContent=g.storyMode?(g.character?.name||"오늘의 근무"):"EPISODE "+String(s.id).padStart(2,"0");
        $("stage-controls").hidden=!!g.storyMode;$("notes-key").hidden=!!g.storyMode;$("notes").hidden=!!g.storyMode;
        $("finale-open").hidden=!!g.storyMode;
        $("episode-title").textContent=g.storyMode&&!g.tutorial&&!g.run?.clues?.claim?s.store:s.title;
        $("store-name").textContent=g.inFacility?FACILITY_DATA[g.facility.id].title:g.scene==="street"?"나비길 · 상점가":s.store;
        const showClock=g.storyMode&&!g.tutorial&&!!g.activeStory&&g.phase!=="home",pday=period(g.worldClock);
        $("world-clock").textContent=showClock?"D"+(1+Math.floor(g.worldClock/1440))+" · "+clockLabel(g.worldClock)+" · "+PERIOD_NAMES[pday]:"☾ 비 오는 밤";
        $("viewport").dataset.period=showClock?pday:"night";
        $("work-phone").hidden=!showClock;$("phone-key").hidden=!showClock;$("work-phone").disabled=g.phase==="inspecting";
        $("stage-select").value=g.stageIndex;
        $("stage-select").disabled=!!g.tutorial||g.phase==="inspecting";
        $("previous-stage").disabled=!!g.tutorial||g.phase==="inspecting"||g.stageIndex===0;
        $("next-stage").disabled=!!g.tutorial||g.phase==="inspecting"||g.stageIndex===STAGES.length-1;
        const time=Math.ceil(Math.max(0,g.limit-g.elapsed));
        $("time").textContent=g.inFacility?"마을 · ∞":g.visiting?"손님 · ∞":g.travelling?"이동 · ∞":g.tutorial?"연습 · ∞":String(Math.floor(time/60)).padStart(2,"0")+":"+String(time%60).padStart(2,"0");
        $("time-bar").style.width=g.visiting||g.travelling||g.tutorial?"100%":(time/g.limit*100)+"%";
        $("time-bar").classList.toggle("urgent",!g.visiting&&!g.travelling&&!g.tutorial&&time<=15);
        $("loop").textContent=g.data.loops;
        $("money").textContent=money(grossSales(r))+" / "+money(SALES_TARGET);
        const pay=shiftPay(grossSales(r));
        $("sales-benefit").textContent=pay.salesTargetMet?"보너스 달성 · +500원, 상자 +1":"선택 · +500원, 다음 상자 +1";
        $("sales-benefit").title="예상 알바비 "+won(pay.wage)+" / 매출 목표 미달은 실패가 아니에요.";
        $("wallet").textContent=money(g.activeStory?.wallet||0);
        $("wallet-stat").hidden=!g.storyMode||!!g.tutorial;
        $("energy-stat").hidden=!g.storyMode||!!g.tutorial;$("energy-value").textContent=Math.round(g.energy)+"%";$("energy-bar").style.width=Math.round(g.energy)+"%";
        this.renderHistory();
        $("revenue-stat").hidden=g.travelling||g.visiting;
        $("status").textContent={facility:"시설 방문",visiting:"손님 방문",offDuty:"퇴근",street:"거리 이동",ready:"대기",running:"근무 중",paused:"일시정지",inspecting:"조사 중",success:"성공",failure:"실패",tutorialComplete:"연습 완료",home:"대기"}[g.phase];
        $("mission-description").textContent=g.inFacility?"시설 이용 · 제한 시간 없음":g.visiting?"손님으로 방문 중 · 상품 선택 후 계산하세요.":g.travelling?(g.scene==="street"?"자유롭게 걸어 다음 매장에 입장하세요.":"근무가 완료됐어요. 출입구를 통과해 밖으로 나가세요."):g.tutorial?"연습에서는 시간이 부족해도 실패하지 않아요.":g.phase==="success"?"근무 완료! 다시 시작하거나 다음 매장으로 이동하세요.":g.phase==="failure"?(g.storyMode?"근무 종료 · 이전 행동에 따라 이야기가 이어져요.":"근무 종료 · 다시 시작할 수 있어요."):r?.returned?"사건 해결! 다른 목표를 완료하면 즉시 근무가 끝나요.":g.limit+"초 근무 · 각 매장의 사건을 해결해 미래를 바꿔요.";
        $("inventory").textContent=g.inFacility?(g.activeStory?.town?.errand===1?"안내 봉투":g.activeStory?.town?.errand===3?"주택가 택배":"빈손"):g.visiting?(g.visit?.basket==="drink"?"음료 (미결제)":g.visit?.basket==="snack"?"간식 (미결제)":"빈손"):g.scene==="street"?(g.activeStory?.street?.status==="carrying"?ENCOUNTERS[g.activeStory.street.kind].object:"빈손"):g.hand;
        const kind=g.visiting?g.visit?.basket||"empty":g.scene==="street"?(g.activeStory?.street?.status==="carrying"?"paper":"empty"):i?.hand||"empty";
        $("held-visual").dataset.kind=kind.startsWith("paper-")?"paper":kind==="delivery-box"?"box":kind.toLowerCase().includes("drink")?"drink":kind.toLowerCase().includes("snack")?"snack":kind;
        $("inspect-held").hidden=!i?.hand||g.phase!=="running";
        $("stock-count").textContent=s.drink+" "+(i?.drinks??[0,2,1][(g.stage.template??g.stage.id)-1])+"개";
        $("queue-count").textContent="계산 대기 "+(r?.queue.length||0)+"명";
        $("hand-metrics").hidden=g.travelling||g.visiting;
        $("tutorial").textContent=g.storyMode?(g.tutorial?"튜토리얼 종료":"튜토리얼"):(g.tutorial?"연습 종료":"연습하기");
        $("tutorial").disabled=!g.tutorial&&["running","paused","inspecting"].includes(g.phase);
        this.renderGuide();this.renderMap();this.renderDirectory();
        $("drop").disabled=g.phase!=="running"||!i?.hand;
        $("rotate-left").disabled=$("rotate-right").disabled=!g.canMove;
        $("view-mode").textContent=({close:"V · 근접 시점",eye:"V · 눈높이 시점",third:"V · 넓은 시점"})[g.data.view]||"V · 근접 시점";
        $("crosshair").hidden=(g.data.view!=="eye"&&!document.pointerLockElement)||!g.canMove;
        $("mouse-look").disabled=!g.canMove;
        $("notes").textContent="Tab · 기억 노트 "+g.notes.length;
        $("pause").textContent=g.phase==="paused"?"계속":"일시정지";
        $("pause").disabled=!g.canMove&&g.phase!=="paused";
        this.renderInteraction();this.renderWarehouse();
        $("toast").hidden=!g.toast||Date.now()>g.toastUntil;
        $("toast").textContent=g.toast;
        document.body.classList.toggle("reduce",g.data.reduced);
        document.body.classList.toggle("fixed-labels",!g.data.worldNames);
        document.body.classList.toggle("comfort",g.data.comfort);
        document.body.classList.toggle("story-home",g.storyMode&&g.phase==="home");
        this.renderDialogue();this.renderOverlay();this.renderInspection();if(g.storyMode){$("finale").hidden=true;this.storyView.render();}else this.finale.render();
    }

    renderHistory(){
        const g=this.g,h=$("shift-history"),path=g.activeStory?.path||[];
        h.hidden=!g.storyMode||g.tutorial||!path.length||g.phase==="home";
        const sig=JSON.stringify(path.map(o=>[o.store,o.resolved]));if(h.dataset.sig===sig)return;h.dataset.sig=sig;h.replaceChildren();
        for(const o of path){const e=node("span",(g.stores[o.store]?.store||"매장")+" · "+(o.resolved?"성공":"실패"),o.resolved?"shift-ok":"shift-fail");h.append(e);}
    }
    performInteraction(id=this.g.interactionTarget()?.id){
        const p=id&&this.g.point(id);
        if(!this.g.canInteract(p)||id==="exit")return false;
        this.g.interact(id);this.render();return true;
    }
    renderInteraction(){
        const g=this.g,p=g.interactionTarget(),ready=g.canInteract(p),exit=p?.id==="exit",hint=p?g.hint(p.id):"",key=exit?"W":"E";
        const focus=g.focusId&&g.point(g.focusId);
        const text=p?(ready?"["+key+"] "+p.name+" · "+hint:p.name+" · 가까이 이동"):focus?"바라보는 대상 · "+focus.name+" · 가까이 이동":"WASD 이동 · 대상 가까이 가기";
        const bottom=$("interaction-hint"),action=$("interact");
        bottom.disabled=action.disabled=!ready||exit;bottom.dataset.id=action.dataset.id=p?.id||"";
        bottom.classList.toggle("available",ready);
        if(bottom.textContent!==text)bottom.textContent=text;
        const footer=p&&ready?key+" · "+hint:"E · 상호작용";
        if(action.textContent!==footer)action.textContent=footer;
    }
    renderDirectory(){
        const g=this.g,r=g.run,root=$("fixed-directory"),list=$("directory-list"),toggle=$("directory-toggle");
        root.hidden=!g.canMove||g.data.worldNames;list.hidden=!this.directoryOpen;toggle.textContent=this.directoryOpen?"주변 안내 접기":"주변 안내 펼치기";toggle.setAttribute?.("aria-expanded",String(this.directoryOpen));
        if(root.hidden||!this.directoryOpen)return;
        const rows=[];
        if(g.inFacility){for(const p of facilityPoints(g.facility.id))rows.push([p.name,g.hint(p.id)]);}
        else if(g.scene==="street"){for(const p of LANDMARKS)rows.push([p.short,"입구에서 E"]);rows.push(["마을 심부름",townTask(g)]);for(const id of g.availableStores??[])rows.push([g.stores[id].store,g.storeOpen(id)?"근무 가능":"시간 확인"]);}
        else if(g.visiting){rows.push(["음료 진열대","500원"],["간식 진열대","350원"],["계산대","결제"],["출입구","마을로 돌아가기"]);}
        else if(g.travelling)rows.push(["출입구","퇴근"]);
        else {
          rows.push([g.stage.drink+" 냉장고",(r?.inventory.drinks??0)+"개"],["창고",(r?.inventory.boxes??0)+"상자"],["간식",(r?.inventory.snacks??0)+"개"],["계산대",(r?.queue.length??0)+"명 대기"],["분실물 / 예약 상품",r?.case.kind==="sign"?"안내문 확인":"보관대"],["선물 · "+g.stage.gift,"재고 "+(r?.inventory.gifts??0)+"개"],["청소 도구","창고 앞"],["라면 · 빵 · 생활용품","중앙 진열대"],["화장실 · 생수대","직원 구역"],["창문 안내문","출입구 옆"]);
          for(const id of actorIds){const p=r?.present[id]&&r.actors[id];if(p&&p.state!=="leaving")rows.push([g.info(id).name,({seekStock:"재고 요청",queue:"계산 대기",seekCashier:"계산 요청",report:"단서 제공",waitGift:"물건 요청",waitStory:"사건 해결 대기",argue:"항의",eating:"취식 중"})[p.state]||"매장 안"]);}
        }
        const sig=JSON.stringify(rows);if(list.dataset.sig===sig)return;list.dataset.sig=sig;list.replaceChildren();
        for(const [name,value] of rows){const row=node("div","","directory-row");row.append(node("strong",name),node("small",value));list.append(row);}
    }
    renderWarehouse(){
        const g=this.g,r=g.run,board=$("warehouse-board");
        board.hidden=!g.canMove||g.travelling||!r||!(g.player.x<-4.82&&g.player.z<-1.6);
        if(board.hidden)return;
        $("warehouse-boxes").textContent=g.stage.drink+" 보충 상자 · "+r.inventory.boxes+"개";
        $("warehouse-reserved").textContent=r.case.kind==="parcel"?"예약 상품 · "+r.case.papers.filter(p=>!r.taken[p.id]).length+"개 (별도 보관대)":"비품 · 업무 대상 아님";
    }
    renderGuide(){
        const g=this.g,r=g.run,v=g.tutorial?.view(g);
        const running=g.canMove;
        $("guide-card").hidden=!running;$("shift-goals").hidden=true;$("goal-optional").hidden=true;
        if(!running)return;
        const label=$("guide-label"),title=$("guide-title"),desc=$("guide-text"),target=$("guide-target");
        target.hidden=true;$("case-progress").hidden=true;
        if(g.inFacility){const d=FACILITY_DATA[g.facility.id];label.textContent="마을 시설";title.textContent=d.title;desc.textContent=g.facility.message||d.description;target.hidden=false;target.textContent=townTask(g);return;}
        if(g.visiting){label.textContent="손님 방문";title.textContent="상품을 골라 계산하세요";desc.textContent=g.visit?.basket?"계산대 앞에 가서 E · 결제 후 먹거나 마시기":"음료 500원 (체력 +35) · 간식 350원 (체력 +20)";target.hidden=false;target.textContent="출입구를 직접 통과하면 마을로 돌아가요";return;}
        if(g.travelling){
            if(g.storyMode){
               label.textContent=g.scene==="street"?"나비길":"퇴근";
               title.textContent=g.scene==="street"?"다음 편의점을 찾아보세요":"출입구로 걸어 나가세요";
               desc.textContent=g.scene==="street"?"근무 연락(P)과 지도에서 열린 매장을 확인하세요. 주민을 돕거나 매장에 손님으로 방문할 수 있어요. 병원·아파트·주택에 들어가 업무를 돕거나 쉬세요.":"근무가 끝났어요. 밖으로 나가세요.";
               target.hidden=false;
               target.textContent=g.scene==="street"?(g.activeStory?.street?.vendorBought?"지원 물품 구매 완료 · 다음 매장 음료 +1":"내 지갑 "+won(g.activeStory?.wallet)+" · 자판기 "+won(PACK_PRICE)+" → 다음 매장 음료 +1"):"WASD로 출입구까지 걸어가세요";return;
            }
            const next=g.nextStore;
            label.textContent=g.scene==="street"?"나비길 · 자유 이동":"퇴근";
            title.textContent=g.scene==="street"?(next>=0?"다음 근무지 · "+STAGES[next].store:"모든 시간선 해결!"): "출입구로 걸어 나가세요";
            desc.textContent=g.scene==="street"?(next>=0?"거리를 걸어 매장 문 앞에서 E로 입장하세요. 이동하는 동안에는 제한 시간이 없어요.":"거리를 둘러보거나 원하는 매장으로 다시 들어갈 수 있어요."):"WASD로 출입구까지 직접 걸어가세요. 더 이상 근무 시간이 흐르지 않아요.";
            if(g.scene!=="street"||next>=0){target.hidden=false;target.textContent=g.scene==="street"?"WASD로 다음 매장까지 걸어가세요":"WASD로 출입구까지 걸어가세요";}
            return;
        }
        if(v){
            label.textContent="첫 출근 · "+v.chapter;
            title.textContent=v.title;desc.textContent=v.text;
            const p=v.target&&g.point(v.target);
            if(p){
                target.hidden=false;
                const distance=Math.hypot(p.x-g.player.x,p.z-g.player.z);
                target.textContent="↗ "+p.name+" · "+(g.inRange(p,1.42)?"E로 상호작용":distance.toFixed(1)+"m · WASD로 접근" );
            }
        }else{
            if(g.storyMode){
              const goals=[["goal-checkout",r.served.guest,g.stage.guest.name+" 상품 결제"],["goal-case",r.returned,"사건 해결"],["goal-kindness",r.gifted,g.stage.finder.name+"에게 "+g.stage.gift+" 전달"]];
              const done=goals.filter(([,ok])=>ok).length;
              label.textContent="근무 목표 · "+done+"/3";title.textContent="3개 완료 시 즉시 퇴근";
              $("shift-goals").hidden=false;
              for(const [id,ok,name] of goals){const e=$(id);e.dataset.done=String(!!ok);e.textContent=(ok?"✓ ":"○ ")+name;}
              const hand=r.inventory.hand;
              if(hand==="broom")desc.textContent="먼지·떨어진 상품에서 E로 두 번 쓸고 도구를 반납하세요.";
              else if(hand==="mop")desc.textContent="마감의 얼룩에서 E로 세 번 물걸레질하세요.";
              else if(hand==="trash-bag")desc.textContent="쓰레기통까지 가져가 E로 버리세요.";
              else if(hand==="box")desc.textContent="음료 냉장고로 가서 E로 진열하세요.";
              else if(hand==="delivery-box")desc.textContent="창고로 가서 E로 물류를 적재하세요.";
              else if(hand==="gift")desc.textContent=g.stage.finder.name+"에게 가까이 가서 E로 전달하세요.";
              else if(isPaper(hand))desc.textContent=r.case.kind==="parcel"&&!r.labelled[hand]?"계산대에서 E로 픽업 라벨을 발급하세요.":"사건 손님에게 E로 건네세요.";
              else if(r.queue.length)desc.textContent="계산대 안쪽에서 E로 결제하세요.";
              else if(r.inventory.drinks===0&&!r.served.guest)desc.textContent="창고의 "+g.stage.drink+" 상자를 E로 집으세요.";
              else if(!r.clues.claim&&!r.returned)desc.textContent="사건 손님의 이야기를 듣고 주변의 증거를 조사하세요.";
              else if(!r.returned)desc.textContent=r.case.kind==="sign"?(r.signSaved?"손님에게 수정한 안내를 알리세요.":"목격자·공식 배차표를 확인하고 창문 안내판을 수정하세요."):"손님 진술·목격자·안내문과 보관대의 물건을 비교하세요.";
              else if(!r.gifted)desc.textContent=g.stage.gift+"를 찾아 "+g.stage.finder.name+"에게 전달하세요.";
              else desc.textContent="사건 해결 시 성공 · 다른 목표도 마치세요.";
              const extras=[];if(r.mess.length)extras.push(r.mess.map(m=>m.name.split(" · ")[0]).join(", "));if(r.deliveries>0)extras.push("물류 "+r.deliveries+"상자");if(r.actors.rude?.state==="argue")extras.push("항의 응대");
              $("goal-optional").hidden=!extras.length;$("goal-optional").textContent="추가 업무 · "+extras.join(" · ");
              return;
            }
            const c=r.case,known=k=>g.investigation.knows(k);
            label.textContent=r.returned?"미래 변경":known("claim")?"발견한 사건":"편의점 근무";
            $("case-progress").hidden=!known("claim");
            $("progress-claim").classList.toggle("done",known("claim"));
            $("progress-evidence").classList.toggle("done",r.returned||(!g.investigation.missing().length&&(c.kind==="sign"||c.papers.some(p=>g.paperRead(p.id)))));
            $("progress-action").classList.toggle("done",r.returned);
            title.textContent=r.returned?"사건 해결!":known("claim")?g.stage.title:"손님을 응대하세요";
            if(r.returned){
                const remaining=[];if(!r.served.guest)remaining.push(g.stage.guest.name+" 결제");if(!r.gifted)remaining.push(g.stage.finder.name+"에게 "+g.stage.gift+" 전달");
                desc.textContent="완벽한 시간선까지: "+remaining.join(" · ")+". 완료하면 즉시 근무가 끝나요.";
            }
            else if(!known("claim"))desc.textContent="손님이 필요할 때 말을 걸어요. 계산·재고 관리를 하며 이야기를 들어보세요.";
            else if(c.kind==="sign")desc.textContent=r.signSaved?"수정한 안내를 손님에게 직접 알려주세요.":!known("route")?"목격자에게 듣고 계산대의 공식 배차표를 확인하세요.":"창문 안내판의 시간과 정류장을 직접 수정하세요.";
            else if(isPaper(r.inventory.hand))desc.textContent=c.kind==="parcel"&&!r.labelled[r.inventory.hand]?"계산대에서 새 픽업 라벨을 발급하세요.":"손님에게 직접 건네세요. Q로 다시 확인할 수 있어요.";
            else if(c.kind==="parcel")desc.textContent="창문 예약표와 도윤의 증언을 비교하고 창고의 예약 케이크 보관대에서 상자 앞뒤를 조사하세요.";
            else desc.textContent="진술과 안내문을 비교해 분실물 보관대의 서류를 직접 조사하세요. Tab으로 기억 노트를 열 수 있어요.";
            const extras=[];
            if(g.stage.id>=2&&r.deliveries>0)extras.push("밖의 물류 "+r.deliveries+"상자");
            if(r.inventory.hand==="delivery-box")extras.push("창고에 물류 적재");
            if(r.mess.length)extras.push("바닥 청소 "+r.mess.length+"곳");
            if(r.actors.rude?.state==="argue")extras.push("항의 손님 응대");
            if(extras.length)desc.textContent+="\n추가 업무 · "+extras.join(" · ");

        }
    }
    toggleMap(){this.mapOpen=!this.mapOpen;this.renderMap();}
    renderMap(){
        const g=this.g,l=g.layout,f=$("map-floor");
        f.hidden=!this.mapOpen;
        if(g.inFacility){
            $("map-heading").textContent="시설 안내도";$("map-window").textContent="출입구";$("map-delivery").hidden=true;$("map-shortcuts").hidden=!this.mapOpen;
            $("map-toggle").textContent=this.mapOpen?"접기 −":"펼치기 +";
            const key="facility-"+g.facility.id;
            if(this.mapStage!==key){this.mapStage=key;f.classList.remove("street-map");f.replaceChildren();for(const p of facilityPoints(g.facility.id)){const el=node("div",p.name,"map-zone staff");el.style.left=((p.x+5.8)/11.6*100)+"%";el.style.top=((p.z+4.2)/9.1*100)+"%";el.style.width="40%";el.style.height="20%";f.append(el);}this.mapPlayer=node("div","▲","map-player");f.append(this.mapPlayer);}
            this.mapPlayer.style.left=((g.player.x+5.8)/11.6*100)+"%";this.mapPlayer.style.top=((g.player.z+4.2)/9.1*100)+"%";return;
        }
        const cargo=g.run?.inventory.hand==="delivery-box";$("map-delivery").hidden=g.travelling||!g.patioOpen||(!cargo&&!g.run?.deliveries);$("map-delivery").textContent=cargo?"창고에 적재":"물류 하역장";
        if(g.scene==="street"){
            $("map-shortcuts").hidden=!this.mapOpen;$("map-toggle").textContent=this.mapOpen?"접기 −":"펼치기 +";
            $("map-heading").textContent="마을 지도";$("map-window").textContent=g.storyMode?"보라: 근무처 · ?: 주민 · ₩: 물품":"다음 매장";$("map-window").hidden=false;
            const bounds=g.streetBounds,span=bounds.maxX-bounds.minX,depth=bounds.maxZ-bounds.minZ;
            f.classList.add("street-map");
            const points=eventPoints(g),streetKey="street-"+(g.storyMode?g.availableStores.join(",")+"-"+g.scheduledStores.join(",")+"-"+g.story.secrets.includes("store"):"legacy")+"-"+points.map(p=>p.id).join(",");
            const streetX=x=>(x-bounds.minX)/span*100,streetZ=z=>(z-bounds.minZ)/depth*100;
            if(this.mapStage!==streetKey){
                this.mapStage=streetKey;f.replaceChildren();
                const zone=(x,z,w,d,label,kind)=>{const e=node("div",label,"map-zone "+kind);e.style.left=streetX(x)+"%";e.style.top=streetZ(z)+"%";e.style.width=(w/span*100)+"%";e.style.height=(d/depth*100)+"%";f.append(e);};
                for(const road of STREET_ROADS)zone(road.x,road.z,road.w,road.d,"","map-road");
                for(const p of LANDMARKS)zone(p.x,p.z,9,2.4,p.short,"staff");
                g.stores.forEach((stage,i)=>{if(g.storyMode&&i===5&&!g.story.secrets.includes("store")&&!g.availableStores.includes(5))return;const lit=g.availableStores.includes(i),p=STREET_ORIGINS[i];zone(p.x,p.z+p.dir,17.15,10.7,stage.store,lit?"counter":"staff");});
                for(const p of points)zone(p.x,p.z,3.1,3.1,p.id==="street-vendor"?"₩":p.id==="street-object"?"!":"?","map-encounter");
                this.mapTarget=node("div","◎","map-target");f.append(this.mapTarget);this.mapPlayer=node("div","▲","map-player");f.append(this.mapPlayer);
            }
            const n=g.nextStore;this.mapTarget.hidden=n<0||!!g.storyMode;
            if(n>=0){const d=streetDoor(n);this.mapTarget.style.left=streetX(d.x)+"%";this.mapTarget.style.top=streetZ(d.z)+"%";}
            this.mapPlayer.style.left=streetX(g.player.x)+"%";this.mapPlayer.style.top=streetZ(g.player.z)+"%";
            this.mapPlayer.style.transform="translate(-50%,-50%) rotate("+(-g.cameraAngle*180/Math.PI)+"deg)";return;
        }
        f.classList.remove("street-map");$("map-heading").textContent="매장 안내도";
        $("map-window").hidden=false;$("map-window").textContent=g.travelling?"출입구":"창문 안내문";
        $("map-shortcuts").hidden=!this.mapOpen;$("map-toggle").textContent=this.mapOpen?"접기 −":"펼치기 +";
        const depth=g.patioOpen?17:12.9,mapKey=g.stage.id+"-"+depth;
        if(this.mapStage!==mapKey){
            this.mapStage=mapKey;f.replaceChildren();
            const pct=(x,z)=>[100*(x+8.55)/17.1,100*(z+6.45)/depth];
            const box=(x,z,w,d,label,cls)=>{
                const e=node("div",label,"map-zone "+cls),[a,b]=pct(x,z);
                e.style.left=a+"%";e.style.top=b+"%";e.style.width=(w/17.1*100)+"%";e.style.height=(d/depth*100)+"%";f.append(e);
            };
            box(-6.65,-4.48,3.65,3.9,"창고","staff");
            box(l.stock.x,l.stock.z,2.25,1.1,g.stage.drink+" 재고","stock");
            for(const o of l.coolers)box(o.x,o.z,o.w,o.d,o.id==="coffee"?g.stage.drink:o.id==="food"?"간편식":"음료",o.id==="coffee"?"coffee":"cool");
            box(-7.55,-1.30,1.45,.80,"청소도구","staff");box(-4.45,5.66,1.15,.52,"쓰레기통","staff");box(l.water.x,l.water.z,.9,.6,"생수","cool");box(l.restroom.x,l.restroom.z,1.4,1.10,"화장실","staff");
            for(const o of l.shelves)box(o.x,o.z,o.w,o.d,({noodles:"라면",snacks:"과자",supplies:"생활",gift:"시즌",bread:"빵"})[o.id],"shelf");
            box(l.counter.x,l.counter.z,l.counter.w,l.counter.d,"계산대","counter");
            box(l.entrance.x,6.0,2,.42,"입구","door");
            if(g.patioOpen)box(4.2,8.65,3.1,1.5,"물류 하역장","stock");
            box(-2.05,5.87,1.75,.45,"안내문","notice");
            box(l.lost.x,l.lost.z,1.2,.95,(g.stage.template??g.stage.id)===1?"분실물":"보관대","notice");
            if((g.stage.template??g.stage.id)===2)box(l.stockSide.x,l.stockSide.z,1.2,1.35,"예약케이크","notice");
            if((g.stage.template??g.stage.id)===3)box(l.item.x,l.item.z,1.1,.72,"배차표","notice");
            this.mapTarget=node("div","◎","map-target");f.append(this.mapTarget);
            this.mapPlayer=node("div","▲","map-player");f.append(this.mapPlayer);
        }
        if(this.mapTarget){
            const id=g.tutorial?.view(g)?.target,p=id&&g.point(id);
            this.mapTarget.hidden=!p||g.phase!=="running";
            if(p){this.mapTarget.style.left=(100*(p.x+8.55)/17.1)+"%";this.mapTarget.style.top=(100*(p.z+6.45)/depth)+"%";}
        }
        if(this.mapPlayer){
            this.mapPlayer.style.left=(100*(g.player.x+8.55)/17.1)+"%";
            this.mapPlayer.style.top=(100*(g.player.z+6.45)/depth)+"%";
            this.mapPlayer.style.transform="translate(-50%,-50%) rotate("+(-g.cameraAngle*180/Math.PI)+"deg)";
        }
    }
    renderDialogue(){
        const g=this.g,a=g.run?.aftermath;
        const reaction=a?.remaining>0?a.lines[Math.min(a.lines.length-1,Math.floor((a.total-a.remaining)/a.total*a.lines.length))]:null;
        const d=reaction||g.line;
        const visible=!!reaction||g.phase==="running"&&!!d;
        $("subtitle").hidden=!visible;
        if(!visible)return;
        const speaker="최근 대화 · "+d.name;if($("speaker-name").textContent!==speaker)$("speaker-name").textContent=speaker;
        if($("dialogue").textContent!==d.text)$("dialogue").textContent=d.text;
    }

    renderOverlay(){
        const g=this.g,s=g.stage,r=g.run,sig=[g.phase,s.id,g.data.loops,g.data.tutorialDone,!!g.tutorial,g.serial,g.limit].join(".");
        if(sig===this.overlaySignature)return;this.overlaySignature=sig;
        $("overlay").hidden=g.phase==="home"||g.canMove||g.phase==="inspecting";
        let title="",desc="",btn="근무 시작";
        const secondary=$("secondary-start"),chain=$("result-chain");secondary.hidden=true;chain.hidden=true;chain.replaceChildren();
        if(g.phase==="ready"){
            title=g.data.tutorialDone?"오늘은 평범한 밤일까요?":"처음 출근하셨나요?";
            desc=g.data.tutorialDone?g.limit+"초 동안 매장에서 일하며 서로 다른 사건을 해결하세요. 기억 노트로 단서를 비교하고 작은 행동으로 미래를 바꿔 보세요.":"시간 제한 없이 이동, 계산, 재고 정리, 현장 추리까지 연습하고 "+g.limit+"초 실전 근무를 시작해요.";
            btn=g.data.tutorialDone?"근무 시작":"튜토리얼 시작";
            secondary.hidden=false;secondary.textContent=g.data.tutorialDone?"튜토리얼 다시 하기":"바로 근무하기";
        }
        if(g.phase==="tutorialComplete"){
            title="첫 근무 연습 완료!";
            desc="진술을 듣고, 증거를 비교하고, 직접 전달하는 방법을 익혔어요. 이제 "+g.data.limit+"초 실전에서 스스로 단서를 찾으세요. 연습은 플레이 기록에 포함되지 않습니다.";
            btn=g.storyMode&&["work","travel"].includes(g.activeStory?.phase)?"처음 화면으로":"실전 근무 시작";secondary.hidden=false;secondary.textContent=g.storyMode?"처음 화면으로 돌아가기":"스테이지 선택으로 돌아가기";
        }
        if(g.phase==="paused"){title="시간이 멈췄어요";desc=g.visiting?"손님 방문을 잠시 멈췄어요.":g.travelling?"거리 이동을 잠시 멈췄어요.":g.tutorial?"연습을 잠시 멈췄어요. 계속하면 멈춘 시점부터 이어집니다.":"남은 시간 "+Math.ceil(g.limit-g.elapsed)+"초. 계속하면 멈춘 시점부터 이어집니다.";btn=g.visiting?"방문 계속":g.travelling?"이동 계속":g.tutorial?"연습 계속":"근무 계속";}
        if(g.storyMode&&!g.tutorial&&["success","failure"].includes(g.phase)){
            if(g.activeStory?.phase!=="travel"){$("overlay").hidden=true;return;}
            title=r.result.result==="완벽"?"완벽한 근무 완료!":g.phase==="success"?"근무 성공!":"근무 실패";
            desc=(r.result.early?"모든 목표 달성 · "+r.elapsed.toFixed(1)+"초 만에 조기 종료\n":"")+r.result.reason+" · "+r.result.score.toLocaleString()+"점\n"+(penaltyText(g.activeStory.path.at(-1)?.penalty)||"추가 인수인계 없이 퇴근합니다.")+"\n근무 연락을 확인하고 출입구로 나가세요.";
            const o=g.activeStory.path.at(-1);
            desc+="\n매출 "+won(o.revenue)+" / "+won(SALES_TARGET)+(o.salesTargetMet?" · 목표 달성: 다음 매장 물류 +1":"")+"\n알바비 +"+won(o.wage)+" · 내 지갑 "+won(g.activeStory.wallet);
            btn="퇴근하기 · 출입구로 이동";chain.hidden=true;
            if(g.phase==="failure"){desc="실패 원인\n"+r.result.reason;secondary.hidden=false;secondary.textContent="같은 근무 다시 하기";}
            else desc=r.result.reason+"\n알바비 +"+won(o.wage)+" · 내 지갑 "+won(g.activeStory.wallet)+"\n"+(o.salesTargetMet?"매출 보너스 +500원 포함 · 다음 근무 재고 상자 +1":"매출 보너스 미달 · 근무 성공 여부와는 무관");
            $("overlay-eyebrow").textContent=s.store;$("overlay-title").textContent=title;$("overlay-description").textContent=desc;$("start").textContent=btn;return;
        }
        if(g.phase==="success"||g.phase==="failure"){
            title=r.result.result==="완벽"?"완벽한 시간선":g.phase==="success"?"미래가 바뀌었다!":"오늘은 끝나지 않았다";
            desc=(r.result.early?"모든 목표 달성 · "+r.elapsed.toFixed(1)+"초 만에 조기 종료\n":"")+r.result.reason+" · "+r.result.score.toLocaleString()+"점";
            btn="같은 매장 다시 근무";
            chain.hidden=true;
            if(g.phase==="success"){
                btn="퇴근하기 · 출입구로 이동 →";secondary.hidden=false;secondary.textContent="같은 매장 다시 근무";
            }else{
                title="근무 실패";desc="실패 원인\n"+r.result.reason;btn="같은 매장 다시 근무";
            }
            if(!g.data.reduced){$("flash").classList.remove("active");void $("flash").offsetWidth;$("flash").classList.add("active");}
        }
        $("overlay-eyebrow").textContent=s.store+" · "+s.title;
        $("overlay-title").textContent=title;$("overlay-description").textContent=desc;$("start").textContent=btn;
        chain.scrollTop=0;
    }

    paperTable(){return evidenceTable(this.g);}
    renderInspection(){return renderInspection(this);}
    open(type){
        const g=this.g,m=$("modal"),content=$("modal-content");
        if(m.open)return;
        this.modalType=type;this.resumeOnClose=g.canMove;
        if(this.resumeOnClose)g.pause();
        content.replaceChildren();
        $("modal-title").textContent={notes:"기억 노트",settings:"설정",help:"게임 규칙",test:"플레이 테스트",phone:"근무 연락"}[type];
        if(type==="phone"){
            content.append(node("p","현재 "+clockLabel(g.worldClock)+" · "+PERIOD_NAMES[period(g.worldClock)]));
            const messages=workMessages(g.activeStory,g.stores);
            if(!messages.length)content.append(node("p","새로운 근무 연락은 아직 없어요. 현재 근무를 마치면 확인해 보세요.","note-card"));
            for(const msg of messages){const card=node("article","","note-card");card.append(node("strong",msg.from),node("p",msg.message),node("small","근무 가능 시간 · "+msg.hours));content.append(card);}
            if(messages.length)content.append(node("p","연락을 받은 매장으로 직접 걸어가세요. 아직 근무 시간이 아니라면 문 앞에서 E로 기다린 뒤 입장할 수 있어요."));
        }
        if(type==="notes"){
            content.append(node("p","현장에서 확인한 정보와 지난 시간선의 기억을 연결해 보세요."));
            const fields={claim:"손님 진술",witness:"목격자 증언",notice:"매장 안내문",...(g.run?.case.kind==="sign"?{route:"공식 배차표"}:{})};
            const clues=g.run?.clues||{};
            for(const [k,label] of Object.entries(fields)){
                const card=node("div","","note-card");
                card.append(node("strong",label),node("p",knownClue(g,k)||"아직 확인하지 않았어요."));
                content.append(card);
            }
            if(g.run){content.append(node("strong","확인한 증거"),this.paperTable());}
            const other=g.notes.filter(n=>!Object.values(clues).includes(n));
            if(other.length){content.append(node("strong",g.tutorial?"연습 중 발견한 기억":"이전 단서와 기억"));for(const n of other)content.append(node("p",n,"note-card"));}
            content.append(node("p",g.tutorial?"연습 중 발견한 단서는 본편에 저장되지 않습니다.":"발견한 단서는 다음 시간선에도 남습니다."));
        }
        if(type==="help"&&g.storyMode){
            for(const t of ["캐릭터를 골라 첫 편의점에서 근무하세요. 손님을 응대하고 상품을 정리하면서 사건을 발견하세요.","WASD로 전후좌우 이동, ←/→로 좌우 회전, ↑/↓로 전진·후진, PgUp/PgDn으로 위·아래 보기, Shift 달리기, E 상호작용, Q 손에 든 물건 조사, F 내려놓기, V 시점 변경, P 근무 연락, ESC 일시정지. 마우스 시점 버튼을 한 번 누르면 마우스 이동만으로 회전하고 Esc로 해제해요. 드래그로도 회전할 수 있어요. 바닥 클릭으로 이동하지 않아요. 대상 가까이에서 E 또는 고정된 화면 아래 행동 버튼을 누르세요. 설정에서 대상 위 이름표를 선택할 수도 있어요.","2분 동안 사건 해결, 사건 손님 결제, 목격자 부탁을 모두 마치면 즉시 퇴근해요. 사건을 해결하면 성공입니다. 계산대 안에서 계산하고 재고가 비면 창고에서 상자를 가져와 진열하세요. 오픈 청소는 도구 보관대의 빗자루로 두 번 쓸고 모은 쓰레기를 주워 쓰레기통에 버리세요. 마감 청소는 물걸레로 세 번 닦습니다. 각 청소는 선택 업무로 300점 보너스, 직원 화장실과 생수대는 빈손으로 E를 눌러 이용할 수 있어요. 손님의 말과 실제 물건을 확인해 스스로 판단하세요. 조사 화면에서는 시간이 멈춰요.","매출 3,000원은 선택 보너스 목표이며 실패 조건이 아니에요. 기본 알바비 1,000원에 매출의 10%가 지급되고 목표 달성 시 500원과 다음 매장 물류 상자 +1이 추가돼요. 알바비는 지갑에 쌓이고, 거리 자판기에서 700원으로 다음 매장 음료 +1을 살 수 있어요. 병원 회복 서비스 및 편의점 손님 방문에도 지갑을 사용할 수 있어요. 근무가 끝나면 출입구로 나가세요. 이전 행동에 따라 갈 수 있는 편의점이 달라집니다. 상단의 근무 연락과 매장 간판을 확인하세요. 게임 속 시간이 흐르며 새벽상점은 00:00~06:00에만 근무할 수 있어요. 문 앞에서 E로 다음 근무 시간까지 기다리고 다시 E로 입장하세요. 미해결 사건, 미결제 손님, 소란은 추가 시간과 다음 매장 재고에 영향을 줍니다. 두 번 연속 아무 업무도 해결하지 못하면 이야기가 끊길 수 있어요.","이야기 하나가 끝나면 다른 캐릭터나 같은 캐릭터로 새로 시작할 수 있어요. 발견한 엔딩과 기록은 같은 브라우저에 남습니다. 진행 중인 근무와 이전 근무의 결과는 자동 저장됩니다. 저장된 값이 손상되면 해당 근무만 다시 시작할 수 있어요."])content.append(node("p",t));
        }else if(type==="help"){
            for(const t of [
                g.limit+"초 동안 편의점에서 일하며 각 매장의 사건을 해결하세요.",
                "시간선은 한 번의 근무에서 행동으로 만들어진 결과입니다. 같은 매장에 다시 출근하면 다른 미래를 만들 수 있고, 이전 단서는 기억 노트에 남습니다. 상단 근무 횟수는 시작한 실전 근무의 총 횟수예요.",
                "W/S 또는 ↑/↓는 전진·후진, A/D는 옆걸음이에요. ←/→는 좌우 회전입니다. WASD와 방향키를 함께 눌러 이동하면서 둘러볼 수 있어요. 키를 놓으면 바로 멈춰요. 설정에서 회전 속도를 변경할 수 있어요. Shift 달리기 · E 상호작용.",
                "마우스 왼쪽 또는 오른쪽 버튼을 누른 채 드래그하면 캐릭터와 카메라 방향을 조정합니다. V로 근접·눈높이·넓은 시점 전환. Page Up/Down으로 위아래를 바라봅니다. 지도로 창문과 물건 위치를 확인하고 WASD로 직접 이동하세요. 바닥 및 물체 클릭은 이동·행동을 실행하지 않아요.",
                "Q로 손에 든 사건 물건을 확대 조사, F로 내려놓기, Tab으로 기억 노트, ESC로 창 닫기 또는 일시정지.",
                "근무: 계산대 안쪽에서 E로 결제. 품절되면 창고에서 상자를 집어 냉장고에 진열하세요.",
                "추리: 실전에서는 시작할 때부터 증거 물건이 매장에 놓여 있어 먼저 조사해도 됩니다. 첫 매장은 분실물 보관대의 서류, 두 번째는 창고 예약 케이크 보관대의 상자, 세 번째는 계산대의 공식 배차표를 조사하세요. 손님·목격자·안내문 정보도 비교하세요.",
                "조사 화면과 기억 노트에서는 시간이 멈춥니다. E 또는 클릭으로 물건을 뒤집고, 확인한 후보를 집으세요.",
                "심화 모드는 후보 5개와 추가 확인 조건이 있으며, 재근무할 때 사건 내용이 바뀝니다. 모든 매장을 해결하면 최종 엔딩이 열려요. 사건 해결, 주요 손님 결제, 배달원 도움을 모두 마치면 제한 시간이 남아 있어도 완벽한 시간선으로 즉시 종료합니다. 일부 목표만 달성하면 남은 시간 동안 계속 근무합니다. 이전 기억은 유지되지만 물건과 매장은 초기 상태로 돌아갑니다.",
                "성공하면 퇴근 버튼 또는 Enter/Space를 누르고 출입구로 걸어 나오세요. 거리를 이동해 다음 매장 입구에서 E로 근무를 시작합니다. 근무 중에는 외부 하역장까지만 이동할 수 있어요.",
                "2단계부터 외부 물류 하역장에서 상자를 집어 창고에 적재하고 취식 손님이 버린 쓰레기를 E로 청소하면 보너스를 얻습니다. 3단계 항의 손님은 시간이 지나면 상품을 떨어뜨리고 나갈 수 있으니 가까이 가서 E로 응대하세요. 추가 업무는 사건 해결을 대체하지 않습니다.",
                "단계 선택 메뉴로 언제든 다른 매장을 선택할 수 있어요."
            ])content.append(node("p",t));
        }
        if(type==="settings"){
            const row=node("label","","setting");
            const check=document.createElement("input");check.type="checkbox";check.checked=g.data.reduced;
            check.onchange=()=>{g.data.reduced=check.checked;g.save();this.render();};
            row.append(node("span","화면 연출 줄이기"),check);
            const turnRow=node("label","","setting");
            const turnSelect=document.createElement("select");
            turnSelect.id="turn-speed";turnSelect.setAttribute?.("aria-label","키보드 회전 속도");
            for(const speed of TURN_SPEEDS){
                const opt=node("option",({60:"느리게",90:"보통",120:"보통",135:"기본",150:"빠르게",180:"매우 빠르게"})[speed]+" · "+speed+"°/초");
                opt.value=String(speed);turnSelect.append(opt);
            }
            turnSelect.value=String(validTurnSpeed(g.data.turnSpeed));
            turnSelect.onchange=()=>{g.data.turnSpeed=validTurnSpeed(Number(turnSelect.value));g.save();this.render();};
            turnRow.append(node("span","키보드 회전 속도"),turnSelect);
            const walkRow=node("label","","setting");
            const walkSelect=document.createElement("select");
            walkSelect.id="walk-speed";walkSelect.setAttribute?.("aria-label","걷기 속도");
            for(const factor of WALK_FACTORS){
                const opt=node("option",({.6:"느리게",.75:"보통",.9:"빠르게 (기본)",1.1:"매우 빠르게"})[factor]+" · "+Math.round(factor/.6*100)+"%");
                opt.value=String(factor);walkSelect.append(opt);
            }
            walkSelect.value=String(validWalkFactor(g.data.walkFactor));
            walkSelect.onchange=()=>{g.data.walkFactor=validWalkFactor(Number(walkSelect.value));g.save();this.render();};
            walkRow.append(node("span","걷기 속도"),walkSelect);
            content.append(turnRow,walkRow,node("p","WASD는 전후좌우 이동, 방향키 ←/→는 좌우 회전, ↑/↓는 전진·후진입니다. 마우스 드래그는 시점 회전만 합니다. 누르는 동안 일정한 속도로 움직이고 떼면 바로 멈춥니다."),row);
            for(const [key,label,info] of [["comfort","편안한 움직임","마우스 감도를 낮추고 걷는 몸·손의 흔들림을 제거합니다."],["worldNames","대상 위 이름표 따라가기","기본은 꺼짐. 매장·상품·손님 이름은 고정 안내판에 계속 표시합니다."]]){
                const group=node("label","","setting"),toggle=document.createElement("input");toggle.type="checkbox";toggle.checked=!!g.data[key];toggle.onchange=()=>{g.data[key]=toggle.checked;g.save();this.render();};group.append(node("span",label),toggle);content.append(group,node("p",info));
            }
            const explanation=node("details","","setting-explanation");
            explanation.append(node("summary","어떤 효과가 줄어드나요?"),node("p","켜면 걷는 캐릭터의 흔들림과 결과 화면의 빛 번쩍임 같은 시각 효과를 줄입니다. 이동 속도, 회전 속도, 제한 시간과 난이도는 그대로예요."));
            content.append(explanation);
            const audioSettings=node("section","","audio-settings");
            audioSettings.append(node("h3","소리"));
            for(const [key,label] of [["music","배경음악"],["effects","효과음"]]){
                const enabled=key+"Enabled",volume=key+"Volume";
                const group=node("div","","audio-setting-group"),toggle=node("label","","setting");
                const on=document.createElement("input");on.type="checkbox";on.id=key+"-enabled";on.checked=g.data[enabled];
                const slider=document.createElement("input");slider.type="range";slider.id=key+"-volume";slider.min="0";slider.max="100";slider.step="1";slider.value=String(g.data[volume]);slider.disabled=!on.checked;
                slider.setAttribute?.("aria-label",label+" 볼륨");
                const value=node("output",slider.value+"%","volume-value");
                on.onchange=()=>{g.data[enabled]=on.checked;slider.disabled=!on.checked;g.save();};
                slider.oninput=()=>{g.data[volume]=Number(slider.value);value.textContent=slider.value+"%";g.save();};
                toggle.append(node("span",label),on);
                const controls=node("label","","audio-volume");controls.append(node("span","볼륨"),slider,value);
                group.append(toggle,controls);audioSettings.append(group);
            }
            content.append(audioSettings,button("모든 저장 데이터 초기화",()=>{
                if(confirm("현재 이야기와 엔딩, 발견 기록, 설정을 모두 지울까요?")){
                    this.resumeOnClose=false;g.resetData();if(g.storyMode)this.storyView.show("home");m.close();
                }
            }));
        }
        if(type==="test"){
            content.append(node("p","추리 난이도(후보 수)만 변경됩니다. 제한 시간은 120초로 고정됩니다. 같은 매장의 첫 근무를 10회씩 비교하세요."));
            const label=node("label","난이도 설정 (다음 판부터) ","setting");
            const sel=document.createElement("select");
            for(const w of [3,5]){const o=node("option",w===3?"기본 · 후보 3개":"심화 · 후보 5개");o.value=w;sel.append(o);}
            sel.value=g.data.complexity;sel.onchange=()=>{g.data.complexity=Number(sel.value);g.data.limit=120;g.save();};
            label.append(sel);content.append(label);
            const table=document.createElement("table");
            for(const row of [["추리 후보","판 수","성공","점수 중앙값","조사 후보 중앙값"],...[3,5].map(w=>{
                const a=g.data.records.filter(r=>r.stage===g.stage.id&&r.complexity===w&&r.limit===120&&r.wait===30&&!r.continued);
                return [w+"개",a.length+"/10",a.filter(r=>r.result!=="실패").length,median(a.map(r=>r.score)),median(a.map(r=>r.inspections??0))];
            })]){
                const tr=document.createElement("tr");
                row.forEach(v=>tr.append(node("td",String(v))));table.append(tr);
            }
            content.append(table);
            content.append(button("전체 플레이 기록 CSV 내려받기",()=>{
                const rows=[["stage","limit","wait","complexity","variant","wrongReturns","inspections","score","duration","result","reason"],
                    ...g.data.records.map(r=>[r.stage,r.limit,r.wait,r.complexity??"",r.variant??"",r.wrongReturns??"",r.inspections??"",r.score,r.duration,r.result,r.reason])];
                const csv="\uFEFF"+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\n");
                const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
                const a=document.createElement("a");a.href=url;a.download="butterfly-mart-tests.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
            }));
            const result=node("p","");
            content.append(button("빈 값·손상 값 복구 검사",()=>{
                const ok=decode(null).best===0&&decode("{broken").loops===0&&decode('{"version":1,"records":"bad"}').records.length===0;
                result.textContent=ok?"통과: 잘못된 저장값을 기본값으로 복구. 실제 기록은 변경하지 않았습니다.":"실패: 저장 로직 확인 필요.";
            }),result,node("p","세션의 유효 상호작용 입력 횟수: "+g.inputCount));
        }
        m.showModal();this.render();
    }

    togglePhone(){if($("modal").open){if(this.modalType==="phone")$("modal").close();}else this.open("phone");}
    toggleNotes(){
        if($("modal").open){if(this.modalType==="notes")$("modal").close();}
        else this.open("notes");
    }
}
