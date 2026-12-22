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
        this.g=game;this.taskSignature="";this.dialogSignature="";
        this.logSignature="";this.overlaySignature="";this.resumeOnClose=false;
        for(const [i,s] of STAGES.entries()){
            const o=node("option",s.id+". "+s.store);o.value=i;$("stage-select").append(o);
        }
        $("stage-select").onchange=e=>game.switchStage(Number(e.target.value));
        $("previous-stage").onclick=()=>game.switchStage(game.stageIndex-1);
        $("next-stage").onclick=()=>game.switchStage(game.stageIndex+1);
        $("start").onclick=()=>game.phase==="paused"?game.resume():game.start();
        $("pause").onclick=()=>game.phase==="paused"?game.resume():game.pause();
        $("interact").onclick=()=>game.interact();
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
        $("previous-stage").disabled=g.stageIndex===0;
        $("next-stage").disabled=g.stageIndex===STAGES.length-1;
        const time=Math.ceil(Math.max(0,DURATION-g.elapsed));
        $("time").textContent=String(Math.floor(time/60)).padStart(2,"0")+":"+String(time%60).padStart(2,"0");
        $("time-bar").style.width=(time/DURATION*100)+"%";
        $("time-bar").classList.toggle("urgent",time<=15);
        $("loop").textContent=g.data.loops||1;
        $("money").textContent=money(i?.money||0);
        $("status").textContent={ready:"대기",running:"근무 중",paused:"일시정지",success:"성공",failure:"실패"}[g.phase];
        $("mission-title").textContent=r?.returned?"시간선이 바뀌었다!":s.title;
        $("mission-description").textContent=r?.returned?"사건 해결 완료. 근무 종료까지 남은 일을 처리하세요.":s.intro;
        $("inventory").textContent=s.drink+" "+(i?.drinks||0)+"개 · "+s.gift+" "+(i?.gifts??1)+"개 · "+(i?.item?s.item+" 보유":"분실물 없음");
        $("notes").textContent="기억 노트 "+g.notes.length;
        $("pause").textContent=g.phase==="paused"?"계속":"일시정지";
        $("pause").disabled=!["running","paused"].includes(g.phase);
        $("interact").disabled=g.phase!=="running";
        $("interaction-hint").textContent=g.pending?"이동 중 · WASD로 취소":
            g.nearest()?"[E] "+g.nearest().name+" 상호작용":"WASD 이동 · E 상호작용";
        $("toast").hidden=!g.toast||Date.now()>g.toastUntil;
        $("toast").textContent=g.toast;
        document.body.classList.toggle("reduce",g.data.reduced);
        this.renderTasks();this.renderDialogue();this.renderLog();this.renderOverlay();
    }

    renderTasks(){
        const tasks=this.g.tasks(),sig=JSON.stringify([tasks,this.g.phase]);
        if(sig===this.taskSignature)return;this.taskSignature=sig;
        $("tasks").replaceChildren();
        for(const task of tasks){
            const row=node("div","","task");
            row.append(node("span",task.text),button("이동",()=>this.g.navigate(task.id)));
            row.lastChild.disabled=this.g.phase!=="running";
            $("tasks").append(row);
        }
    }

    renderDialogue(){
        const d=this.g.dialogue,sig=JSON.stringify([d,this.g.phase]);
        if(sig===this.dialogSignature)return;this.dialogSignature=sig;
        $("speaker-name").textContent=d.name;$("speaker-role").textContent=d.role;
        $("speaker-avatar").textContent=d.name[0];$("dialogue").textContent=d.text;
        $("choices").replaceChildren();
        for(const c of d.choices){
            const b=button(c.label,()=>this.g.choose(c.id));
            b.disabled=this.g.phase!=="running";$("choices").append(b);
        }
    }

    renderLog(){
        const sig=JSON.stringify(this.g.events);
        if(sig===this.logSignature)return;this.logSignature=sig;
        $("event-log").replaceChildren();
        for(const e of this.g.events.slice(0,6)){
            const row=node("div","","event");
            row.append(node("small","+"+String(e.time).padStart(2,"0")+"s"),node("span",e.text));
            $("event-log").append(row);
        }
    }

    renderOverlay(){
        const g=this.g,s=g.stage,r=g.run,sig=[g.phase,s.id,g.data.loops].join(".");
        if(sig===this.overlaySignature)return;this.overlaySignature=sig;
        $("overlay").hidden=g.phase==="running";
        let title="",desc="",btn="근무 시작";
        if(g.phase==="ready"){title="오늘은 평범한 밤일까요?";desc=s.intro+" 60초 동안 손님을 응대하고 시간선의 결과를 바꾸세요.";}
        if(g.phase==="paused"){title="시간이 멈췄어요";desc="남은 시간 "+Math.ceil(DURATION-g.elapsed)+"초. 계속하면 멈춘 시점부터 이어집니다.";btn="근무 계속";}
        if(g.phase==="success"||g.phase==="failure"){
            title=r.result.result==="완벽"?"완벽한 시간선":g.phase==="success"?"미래가 바뀌었다!":"오늘은 끝나지 않았다";
            desc=r.result.reason+" · "+r.result.score.toLocaleString()+"점. 발견한 기억은 다음 근무에도 유지됩니다.";
            btn="다시 근무하기";
            if(!g.data.reduced){$("flash").classList.remove("active");void $("flash").offsetWidth;$("flash").classList.add("active");}
        }
        $("overlay-eyebrow").textContent=s.store+" · "+s.title;
        $("overlay-title").textContent=title;$("overlay-description").textContent=desc;$("start").textContent=btn;
    }

    open(type){
        const g=this.g,m=$("modal"),content=$("modal-content");
        if(m.open)return;
        this.resumeOnClose=g.phase==="running";
        if(this.resumeOnClose)g.pause();
        content.replaceChildren();
        $("modal-title").textContent={notes:"기억 노트",settings:"설정",help:"게임 규칙",test:"플레이 테스트"}[type];
        if(type==="notes"){
            content.append(node("p",g.notes.length?"다음 시간선에서도 이 단서들은 사라지지 않습니다.":"아직 발견한 단서가 없습니다."));
            for(const n of g.notes)content.append(node("p",n,"note-card"));
        }
        if(type==="help"){
            for(const t of [
                "60초 동안 손님을 응대하고 분실물을 찾아 주인에게 돌려주세요.",
                "주인에게 돌려주면 성공, 놓치면 실패합니다. 음료를 판매하고 다른 손님도 도우면 완벽한 시간선에 도달합니다.",
                "WASD 또는 방향키로 이동하고 E로 상호작용합니다. 할 일 목록이나 매장 클릭으로 자동 이동할 수도 있습니다.",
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
            content.append(node("p","첫 손님의 기본 대기 시간만 변경됩니다. 같은 스테이지에서 10회씩 플레이하세요."));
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
