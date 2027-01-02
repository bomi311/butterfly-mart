import {isPaper,paperMatches,noticeText,routeText} from "../cases.js?v=27";
import {milestone} from "./timeline.js?v=27";

// Inspection views own their temporary state. World movement/shift clocks remain paused.
export class Investigation{
    constructor(game){this.g=game;}
    get r(){return this.g.run;}
    get s(){return this.g.stage;}
    get c(){return this.r.case;}
    get view(){return this.g.inspection;}
    set view(v){this.g.inspection=v;}
    paper(id){return this.r?.case.papers.find(p=>p.id===id);}
    paperRead(id){const o=this.r?.observed[id];return !!(o?.code&&o?.mark);}
    open(view){const g=this.g;if(["tray","paper","route","notice","sign"].includes(view.kind))g.emitSound("paper");this.view=view;g.phase="inspecting";g.player.walk=0;g.player.route=[];g.pending=null;}
    close(){if(this.g.phase==="inspecting"){this.view=null;this.g.phase="running";}}
    inspectTray(){
        if(this.g.phase!=="running"||!this.r.foundAvailable)return;
        if(this.c.kind==="sign"){this.g.recordClue("route",routeText(this.c));this.open({kind:"route"});}
        else this.open({kind:"tray"});
    }
    readNotice(){
        this.r.windowChecked=true;this.g.recordClue("notice",noticeText(this.c));
        this.open(this.c.kind==="sign"?{kind:"sign",draft:{...this.r.sign}}:{kind:"notice"});
    }
    choosePaper(id){
        if(this.g.phase!=="inspecting"||this.view?.kind!=="tray"||!this.paper(id)||this.r.taken[id])return;
        this.view={kind:"paper",id,side:"front",fromTray:true};this.g.emitSound("paper");this.observe();
    }
    inspectHeld(){
        if(this.g.phase!=="running"||!this.r?.inventory.hand)return;
        if(!isPaper(this.r.inventory.hand)){this.open({kind:"held",id:this.r.inventory.hand});return;}
        this.open({kind:"paper",id:this.r.inventory.hand,side:"front",fromTray:false});this.observe();
    }
    observe(){
        const v=this.view,p=this.paper(v?.id);if(!p)return;
        const o=this.r.observed[p.id]||(this.r.observed[p.id]={}),key=v.side==="front"?"code":"mark";
        o[key]=p[key];
        this.g.remember(p.label+" · "+(key==="code"?this.c.codeLabel+" "+p.code:this.c.markLabel+" "+p.mark));
    }
    flip(){if(this.g.phase==="inspecting"&&this.view?.kind==="paper"){this.view.side=this.view.side==="front"?"back":"front";this.g.emitSound("paper");this.observe();}}
    take(){
        if(this.g.phase!=="inspecting"||this.view?.kind!=="paper"||!this.view.fromTray)return false;
        const id=this.view.id,r=this.r;
        if(r.taken[id]||!this.paperRead(id)||!r.inventory.take(id))return false;
        r.taken[id]=true;this.close();this.g.announce(this.paper(id).label+" 집음 · "+(this.c.kind==="parcel"?"계산대에서 라벨을 발급하세요.":"손님에게 직접 건네세요."));return true;
    }
    back(){if(this.g.phase==="inspecting"&&this.view?.fromTray)this.view={kind:"tray"};}
    knows(kind){
        const facts={claim:this.c.guestLine,witness:this.c.finderLine,notice:noticeText(this.c),route:this.c.kind==="sign"?routeText(this.c):""};
        return !!(this.r.clues[kind]||!this.g.storyMode&&this.c.complexity===3&&facts[kind]&&this.g.notes.includes(facts[kind]));
    }
    missing(){
        return ["claim","notice",...(this.c.needsWitness?["witness"]:[]),...(this.c.kind==="sign"?["route"]:[])].filter(k=>!this.knows(k));
    }
    relabel(){
        const r=this.r,id=r.inventory.hand;
        if(this.c.kind!=="parcel"||!isPaper(id))return false;
        if(this.missing().length||!this.paperRead(id)){this.g.announce("주문 정보와 상자 앞뒤를 먼저 확인하세요.");return false;}
        if(r.labelled[id]){this.g.announce("이미 새 라벨을 발급했어요.");return true;}
        r.labelled[id]=true;this.g.announce("새 픽업 라벨 발급 · "+this.paper(id).label);
        milestone(this.g,"label","계산대에서 예약 상품 라벨을 발급함");return true;
    }
    changeSign(field,delta){
        if(this.view?.kind!=="sign"||!["time","stop"].includes(field))return;
        const values=field==="time"?this.c.times:this.c.stops,draft=this.view.draft;
        draft[field]=values[(values.indexOf(draft[field])+delta+values.length)%values.length];
    }
    saveSign(){
        if(this.view?.kind!=="sign")return false;
        if(this.missing().length){this.g.announce("손님·목격자·공식 배차표 정보를 먼저 확인하세요.");return false;}
        this.r.sign={...this.view.draft};this.r.signSaved=true;this.close();
        this.g.announce("안내판 수정 · 손님에게 알려주세요.");
        milestone(this.g,"sign","창문 안내판을 수정함: "+this.r.sign.time+" / "+this.r.sign.stop,true);return true;
    }
    solve(text){
        const g=this.g,r=this.r;r.returned=true;
        g.remember("사건 해결: "+this.c.solved);
        g.speak("guest",text);g.announce("시간선이 바뀌었다!");milestone(g,"resolved",this.c.solved);g.log(this.c.solved);
    }
    claim(){
        const g=this.g,a=this.r.actors.guest;
        a.lossAsked=true;a.talkedAt=g.elapsed;g.speak("guest",this.c.guestLine+" "+(this.c.kind==="sign"?"정확한 안내를 확인해 알려 주세요.":this.c.kind==="parcel"?"제 주문을 찾아 전달해 주세요.":"제 분실물을 찾아 돌려주세요."));g.recordClue("claim",this.c.guestLine);
    }
    guest(){
        const g=this.g,r=this.r,h=r.inventory.hand,a=r.actors.guest,c=this.c;
        if(!r.returned&&!r.clues.claim&&g.canHearLoss()){this.claim();return;}
        if(!r.returned&&(isPaper(h)||c.kind==="sign"&&r.signSaved)){
            if(this.missing().length){g.announce("손님, 목격자, 안내문을 다시 확인하세요.");return;}
            if(c.kind==="sign"){
                if(r.sign.time!==c.correct.time||r.sign.stop!==c.correct.stop){
                    r.wrongReturns++;g.speak("guest","그 시간이나 정류장이 맞는지 다시 확인해 주실래요?");g.announce("창문 안내판을 다시 수정하세요.");return;
                }
                this.solve("정류장이 바뀌었군요! 덕분에 셔틀을 놓치지 않겠어요.");return;
            }
            if(!this.paperRead(h)){g.announce("Q로 물건 앞뒤를 조사하세요.");return;}
            if(c.kind==="parcel"&&!r.labelled[h]){g.announce("계산대에 가져가 새 라벨을 발급하세요.");return;}
            if(!paperMatches(c,this.paper(h))){r.wrongReturns++;g.speak("guest","제 물건이 아닌 것 같아요. 단서들을 다시 비교해 주세요.");g.announce("F로 내려놓고 다른 물건을 조사하세요.");return;}
            r.inventory.consume();this.solve(c.kind==="parcel"?"제 주문이 맞네요! 생일 선물을 가져갈 수 있겠어요.":"제 물건이 맞아요! 정말 고맙습니다.");return;
        }
        if(g.canHearLoss()&&!r.returned)this.claim();
        else if(a.state==="seekStock")g.speak("guest","진열대의 "+this.s.drink+"가 비었어요. 창고에서 가져와 채워 주세요.");
        else if(a.basket&&!a.paid)g.speak("guest","계산대로 와서 결제해 주세요.");
        else g.speak("guest","상품 먼저 둘러볼게요.");
    }
    finder(){
        const g=this.g,r=this.r,a=r.actors.finder,s=this.s;
        if(!r.foundAvailable){g.speak("finder","먼저 물건을 내려놓을게요.");return;}
        if(!a.reported){a.reported=true;r.finderTalked=true;a.talkedAt=g.elapsed;g.speak("finder",this.c.finderLine);g.recordClue("witness",this.c.finderLine);}
        else{a.giftAsked=true;a.talkedAt=g.elapsed;g.speak("finder",s.finder.giftLine);g.remember(s.finder.giftLine);}
    }
    interact(id){
        switch(id){
            case "lost":
                if(this.s.itemLocation==="lost"&&this.r.foundAvailable)this.inspectTray();
                else this.g.announce((this.s.template??this.s.id)===2?"이 사건의 예약 케이크는 창고의 예약 상품 보관대에 있어요.":(this.s.template??this.s.id)===3?"공식 배차표는 계산대에 있어요.":"연습에서 배달원이 분실물을 가져오면 조사할 수 있어요.");
                return true;
            case "window":this.readNotice();return true;
            case "evidence":this.inspectTray();return true;
            case "guest":this.guest();return true;
            case "finder":this.finder();return true;
            default:return false;
        }
    }
}
