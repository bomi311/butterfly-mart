import {markSymbol,noticeText,routeText} from "./cases.js?v=7.0";
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{
    const e=document.createElement(tag);e.textContent=text;
    if(cls)e.className=cls;return e;
};
const button=(label,fn,cls="")=>{const b=node("button",label,cls);b.type="button";b.onclick=fn;return b;};
function table(headers,rows,cls){
    const t=node("table","",cls),head=node("tr","");
    for(const h of headers)head.append(node("th",h));t.append(head);
    for(const row of rows){const tr=node("tr","");for(const v of row)tr.append(node("td",v));t.append(tr);}
    return t;
}
export function knownClue(g,k){
    const r=g.run;
    if(!r)return null;
    if(r.clues[k])return r.clues[k];
    if(!g.investigation.knows(k))return null;
    return ({claim:g.stage.guest.line,witness:g.stage.finder.line,notice:noticeText(r.case),
        route:r.case.kind==="sign"?routeText(r.case):null})[k];
}
export function evidenceTable(g){
    const r=g.run,c=r.case;
    if(c.kind==="sign"){
        return table(["정보","확인한 내용"],[
            ["기존 안내",r.clues.notice||knownClue(g,"notice")||"미확인"],
            ["공식 배차표",r.clues.route||knownClue(g,"route")||"미확인"],
            ["현재 안내",r.signSaved?r.sign.time+" / "+r.sign.stop:"수정 전"]
        ],"paper-table");
    }
    return table([c.object,c.codeLabel,c.markLabel],c.papers.map(p=>{
        const o=r.observed[p.id]||{};
        const code=o.code||(g.notes.includes(p.label+" · "+c.codeLabel+" "+p.code)?p.code:null);
        const mark=o.mark||(g.notes.includes(p.label+" · "+c.markLabel+" "+p.mark)?p.mark:null);
        return [p.label,code||"미확인",mark?markSymbol(mark)+" "+mark:"미확인"];
    }),"paper-table");
}
export function renderInspection(ui){
    const g=ui.g,r=g.run,v=g.inspection,visible=g.phase==="inspecting"&&v;
    $("inspection").hidden=!visible;
    if(!visible){ui.inspectionSignature="";return;}
    const c=r.case,sig=JSON.stringify([v,r.taken,r.observed,r.inventory.hand,r.clues,r.sign,r.signSaved]);
    if(sig===ui.inspectionSignature)return;ui.inspectionSignature=sig;
    const content=$("inspection-content"),clues=$("inspection-clues");
    content.replaceChildren();clues.replaceChildren();
    const redraw=fn=>()=>{fn();ui.render();};
    const instruction=t=>node("p",t,"inspection-instruction");
    if(v.kind==="tray"){
        $("inspection-title").textContent=c.kind==="parcel"?"예약 상품 보관대":"분실물 현장";
        content.append(instruction(c.kind==="parcel"?"상자 겉의 주문 번호와 반대쪽 내용물 태그를 각각 확인하세요.":"하나씩 열어 앞면 번호와 뒷면 도장을 확인하세요."));
        const tray=node("div","","paper-tray "+(c.kind==="parcel"?"parcel-tray":""));
        for(const p of c.papers){
            const b=button("",redraw(()=>g.choosePaper(p.id)),"tray-paper");
            b.style.setProperty?.("--paper-color",c.color);b.disabled=!!r.taken[p.id];
            b.append(node("span",c.name,"paper-mini-title"),node("span",p.label,"paper-mini-label"),
                node("small",r.taken[p.id]?"자리 비어 있음":g.paperRead(p.id)?"양면 확인함":"클릭하여 조사"));
            tray.append(b);
        }
        content.append(tray);
        if(g.tutorial)content.append(instruction("양면 확인: "+c.papers.filter(p=>g.paperRead(p.id)).length+" / "+c.papers.length));
        if(r.inventory.hand)content.append(instruction("손에 "+g.hand+"이 있어요. 다른 물건을 집으려면 F로 내려놓으세요."));
    }else if(v.kind==="notice"||v.kind==="route"){
        $("inspection-title").textContent=v.kind==="route"?"공식 배차표":"창문 안내문";
        content.append(instruction("손님의 기억과 이 정보의 관계를 추리하세요."));
        const poster=node("div","","poster-sheet");
        poster.append(node("small","BUTTERFLY MART · 안내"),node("h3",v.kind==="route"?"오늘의 공식 배차표":c.noticeTitle));
        poster.append(v.kind==="route"?table(["목적지","운행","출발","정류장"],c.routes,"poster-table"):table([c.field,c.codeLabel],c.rows,"poster-table"));
        if(v.kind==="route")poster.append(node("p","정상편과 임시편이 함께 기재되어 있습니다.","poster-footer"));
        content.append(poster);
    }else if(v.kind==="sign"){
        $("inspection-title").textContent="창문 셔틀 안내판 · 수정";
        content.append(instruction("현재 안내와 공식 배차표를 비교하세요. 출발 시각 및 정류장 다이얼을 직접 바꿀 수 있습니다."));
        const sign=node("div","","sign-editor");
        sign.append(node("small","LAST SHUTTLE · 출발 안내"),node("h3","전시회행"));
        for(const [field,label] of [["time","출발 시각"],["stop","정류장"]]){
            const row=node("div","","sign-field");
            row.append(node("strong",label),button("‹",redraw(()=>g.changeSign(field,-1)),"dial-button"),
                node("span",v.draft[field],"dial-value"),button("›",redraw(()=>g.changeSign(field,1)),"dial-button"));sign.append(row);
        }
        content.append(sign);
        const save=button("안내판 수정하기",redraw(()=>g.saveSign()),"primary");
        save.disabled=!!g.investigation.missing().length;content.append(save);
        if(save.disabled)content.append(instruction("수정 전에 손님의 목적지, 배달원의 운행 정보, 공식 배차표를 조사하세요."));
        else content.append(instruction("정보가 맞는지는 직접 판단하세요. 수정 후 손님에게 알려야 사건이 해결됩니다."));
    }else if(v.kind==="held"){
        $("inspection-title").textContent="손에 든 물건";
        const item=node("div","","poster-sheet");
        item.append(node("h3",g.hand),node("p",v.id==="box"?"음료 3개가 든 재고 상자입니다. 음료 진열대까지 운반하고 E로 채우세요.":v.id==="gift"?"손님에게 건넬 수 있는 물건입니다. 필요한 사람이 있는지 이야기를 들어보세요.":"F로 내려놓거나 필요한 사람에게 건넬 수 있습니다."));
        content.append(item);
    }else if(v.kind==="paper"){
        const doc=g.paper(v.id),front=v.side==="front",parcel=c.kind==="parcel";
        $("inspection-title").textContent=doc.label+" · "+(front?"앞면":"뒷면");
        content.append(instruction(front?"앞면을 확인했어요. 뒤집어서 "+c.markLabel+"도 확인하세요.":c.markLabel+" 확인 완료. 두 정보를 실제 단서와 비교하세요."));
        const sheet=button("",redraw(()=>g.flipInspection()),"document-sheet "+(front?"front":"back")+(parcel?" parcel-sheet":""));
        sheet.style.setProperty?.("--paper-color",c.color);sheet.setAttribute?.("aria-label","물건 뒤집기");
        if(front)sheet.append(node("span",c.name,"document-heading"),node("span",c.codeLabel,"doc-meta"),node("strong",doc.code,"doc-number"),
            node("span",parcel?"배송 이름 스티커가 뒤바뀜 · 반대편 태그 확인":"원본 확인용 · 뒷면에 확인 도장","doc-bottom"));
        else sheet.append(node("span",c.markLabel,"document-heading"),node("span",markSymbol(doc.mark),"doc-stamp"),
            node("strong",doc.mark+(parcel?" 케이크":" 도장"),"doc-mark"),node("span","클릭하면 앞면으로 돌아갑니다","doc-bottom"));
        content.append(sheet);
        const buttons=node("div","","inspect-actions");
        if(v.fromTray)buttons.append(button("← 보관대로",redraw(()=>g.backToTray())));
        buttons.append(button("뒤집기 · E",redraw(()=>g.flipInspection())));
        if(v.fromTray){
            const take=button("이 "+c.object+" 집기",redraw(()=>g.takeInspected()),"primary");
            take.disabled=!!r.inventory.hand||!g.paperRead(doc.id);buttons.append(take);
        }
        content.append(buttons);
        if(v.fromTray&&(!g.paperRead(doc.id)||r.inventory.hand))content.append(instruction(r.inventory.hand?"손이 차 있어요. 현장에서 F로 내려놓으세요.":"양면 조사 후 집을 수 있어요."));
    }
    clues.append(node("h3","기억 노트"));
    for(const [k,label] of [["claim","손님의 기억"],["notice","안내문"],["witness","목격자"],...(c.kind==="sign"?[["route","공식 배차표"]]:[])]){
        const card=node("div","","inspect-clue");card.append(node("strong",label),node("p",knownClue(g,k)||"아직 확인하지 않았어요."));clues.append(card);
    }
    if(c.kind!=="sign")clues.append(node("h4","조사한 물건"),evidenceTable(g));
    clues.append(instruction(c.kind==="sign"?"운행 종류와 목적지를 함께 확인하세요.":"두 조건이 모두 맞는지 직접 판단하세요."));
}
