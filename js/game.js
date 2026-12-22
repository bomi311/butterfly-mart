import {STAGES,STATIONS,obstaclesFor} from "./stages/index.js";
import {Player} from "./player.js";
import {Inventory} from "./inventory.js";
import {getDialogue} from "./dialogue.js";
import {load,save,defaults} from "./storage.js";

export const DURATION=60;

export class Game {
    constructor(data=load()) {
        this.data=data;
        this.stageIndex=Math.min(Math.max(data.stage,0),STAGES.length-1);
        this.phase="ready";
        this.player=new Player();
        this.run=null;
        this.dialogTarget=null;
        this.pending=null;
        this.events=[];
        this.toast="";
        this.toastUntil=0;
        this.inputCount=0;
    }

    get stage(){return STAGES[this.stageIndex];}
    get notes(){return this.data.notes[this.stage.id]||[];}
    get elapsed(){return this.run?.elapsed||0;}
    get obstacles(){return obstaclesFor(this.stage);}
    get dialogue(){return getDialogue(this);}

    save(){return save(this.data);}
    log(text){this.events.unshift({time:Math.floor(this.elapsed),text});this.events=this.events.slice(0,20);}
    announce(text){this.toast=text;this.toastUntil=Date.now()+2200;}
    remember(text){
        if(this.notes.includes(text))return;
        this.data.notes[this.stage.id]=[...this.notes,text];
        this.save();this.log("기억 노트에 단서를 기록했다.");this.announce("단서 발견!");
    }

    switchStage(index){
        if(!Number.isInteger(index)||!STAGES[index])return;
        this.stageIndex=index;this.data.stage=index;this.save();
        this.phase="ready";this.run=null;this.player=new Player();
        this.dialogTarget=null;this.pending=null;this.events=[];this.toast="";
    }

    start(){
        this.data.loops++;this.save();
        this.player=new Player();this.pending=null;this.dialogTarget=null;this.events=[];
        this.run={elapsed:0,inventory:new Inventory(),wait:this.data.wait,
            present:{},arrived:{},served:{},held:false,returned:false,gifted:false,
            foundAvailable:false,finderTalked:false,windowChecked:false,recorded:false};
        this.phase="running";this.log("새로운 근무가 시작됐다.");this.announce("근무 시작 · 60초");
    }

    pause(){
        if(this.phase==="running"){
            this.phase="paused";this.player.walk=0;
        }
    }

    resume(){if(this.phase==="paused")this.phase="running";}

    resetData(){
        this.data=defaults();this.switchStage(0);
    }

    point(id){
        if(STATIONS[id])return {id,...STATIONS[id]};
        if(this.run?.present[id])return {id,...this.stage[id]};
        return null;
    }

    points(){
        return [...Object.keys(STATIONS),...["guest","finder","visitor"]]
            .map(id=>this.point(id)).filter(Boolean);
    }

    nearest(){
        return this.points().filter(p=>this.player.near(p)).sort((a,b)=>
            Math.hypot(a.x-this.player.x,a.z-this.player.z)-
            Math.hypot(b.x-this.player.x,b.z-this.player.z))[0]||null;
    }

    navigate(id){
        if(this.phase!=="running")return;
        const p=this.point(id);
        if(!p)return;
        if(this.player.near(p)){this.interact(id);return;}
        this.dialogTarget=null;
        this.pending=id;
        this.player.goTo(p,this.obstacles);
        this.announce(p.name+" 이동 중");
    }

    moveTo(x,z){
        if(this.phase!=="running")return;
        this.pending=null;this.dialogTarget=null;
        this.player.goTo({x,z},this.obstacles,.25);
    }

    interact(id=this.nearest()?.id){
        if(this.phase!=="running"||!id)return;
        const p=this.point(id);
        if(!p||!this.player.near(p)){this.announce("가까이 다가가세요.");return;}
        this.inputCount++;
        this.dialogTarget=id;
        const r=this.run,s=this.stage;
        if(id==="guest")this.remember(s.guest.line);
        if(id==="finder"){r.finderTalked=true;this.remember(s.finder.line);}
        if(id==="window"){r.windowChecked=true;this.remember(s.windowClue);}
    }

    choose(id){
        if(this.phase!=="running"||!this.dialogue.choices.some(c=>c.id===id))return;
        const target=this.dialogTarget,p=this.point(target);
        if(!p||!this.player.near(p))return;
        this.inputCount++;
        const r=this.run,i=r.inventory,s=this.stage;
        switch(id){
            case "restock-move":this.navigate("stock");break;
            case "restock":i.restock();this.log(s.drink+" 재고 3개 충전");this.announce("재고 충전 완료");break;
            case "sell":if(i.sellDrink()){r.served.guest=true;this.log(s.guest.name+"에게 음료 판매");}break;
            case "alternative":i.sellAlternative();r.served.guest=true;r.held=true;this.log("다른 음료를 추천하여 손님이 더 기다린다.");break;
            case "wait":r.held=true;this.log(s.guest.name+"에게 잠시 기다려 달라고 요청했다.");break;
            case "take":i.takeItem();this.remember(s.itemClue);this.log(s.item+" 획득");break;
            case "return":if(i.returnItem()){r.returned=true;this.log("물건을 주인에게 돌려주었다.");this.announce("시간선이 바뀌었다!");}break;
            case "gift":if(i.giveGift()){r.gifted=true;this.log(s.finder.name+"에게 "+s.gift+" 전달");}break;
            case "snack":i.sellSnack();r.served[target]=true;this.log(s[target].name+"에게 간식 판매");break;
        }
    }

    tick(dt,keys=new Set()){
        if(this.phase!=="running")return;
        const r=this.run,s=this.stage;
        r.elapsed=Math.min(DURATION,r.elapsed+dt);
        for(const id of ["guest","finder","visitor"]){
            const person=s[id];
            if(!r.arrived[id]&&r.elapsed>=person.arrival){
                r.arrived[id]=r.present[id]=true;
                this.log(person.name+"이 매장에 들어왔다.");
                if(id==="finder"){r.foundAvailable=true;this.log("새로운 분실물 단서가 나타났다.");}
            }
        }
        const guestLeave=Math.min(55,s.guest.arrival+r.wait+(r.held?13:0));
        if(r.present.guest&&r.elapsed>=guestLeave&&!r.returned){
            r.present.guest=false;this.log(s.guest.name+"이 먼저 떠났다.");
        }
        if(r.present.finder&&r.elapsed>=s.finder.leave){
            r.present.finder=false;this.log(s.finder.name+"이 매장을 떠났다.");
        }
        if(r.elapsed>=DURATION){this.finish();return;}
        let dx=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
        let dz=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
        if(dx||dz){
            this.player.route=[];this.pending=null;
            this.player.move(dx,dz,dt,this.obstacles);
        }else{
            let point=this.pending&&this.point(this.pending);
            if(point&&this.player.near(point,1.3)){
                const id=this.pending;this.pending=null;this.player.route=[];this.interact(id);
            }else if(this.player.follow(dt,this.obstacles)&&this.pending){
                const id=this.pending;this.pending=null;this.interact(id);
            }
        }
        if(this.dialogTarget){
            const point=this.point(this.dialogTarget);
            if(!point||!this.player.near(point,1.8))this.dialogTarget=null;
        }
    }

    tasks(){
        if(!this.run)return [{id:"stock",text:"재고 확인"}];
        const r=this.run,s=this.stage,i=r.inventory,a=[];
        if(!i.drinks&&!r.served.guest)a.push({id:"stock",text:s.drink+" 재고 부족"});
        if(r.present.guest&&!r.served.guest)a.push({id:"guest",text:s.guest.name+" · 음료 주문"});
        if(r.present.finder&&!r.finderTalked)a.push({id:"finder",text:s.finder.name+" · 분실물 문의"});
        if(r.foundAvailable&&!i.item&&!r.returned){
            if(s.evidence==="window"&&!r.windowChecked)a.push({id:"window",text:"창문 안내문 확인"});
            else if(s.evidence==="finder"&&!r.finderTalked){/* 먼저 배달원과 대화 */}
            else a.push({id:s.itemLocation,text:"분실물 확인"});
        }
        if(i.item&&r.present.guest&&!r.returned)a.push({id:"guest",text:s.item+" 전달"});
        if(r.present.finder&&r.finderTalked&&!r.gifted)a.push({id:"finder",text:s.gift+" 전달"});
        if(r.present.visitor&&!r.served.visitor)a.push({id:"visitor",text:s.visitor.name+" · 간식 계산"});
        return a.length?a:[{id:"counter",text:r.returned?"오늘의 사건 해결 완료":"계산대에서 대기"}];
    }

    finish(){
        const r=this.run,s=this.stage;
        if(!r||r.recorded)return;
        r.recorded=true;
        const success=r.returned,perfect=success&&r.gifted&&r.served.guest;
        const result=perfect?"완벽":success?"성공":"실패";
        const reason=perfect?s.perfect:success?s.ending:
            r.inventory.item?"물건을 찾았지만 주인에게 전달하지 못했다.":"물건을 주인에게 돌려주지 못했다.";
        const score=r.inventory.money+(success?5000:0)+(perfect?3000:0);
        r.result={result,reason,score};
        this.phase=success?"success":"failure";
        this.player.route=[];this.player.walk=0;this.pending=null;this.dialogTarget=null;
        this.data.best=Math.max(this.data.best,score);
        this.data.records.push({stage:s.id,wait:r.wait,score,duration:r.elapsed,result,reason});
        this.data.records=this.data.records.slice(-300);
        if(!success)this.remember("시간은 돌아가도 내가 발견한 기억은 남는다.");
        this.save();this.log(reason);
    }
}
