import {isPaper} from "./cases.js?v=7.0";
import {renderInspection,evidenceTable,knownClue} from "./inspection-view.js?v=7.0";
import {STAGES} from "./stages/index.js?v=7.0";
import {decode} from "./storage.js?v=7.0";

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
        this.g=game;this.mapStage=0;this.mapOpen=true;this.dialogSignature="";
        this.logSignature="";this.overlaySignature="";this.resumeOnClose=false;this.inspectionSignature="";this.modalType="";
        for(const [i,s] of STAGES.entries()){
            const o=node("option",s.id+". "+s.store);o.value=i;$("stage-select").append(o);
        }
        $("stage-select").onchange=e=>{game.switchStage(Number(e.target.value));e.target.blur();};
        $("previous-stage").onclick=()=>game.switchStage(game.stageIndex-1);
        $("next-stage").onclick=()=>game.switchStage(game.stageIndex+1);
        $("start").onclick=()=>{
            if(game.phase==="paused")game.resume();
            else if(game.phase==="success"&&game.stageIndex<STAGES.length-1){game.switchStage(game.stageIndex+1);game.start();}
            else if(game.phase==="ready"&&!game.data.tutorialDone)game.startTutorial();
            else game.start();
        };
        $("secondary-start").onclick=()=>{
            if(game.phase==="success"&&game.stageIndex<STAGES.length-1)game.start();
            else if(game.tutorial)game.exitTutorial();
            else if(game.data.tutorialDone)game.startTutorial();else game.start();
        };
        $("tutorial").onclick=()=>game.tutorial?game.exitTutorial():game.startTutorial();
        $("guide-target").onclick=()=>{const id=game.tutorial?.view(game)?.target;if(id)game.navigate(id);};
        $("pause").onclick=()=>game.phase==="paused"?game.resume():game.pause();
        $("interact").onclick=()=>game.interact();
        $("inspect-held").onclick=()=>{game.inspectHeld();this.render();};
        $("inspection-close").onclick=()=>{game.closeInspection();this.render();};
        $("drop").onclick=()=>game.drop();
        $("map-toggle").onclick=()=>this.toggleMap();
        $("rotate-left").onclick=()=>game.rotate(Math.PI/4);
        $("view-mode").onclick=()=>{game.toggleView();this.render();};
        $("map-window").onclick=()=>game.navigate("window");
        $("rotate-right").onclick=()=>game.rotate(-Math.PI/4);
        for(const id of ["notes","settings","help","test"])$(id).onclick=()=>this.open(id);
        $("close-modal").onclick=()=>$("modal").close();
        $("modal").addEventListener("close",()=>{
            if(this.resumeOnClose)game.resume();
            this.resumeOnClose=false;this.modalType="";
        });
        this.render();
    }

    render(){
        const g=this.g,s=g.stage,r=g.run,i=r?.inventory;
        $("episode").textContent="EPISODE "+String(s.id).padStart(2,"0");
        $("episode-title").textContent=s.title;
        $("store-name").textContent=s.store;
        $("stage-select").value=g.stageIndex;
        $("stage-select").disabled=!!g.tutorial||g.phase==="inspecting";
        $("previous-stage").disabled=!!g.tutorial||g.phase==="inspecting"||g.stageIndex===0;
        $("next-stage").disabled=!!g.tutorial||g.phase==="inspecting"||g.stageIndex===STAGES.length-1;
        const time=Math.ceil(Math.max(0,g.limit-g.elapsed));
        $("time").textContent=g.tutorial?"연습 · ∞":String(Math.floor(time/60)).padStart(2,"0")+":"+String(time%60).padStart(2,"0");
        $("time-bar").style.width=g.tutorial?"100%":(time/g.limit*100)+"%";
        $("time-bar").classList.toggle("urgent",!g.tutorial&&time<=15);
        $("loop").textContent=g.data.loops||1;
        $("money").textContent=money(i?.money||0);
        $("status").textContent={ready:"대기",running:"근무 중",paused:"일시정지",inspecting:"조사 중",success:"성공",failure:"실패",tutorialComplete:"연습 완료"}[g.phase];
        $("mission-description").textContent=g.tutorial?"연습에서는 시간이 부족해도 실패하지 않아요.":g.phase==="success"?"근무 완료! 다시 시작하거나 다음 매장으로 이동하세요.":g.phase==="failure"?"근무 종료 · 다시 시작할 수 있어요.":r?.returned?"사건 해결! 다른 목표를 완료하면 즉시 근무가 끝나요.":g.limit+"초 근무 · 각 매장의 사건을 해결해 미래를 바꿔요.";
        $("inventory").textContent=g.hand;
        $("inspect-held").hidden=!i?.hand||g.phase!=="running";
        $("stock-count").textContent=s.drink+" "+(i?.drinks??[0,2,1][g.stageIndex])+"개";
        $("queue-count").textContent="계산 대기 "+(r?.queue.length||0)+"명";
        $("tutorial").textContent=g.tutorial?"연습 종료":"연습하기";
        $("tutorial").disabled=!g.tutorial&&["running","paused","inspecting"].includes(g.phase);
        this.renderGuide();this.renderMap();
        $("drop").disabled=g.phase!=="running"||!i?.hand;
        $("rotate-left").disabled=$("rotate-right").disabled=g.phase!=="running";
        $("view-mode").textContent=g.data.view==="third"?"V · 3인칭":"V · 1인칭";
        $("crosshair").hidden=g.data.view==="third"||g.phase!=="running";
        $("notes").textContent="Tab · 기억 노트 "+g.notes.length;
        $("pause").textContent=g.phase==="paused"?"계속":"일시정지";
        $("pause").disabled=!["running","paused"].includes(g.phase);
        const p=g.nearest();
        $("interact").disabled=g.phase!=="running"||!p;
        $("interact").textContent=p?"E · "+g.hint(p.id):"E · 상호작용";
        $("interaction-hint").classList.toggle("available",!!p&&g.phase==="running"&&!g.pending);
        $("interaction-hint").textContent=g.pending?"이동 중 · WASD로 취소":
            p?"[E] "+p.name+" · "+g.hint(p.id):"WASD 이동 · 마우스 오른쪽 드래그로 시점 회전";
        $("toast").hidden=!g.toast||Date.now()>g.toastUntil;
        $("toast").textContent=g.toast;
        document.body.classList.toggle("reduce",g.data.reduced);
        this.renderDialogue();this.renderOverlay();this.renderInspection();
    }

    renderGuide(){
        const g=this.g,r=g.run,v=g.tutorial?.view(g);
        const running=g.phase==="running";
        $("guide-card").hidden=!running;
        if(!running)return;
        const label=$("guide-label"),title=$("guide-title"),desc=$("guide-text"),target=$("guide-target");
        target.hidden=true;$("case-progress").hidden=true;
        if(v){
            label.textContent="첫 출근 · "+v.chapter;
            title.textContent=v.title;desc.textContent=v.text;
            const p=v.target&&g.point(v.target);
            if(p){
                target.hidden=false;
                const distance=Math.hypot(p.x-g.player.x,p.z-g.player.z);
                target.textContent="↗ "+p.name+" · "+(distance<1.4?"가까이 도착":distance.toFixed(1)+"m")+" · 클릭해 이동/행동";
            }
        }else{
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
        }
    }
    toggleMap(){this.mapOpen=!this.mapOpen;this.renderMap();}
    renderMap(){
        const g=this.g,l=g.layout,f=$("map-floor");
        f.hidden=!this.mapOpen;$("map-shortcuts").hidden=!this.mapOpen;$("map-window").disabled=g.phase!=="running";$("map-toggle").textContent=this.mapOpen?"접기 −":"펼치기 +";
        if(this.mapStage!==g.stage.id){
            this.mapStage=g.stage.id;f.replaceChildren();
            const pct=(x,z)=>[100*(x+8.55)/17.1,100*(z+6.45)/12.9];
            const box=(x,z,w,d,label,cls)=>{
                const e=node("div",label,"map-zone "+cls),[a,b]=pct(x,z);
                e.style.left=a+"%";e.style.top=b+"%";e.style.width=(w/17.1*100)+"%";e.style.height=(d/12.9*100)+"%";f.append(e);
            };
            box(-6.65,-4.48,3.65,3.9,"창고","staff");
            box(l.stock.x,l.stock.z,2.25,1.1,g.stage.drink+" 재고","stock");
            for(const o of l.coolers)box(o.x,o.z,o.w,o.d,o.id==="coffee"?g.stage.drink:o.id==="food"?"간편식":"음료",o.id==="coffee"?"coffee":"cool");
            for(const o of l.shelves)box(o.x,o.z,o.w,o.d,({noodles:"라면",snacks:"과자",supplies:"생활",gift:"시즌",bread:"빵"})[o.id],"shelf");
            box(l.counter.x,l.counter.z,l.counter.w,l.counter.d,"계산대","counter");
            box(l.entrance.x,6.0,2,.42,"입구","door");
            box(-2.05,5.87,1.75,.45,"안내문","notice");
            box(l.lost.x,l.lost.z,1.2,.95,g.stage.id===1?"분실물":"보관대","notice");
            if(g.stage.id===2)box(l.stockSide.x,l.stockSide.z,1.2,1.35,"예약케이크","notice");
            if(g.stage.id===3)box(l.item.x,l.item.z,1.1,.72,"배차표","notice");
            this.mapTarget=node("div","◎","map-target");f.append(this.mapTarget);
            this.mapPlayer=node("div","▲","map-player");f.append(this.mapPlayer);
        }
        if(this.mapTarget){
            const id=g.tutorial?.view(g)?.target,p=id&&g.point(id);
            this.mapTarget.hidden=!p||g.phase!=="running";
            if(p){this.mapTarget.style.left=(100*(p.x+8.55)/17.1)+"%";this.mapTarget.style.top=(100*(p.z+6.45)/12.9)+"%";}
        }
        if(this.mapPlayer){
            this.mapPlayer.style.left=(100*(g.player.x+8.55)/17.1)+"%";
            this.mapPlayer.style.top=(100*(g.player.z+6.45)/12.9)+"%";
            this.mapPlayer.style.transform="translate(-50%,-50%) rotate("+(-g.cameraAngle*180/Math.PI)+"deg)";
        }
    }
    renderDialogue(){
        const g=this.g,d=g.line;
        const visible=g.phase==="running"&&d&&d.until>g.elapsed;
        $("subtitle").hidden=!visible;
        if(!visible)return;
        $("speaker-name").textContent=d.name;
        $("dialogue").textContent=d.text;
    }

    renderOverlay(){
        const g=this.g,s=g.stage,r=g.run,sig=[g.phase,s.id,g.data.loops,g.data.tutorialDone,!!g.tutorial,g.serial,g.limit].join(".");
        if(sig===this.overlaySignature)return;this.overlaySignature=sig;
        $("overlay").hidden=["running","inspecting"].includes(g.phase);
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
            btn="실전 근무 시작";secondary.hidden=false;secondary.textContent="스테이지 선택으로 돌아가기";
        }
        if(g.phase==="paused"){title="시간이 멈췄어요";desc=g.tutorial?"연습을 잠시 멈췄어요. 계속하면 멈춘 시점부터 이어집니다.":"남은 시간 "+Math.ceil(g.limit-g.elapsed)+"초. 계속하면 멈춘 시점부터 이어집니다.";btn=g.tutorial?"연습 계속":"근무 계속";}
        if(g.phase==="success"||g.phase==="failure"){
            title=r.result.result==="완벽"?"완벽한 시간선":g.phase==="success"?"미래가 바뀌었다!":"오늘은 끝나지 않았다";
            desc=(r.result.early?"모든 목표 달성 · "+r.elapsed.toFixed(1)+"초 만에 조기 종료\n":"")+r.result.reason+" · "+r.result.score.toLocaleString()+"점";
            btn="같은 시간선 다시 근무";
            const keyEvents=r.result.chain.filter(e=>!["sale-regular","sale-visitor"].includes(e.type));
            chain.hidden=false;
            if(keyEvents.length===1)chain.append(node("li","단서와 행동이 미래로 이어지지 않았어요."));
            for(const e of keyEvents)chain.append(node("li",String(e.time).padStart(2,"0")+"초 · "+e.text));
            if(g.phase==="success"&&g.stageIndex<STAGES.length-1){btn="다음 시간선 근무 · "+STAGES[g.stageIndex+1].store+" →";secondary.hidden=false;secondary.textContent="같은 시간선 다시 근무";}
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
        this.modalType=type;this.resumeOnClose=g.phase==="running";
        if(this.resumeOnClose)g.pause();
        content.replaceChildren();
        $("modal-title").textContent={notes:"기억 노트",settings:"설정",help:"게임 규칙",test:"플레이 테스트"}[type];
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
        if(type==="help"){
            for(const t of [
                g.limit+"초 동안 편의점에서 일하며 각 매장의 사건을 해결하세요.",
                "WASD 이동 · Shift 달리기 · E는 가까운 대상과 상호작용(대화, 계산, 집기, 조사, 전달)입니다.",
                "마우스 오른쪽 버튼을 누른 채 드래그하면 상하좌우 시점 회전. V로 1인칭/3인칭 전환. 지도에서 창문 위치로 이동할 수 있어요. 바닥 또는 대상 클릭으로 직접 이동/행동할 수도 있어요.",
                "Q로 손에 든 사건 물건을 확대 조사, F로 내려놓기, Tab으로 기억 노트, ESC로 창 닫기 또는 일시정지.",
                "근무: 계산대 안쪽에서 E로 결제. 품절되면 창고에서 상자를 집어 냉장고에 진열하세요.",
                "추리: 실전에서는 시작할 때부터 증거 물건이 매장에 놓여 있어 먼저 조사해도 됩니다. 첫 매장은 분실물 보관대의 서류, 두 번째는 창고 예약 케이크 보관대의 상자, 세 번째는 계산대의 공식 배차표를 조사하세요. 손님·목격자·안내문 정보도 비교하세요.",
                "조사 화면과 기억 노트에서는 시간이 멈춥니다. E 또는 클릭으로 물건을 뒤집고, 확인한 후보를 집으세요.",
                "사건 해결, 주요 손님 결제, 배달원 도움을 모두 마치면 제한 시간이 남아 있어도 완벽한 시간선으로 즉시 종료합니다. 일부 목표만 달성하면 남은 시간 동안 계속 근무합니다. 이전 기억은 유지되지만 물건과 매장은 초기 상태로 돌아갑니다.",
                "단계 선택 메뉴로 언제든 다른 매장으로 이동할 수 있어요."
            ])content.append(node("p",t));
        }
        if(type==="settings"){
            const row=node("label","","setting");
            const check=document.createElement("input");check.type="checkbox";check.checked=g.data.reduced;
            check.onchange=()=>{g.data.reduced=check.checked;g.save();this.render();};
            row.append(node("span","움직임 및 플래시 효과 줄이기"),check);
            content.append(row,button("모든 저장 데이터 초기화",()=>{
                if(confirm("모든 기억과 기록을 지울까요?")){
                    this.resumeOnClose=false;g.resetData();m.close();
                }
            }));
        }
        if(type==="test"){
            content.append(node("p","전체 근무 제한 시간만 변경됩니다. 같은 스테이지에서 10회씩 플레이하세요."));
            const label=node("label","난이도 설정 (다음 판부터) ","setting");
            const sel=document.createElement("select");
            for(const w of [60,45]){const o=node("option",w+"초");o.value=w;sel.append(o);}
            sel.value=g.data.limit;sel.onchange=()=>{g.data.limit=Number(sel.value);g.save();};
            label.append(sel);content.append(label);
            const table=document.createElement("table");
            for(const row of [["제한 시간","판 수","성공","점수 중앙값"],...[60,45].map(w=>{
                const a=g.data.records.filter(r=>r.stage===g.stage.id&&r.limit===w);
                return [w+"초",a.length+"/10",a.filter(r=>r.result!=="실패").length,median(a.map(r=>r.score))];
            })]){
                const tr=document.createElement("tr");
                row.forEach(v=>tr.append(node("td",String(v))));table.append(tr);
            }
            content.append(table);
            content.append(button("전체 플레이 기록 CSV 내려받기",()=>{
                const rows=[["stage","limit","wait","score","duration","result","reason"],
                    ...g.data.records.map(r=>[r.stage,r.limit,r.wait,r.score,r.duration,r.result,r.reason])];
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

    toggleNotes(){
        if($("modal").open){if(this.modalType==="notes")$("modal").close();}
        else this.open("notes");
    }
}
