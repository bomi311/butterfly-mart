import {isPaper,markSymbol} from "./cases.js";
import {STAGES} from "./stages/index.js";
import {decode} from "./storage.js";
import {DURATION} from "./game.js";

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
        this.logSignature="";this.overlaySignature="";this.resumeOnClose=false;this.inspectionSignature="";
        for(const [i,s] of STAGES.entries()){
            const o=node("option",s.id+". "+s.store);o.value=i;$("stage-select").append(o);
        }
        $("stage-select").onchange=e=>{game.switchStage(Number(e.target.value));e.target.blur();};
        $("previous-stage").onclick=()=>game.switchStage(game.stageIndex-1);
        $("next-stage").onclick=()=>game.switchStage(game.stageIndex+1);
        $("start").onclick=()=>{
            if(game.phase==="paused")game.resume();
            else if(game.phase==="ready"&&!game.data.tutorialDone)game.startTutorial();
            else game.start();
        };
        $("secondary-start").onclick=()=>game.tutorial?game.exitTutorial():game.data.tutorialDone?game.startTutorial():game.start();
        $("tutorial").onclick=()=>game.tutorial?game.exitTutorial():game.startTutorial();
        $("guide-target").onclick=()=>{const id=game.tutorial?.view(game)?.target;if(id)game.navigate(id);};
        $("pause").onclick=()=>game.phase==="paused"?game.resume():game.pause();
        $("interact").onclick=()=>game.interact();
        $("inspect-held").onclick=()=>{game.inspectHeld();this.render();};
        $("inspection-close").onclick=()=>{game.closeInspection();this.render();};
        $("drop").onclick=()=>game.drop();
        $("map-toggle").onclick=()=>this.toggleMap();
        $("rotate-left").onclick=()=>game.rotate(-Math.PI/4);
        $("rotate-right").onclick=()=>game.rotate(Math.PI/4);
        for(const id of ["notes","settings","help","test"])$(id).onclick=()=>this.open(id);
        $("close-modal").onclick=()=>$("modal").close();
        $("modal").addEventListener("close",()=>{
            if(this.resumeOnClose)game.resume();
            this.resumeOnClose=false;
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
        const time=Math.ceil(Math.max(0,DURATION-g.elapsed));
        $("time").textContent=g.tutorial?"연습 · ∞":String(Math.floor(time/60)).padStart(2,"0")+":"+String(time%60).padStart(2,"0");
        $("time-bar").style.width=g.tutorial?"100%":(time/DURATION*100)+"%";
        $("time-bar").classList.toggle("urgent",!g.tutorial&&time<=15);
        $("loop").textContent=g.data.loops||1;
        $("money").textContent=money(i?.money||0);
        $("status").textContent={ready:"대기",running:"근무 중",paused:"일시정지",inspecting:"조사 중",success:"성공",failure:"실패",tutorialComplete:"연습 완료"}[g.phase];
        $("mission-description").textContent=g.tutorial?"연습에서는 시간이 부족해도 실패하지 않아요.":r?.returned?"시간선이 바뀌었다! 남은 근무를 마치세요.":"60초 안에 잃어버린 물건을 주인에게 돌려주세요.";
        $("inventory").textContent=g.hand;
        $("inspect-held").hidden=!isPaper(i?.hand)||g.phase!=="running";
        $("stock-count").textContent=s.drink+" "+(i?.drinks??[0,2,1][g.stageIndex])+"개";
        $("queue-count").textContent="계산 대기 "+(r?.queue.length||0)+"명";
        $("tutorial").textContent=g.tutorial?"연습 종료":"연습하기";
        $("tutorial").disabled=!g.tutorial&&["running","paused","inspecting"].includes(g.phase);
        this.renderGuide();this.renderMap();
        $("drop").disabled=g.phase!=="running"||!i?.hand;
        $("rotate-left").disabled=$("rotate-right").disabled=g.phase!=="running";
        $("notes").textContent="기억 노트 "+g.notes.length;
        $("pause").textContent=g.phase==="paused"?"계속":"일시정지";
        $("pause").disabled=!["running","paused"].includes(g.phase);
        $("interact").disabled=g.phase!=="running";
        const p=g.nearest();
        $("interaction-hint").textContent=g.pending?"이동 중 · WASD로 취소":
            p?"[E] "+p.name+" · "+g.hint(p.id):"WASD 이동 · Q/R 카메라 회전";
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
        target.hidden=true;
        if(v){
            label.textContent="첫 근무 연습 · "+v.number+" / "+v.total;
            title.textContent=v.title;desc.textContent=v.text;
            const p=v.target&&g.point(v.target);
            if(p){
                target.hidden=false;
                const distance=Math.hypot(p.x-g.player.x,p.z-g.player.z);
                target.textContent="↗ "+p.name+" · "+(distance<1.4?"가까이 도착":distance.toFixed(1)+"m")+" · 클릭해 이동/행동";
            }
        }else{
            label.textContent="오늘의 사건";
            title.textContent=r.returned?"사건 해결!":r.clues.claim?"분실물의 주인을 찾아라":"근무하며 이상한 일을 발견하세요";
            desc.textContent=r.returned?"다른 손님도 도와 더 좋은 결말을 만들 수 있어요.":
                r.clues.claim?(Object.keys(r.observed).length?"서류를 뒤집어 번호와 도장을 비교하고 직접 건네세요. (I: 든 서류, N: 노트)":"손님 진술, 창문 안내문, 목격자 단서를 확인하세요. (N: 기억 노트)"):"재고를 채우고 계산하세요. 손님의 말과 행동이 사건의 실마리예요.";
        }
    }
    toggleMap(){this.mapOpen=!this.mapOpen;this.renderMap();}
    renderMap(){
        const g=this.g,l=g.layout,f=$("map-floor");
        f.hidden=!this.mapOpen;$("map-toggle").textContent=this.mapOpen?"M −":"M +";
        if(this.mapStage!==g.stage.id){
            this.mapStage=g.stage.id;f.replaceChildren();
            const pct=(x,z)=>[100*(x+8.55)/17.1,100*(z+6.45)/12.9];
            const box=(x,z,w,d,label,cls)=>{
                const e=node("div",label,"map-zone "+cls),[a,b]=pct(x,z);
                e.style.left=a+"%";e.style.top=b+"%";e.style.width=(w/17.1*100)+"%";e.style.height=(d/12.9*100)+"%";f.append(e);
            };
            box(-6.65,-4.48,3.65,3.9,"창고","staff");
            for(const o of l.coolers)box(o.x,o.z,o.w,o.d,o.id==="coffee"?g.stage.drink:o.id==="food"?"간편식":"음료",o.id==="coffee"?"coffee":"cool");
            for(const o of l.shelves)box(o.x,o.z,o.w,o.d,({noodles:"라면",snacks:"과자",supplies:"생활",gift:"시즌",bread:"빵"})[o.id],"shelf");
            box(l.counter.x,l.counter.z,l.counter.w,l.counter.d,"계산대","counter");
            box(l.entrance.x,6.0,2,.42,"입구","door");
            box(-2.05,5.87,1.75,.45,"안내문","notice");
            box(l.lost.x,l.lost.z,1.2,.95,"분실물","notice");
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
            this.mapPlayer.style.transform="translate(-50%,-50%) rotate("+(g.cameraAngle*180/Math.PI)+"deg)";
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
        const g=this.g,s=g.stage,r=g.run,sig=[g.phase,s.id,g.data.loops,g.data.tutorialDone,!!g.tutorial,g.serial].join(".");
        if(sig===this.overlaySignature)return;this.overlaySignature=sig;
        $("overlay").hidden=["running","inspecting"].includes(g.phase);
        let title="",desc="",btn="근무 시작";
        const secondary=$("secondary-start");secondary.hidden=true;
        if(g.phase==="ready"){
            title=g.data.tutorialDone?"오늘은 평범한 밤일까요?":"처음 출근하셨나요?";
            desc=g.data.tutorialDone?"60초 동안 매장에서 일하며 분실물 사건을 해결하세요. 기억 노트로 단서를 비교하고 작은 행동으로 미래를 바꿔 보세요.":"시간 제한 없이 이동, 계산, 재고 정리, 실제 분실물 추리까지 연습하고 60초 실전 근무를 시작해요.";
            btn=g.data.tutorialDone?"근무 시작":"튜토리얼 시작";
            secondary.hidden=false;secondary.textContent=g.data.tutorialDone?"튜토리얼 다시 하기":"바로 근무하기";
        }
        if(g.phase==="tutorialComplete"){
            title="첫 근무 연습 완료!";
            desc="진술을 듣고, 증거를 비교하고, 직접 전달하는 방법을 익혔어요. 이제 60초 실전에서 스스로 단서를 찾으세요. 연습은 플레이 기록에 포함되지 않습니다.";
            btn="실전 근무 시작";secondary.hidden=false;secondary.textContent="스테이지 선택으로 돌아가기";
        }
        if(g.phase==="paused"){title="시간이 멈췄어요";desc=g.tutorial?"연습을 잠시 멈췄어요. 계속하면 멈춘 시점부터 이어집니다.":"남은 시간 "+Math.ceil(DURATION-g.elapsed)+"초. 계속하면 멈춘 시점부터 이어집니다.";btn=g.tutorial?"연습 계속":"근무 계속";}
        if(g.phase==="success"||g.phase==="failure"){
            title=r.result.result==="완벽"?"완벽한 시간선":g.phase==="success"?"미래가 바뀌었다!":"오늘은 끝나지 않았다";
            desc=r.result.reason+" · "+r.result.score.toLocaleString()+"점. 발견한 기억은 다음 근무에도 유지됩니다."+ (g.phase==="success"?"\n해결한 단서: "+r.case.requested+" → "+r.case.code+" + "+r.case.mark+" 도장.":"");
            btn="다시 근무하기";
            if(!g.data.reduced){$("flash").classList.remove("active");void $("flash").offsetWidth;$("flash").classList.add("active");}
        }
        $("overlay-eyebrow").textContent=s.store+" · "+s.title;
        $("overlay-title").textContent=title;$("overlay-description").textContent=desc;$("start").textContent=btn;
    }

    paperTable(){
        const r=this.g.run,table=node("table","","paper-table");
        const head=node("tr","");
        for(const x of ["서류","앞면 번호","뒷면 도장"])head.append(node("th",x));
        table.append(head);
        for(const p of r.case.papers){
            const o=r.observed[p.id]||{},tr=node("tr","");
            for(const x of [p.label,o.code||"미확인",o.mark?markSymbol(o.mark)+" "+o.mark:"미확인"])tr.append(node("td",x));
            table.append(tr);
        }
        return table;
    }
    renderInspection(){
        const g=this.g,r=g.run,v=g.inspection,visible=g.phase==="inspecting"&&v;
        $("inspection").hidden=!visible;
        if(!visible){this.inspectionSignature="";return;}
        const sig=JSON.stringify([v,r.taken,r.observed,r.inventory.hand,r.clues]);
        if(sig===this.inspectionSignature)return;
        this.inspectionSignature=sig;
        const content=$("inspection-content"),clues=$("inspection-clues");
        content.replaceChildren();clues.replaceChildren();
        const redraw=fn=>()=>{fn();this.render();};
        if(v.kind==="tray"){
            $("inspection-title").textContent="분실물 현장";
            content.append(node("p","비슷한 서류들이 놓여 있습니다. 직접 하나씩 열어 앞면과 뒷면을 확인하세요.","inspection-instruction"));
            const tray=node("div","","paper-tray");
            for(const p of r.case.papers){
                const b=button("",redraw(()=>g.choosePaper(p.id)),"tray-paper");
                b.style.setProperty?.("--paper-color",r.case.color);b.disabled=!!r.taken[p.id];
                b.append(node("span",r.case.name,"paper-mini-title"),node("span",p.label,"paper-mini-label"),
                    node("small",r.taken[p.id]?"자리 비어 있음":g.paperRead(p.id)?"앞뒤 확인함":"클릭하여 조사"));
                tray.append(b);
            }
            content.append(tray);
            if(g.tutorial)content.append(node("p","양면 확인: "+r.case.papers.filter(p=>g.paperRead(p.id)).length+" / 3장","inspection-instruction"));
            if(r.inventory.hand)content.append(node("p","손에 "+g.hand+"이 있어요. 다른 물건을 집으려면 화면을 닫고 F로 내려놓으세요.","inspection-instruction"));
        }else if(v.kind==="notice"){
            $("inspection-title").textContent="창문 안내문";
            content.append(node("p","손님의 기억과 이 안내문의 정보를 대조하세요.","inspection-instruction"));
            const poster=node("div","","poster-sheet");
            poster.append(node("small","BUTTERFLY MART · 안내"),node("h3",r.case.noticeTitle));
            const table=node("table","","poster-table");
            const head=node("tr","");head.append(node("th",r.case.field),node("th","접수 번호"));table.append(head);
            for(const row of r.case.rows){const tr=node("tr","");for(const value of row)tr.append(node("td",value));table.append(tr);}
            poster.append(table,node("p","마지막 교통편 · 23:59","poster-footer"));
            content.append(poster);
        }else{
            const doc=g.paper(v.id),front=v.side==="front";
            $("inspection-title").textContent=doc.label+" · "+(front?"앞면":"뒷면");
            content.append(node("p",front?"접수 번호를 확인했어요. 서류를 뒤집으면 도장을 볼 수 있어요.":"도장을 확인했어요. 안내문에서 찾은 번호와 손님이 기억한 도장을 모두 비교하세요.","inspection-instruction"));
            const sheet=button("",redraw(()=>g.flipInspection()),"document-sheet "+(front?"front":"back"));
            sheet.style.setProperty?.("--paper-color",r.case.color);
            sheet.setAttribute?.("aria-label","서류 뒤집기");
            if(front)sheet.append(node("span","✦  "+r.case.name,"document-heading"),node("span","접수 번호","doc-meta"),node("strong",doc.code,"doc-number"),node("span","원본 확인용 · 뒷면에 확인 도장","doc-bottom"));
            else sheet.append(node("span","접수 확인","document-heading"),node("span",markSymbol(doc.mark),"doc-stamp"),node("strong",doc.mark+" 도장","doc-mark"),node("span","클릭하면 앞면으로 돌아갑니다","doc-bottom"));
            content.append(sheet);
            const buttons=node("div","","inspect-actions");
            if(v.fromTray)buttons.append(button("← 보관대로",redraw(()=>g.backToTray())));
            buttons.append(button("뒤집기 · E",redraw(()=>g.flipInspection())));
            if(v.fromTray){
                const take=button("이 서류 집기",redraw(()=>g.takeInspected()),"primary");
                take.disabled=!!r.inventory.hand||!g.paperRead(doc.id);buttons.append(take);
            }
            content.append(buttons);
            if(v.fromTray&&(!g.paperRead(doc.id)||r.inventory.hand))content.append(node("small",r.inventory.hand?"손이 차 있어요. 현장으로 돌아가 F로 내려놓으세요.":"양면을 조사한 후 집을 수 있습니다.","inspection-instruction"));
        }
        clues.append(node("h3","기억 노트"));
        for(const [k,label] of [["claim","손님의 기억"],["notice","안내문"],["witness","목격자"]]){
            const c=node("div","","inspect-clue");c.append(node("strong",label),node("p",r.clues[k]||"아직 현장에서 확인하지 않았어요."));clues.append(c);
        }
        clues.append(node("h4","조사한 서류"),this.paperTable(),node("p","번호와 도장이 모두 일치하는지 직접 판단하세요.","inspection-instruction"));
    }
    open(type){
        const g=this.g,m=$("modal"),content=$("modal-content");
        if(m.open)return;
        this.resumeOnClose=g.phase==="running";
        if(this.resumeOnClose)g.pause();
        content.replaceChildren();
        $("modal-title").textContent={notes:"기억 노트",settings:"설정",help:"게임 규칙",test:"플레이 테스트"}[type];
        if(type==="notes"){
            content.append(node("p","손님의 진술에서 예약 정보와 도장을 기억하세요. 안내문에서 번호를 찾아 실제 서류 앞뒤를 비교하세요."));
            const fields={claim:"손님 진술",witness:"목격자 증언",notice:"매장 안내문"};
            const clues=g.run?.clues||{};
            for(const [k,label] of Object.entries(fields)){
                const card=node("div","","note-card");
                card.append(node("strong",label),node("p",clues[k]||"아직 확인하지 않았어요."));
                content.append(card);
            }
            if(g.run){content.append(node("strong","서류 비교"),this.paperTable());}
            const other=g.notes.filter(n=>!Object.values(clues).includes(n));
            if(other.length){content.append(node("strong",g.tutorial?"연습 중 발견한 기억":"이전 단서와 기억"));for(const n of other)content.append(node("p",n,"note-card"));}
            content.append(node("p",g.tutorial?"연습 중 발견한 단서는 본편에 저장되지 않습니다.":"발견한 단서는 다음 시간선에도 남습니다."));
        }
        if(type==="help"){
            for(const t of [
                "60초 동안 손님을 응대하고 분실물을 찾아 주인에게 돌려주세요.",
                "주인에게 돌려주면 성공, 놓치면 실패합니다. 음료를 판매하고 다른 손님도 도우면 완벽한 시간선에 도달합니다.",
                "WASD 또는 방향키로 카메라 기준 이동. Q/R로 카메라 회전. 물건과 손님 가까이에서 E를 누르거나 클릭하면 상황에 맞는 행동을 합니다.",
                "손님은 입장해 상품을 직접 고릅니다. 품절일 때 직원을 찾아와 물어보고, 직원이 없으면 계산을 요청하러 매장을 돌아다닙니다.",
                "창고의 상자를 집어 지정 상품 진열대에 채우세요. 계산대 안쪽으로 이동해 E를 누르면 대기 손님이 담은 상품을 결제합니다.",
                "M으로 매장 안내도를 펼치거나 접습니다. 분실물은 지도에 표시되지 않습니다. F로 손에 든 물건을 내려놓을 수 있습니다.",
                "손님 대화는 자동으로 표시됩니다. 서류 보관 장소에 다가가 E로 조사하세요. 서류를 클릭해 앞면을 확인하고 뒤집어 도장을 보세요. I로 손에 든 서류를 다시 조사합니다. 실제 비교한 뒤 하나를 집어 손님에게 전달하세요. 조사 화면에서는 근무 시간이 멈춥니다.",
                "실패 또는 성공 뒤 다시 근무하면 현재 판은 초기화되지만 기억과 기록은 남습니다.",
                "이전·다음 단계 또는 선택 메뉴로 언제든 편의점을 바꿀 수 있습니다."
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
            content.append(node("p","분실물 손님의 기본 대기 시간만 변경됩니다. 같은 스테이지에서 10회씩 플레이하세요."));
            const label=node("label","난이도 설정 (다음 판부터) ","setting");
            const sel=document.createElement("select");
            for(const w of [30,22]){const o=node("option",w+"초");o.value=w;sel.append(o);}
            sel.value=g.data.wait;sel.onchange=()=>{g.data.wait=Number(sel.value);g.save();};
            label.append(sel);content.append(label);
            const table=document.createElement("table");
            for(const row of [["대기 시간","판 수","성공","점수 중앙값"],...[30,22].map(w=>{
                const a=g.data.records.filter(r=>r.stage===g.stage.id&&r.wait===w);
                return [w+"초",a.length+"/10",a.filter(r=>r.result!=="실패").length,median(a.map(r=>r.score))];
            })]){
                const tr=document.createElement("tr");
                row.forEach(v=>tr.append(node("td",String(v))));table.append(tr);
            }
            content.append(table);
            content.append(button("전체 플레이 기록 CSV 내려받기",()=>{
                const rows=[["stage","wait","score","duration","result","reason"],
                    ...g.data.records.map(r=>[r.stage,r.wait,r.score,r.duration,r.result,r.reason])];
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
        if($("modal").open)$("modal").close();
        else this.open("notes");
    }
}
