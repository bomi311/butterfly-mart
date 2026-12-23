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
        $("previous-stage").disabled=g.stageIndex===0;
        $("next-stage").disabled=g.stageIndex===STAGES.length-1;
        const time=Math.ceil(Math.max(0,DURATION-g.elapsed));
        $("time").textContent=String(Math.floor(time/60)).padStart(2,"0")+":"+String(time%60).padStart(2,"0");
        $("time-bar").style.width=(time/DURATION*100)+"%";
        $("time-bar").classList.toggle("urgent",time<=15);
        $("loop").textContent=g.data.loops||1;
        $("money").textContent=money(i?.money||0);
        $("status").textContent={ready:"대기",running:"근무 중",paused:"일시정지",success:"성공",failure:"실패"}[g.phase];
        $("mission-description").textContent=r?.returned?"시간선이 바뀌었다! 남은 근무를 마치세요.":"60초 안에 잃어버린 물건을 주인에게 돌려주세요.";
        $("inventory").textContent=g.hand;
        $("stock-count").textContent=s.drink+" "+(i?.drinks??[0,2,1][g.stageIndex])+"개";
        $("queue-count").textContent="계산 대기 "+(r?.queue.length||0)+"명";
        this.renderMap();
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
        this.renderDialogue();this.renderOverlay();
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
            this.mapPlayer=node("div","▲","map-player");f.append(this.mapPlayer);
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
        const g=this.g,s=g.stage,r=g.run,sig=[g.phase,s.id,g.data.loops].join(".");
        if(sig===this.overlaySignature)return;this.overlaySignature=sig;
        $("overlay").hidden=g.phase==="running";
        let title="",desc="",btn="근무 시작";
        if(g.phase==="ready"){title="오늘은 평범한 밤일까요?";desc="손님은 스스로 쇼핑합니다. 진열대 재고를 채우고 계산대에서 결제하세요. 60초 동안 일하며 누군가의 미래를 바꿔 보세요.";}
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
                "WASD 또는 방향키로 카메라 기준 이동. Q/R로 카메라 회전. 물건과 손님 가까이에서 E를 누르거나 클릭하면 상황에 맞는 행동을 합니다.",
                "손님은 입장해 상품을 직접 고릅니다. 품절일 때 직원을 찾아와 물어보고, 직원이 없으면 계산을 요청하러 매장을 돌아다닙니다.",
                "창고의 상자를 집어 지정 상품 진열대에 채우세요. 계산대 안쪽으로 이동해 E를 누르면 대기 손님이 담은 상품을 결제합니다.",
                "M으로 매장 안내도를 펼치거나 접습니다. 분실물은 지도에 표시되지 않습니다. F로 손에 든 물건을 내려놓을 수 있습니다.",
                "손님 대화는 자동으로 화면에 나타납니다. 주변을 조사하고 단서를 기억하세요. 선택지 메뉴는 없습니다.",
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
