// Customer behaviour is independent from player interaction. All routes use the
// store's collision geometry. Conversation occurs only after an actual need.
import {milestone} from "./systems/timeline.js?v=7.1";
import {Player} from "./player.js?v=7.1";
export const actorIds=["regular","guest","finder","visitor"];
export function actorInfo(s,id){
    if(id==="regular")return {name:["현우","은서","지호"][s.id-1],role:"일반 손님",color:"#a6b5d9",arrival:1.5};
    return s[id];
}
export const isShopper=id=>id!=="finder";
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const sameTarget=(a,b)=>a&&distance(a,b)<.32;
function setState(a,state,t){if(a.state!==state){a.state=state;a.since=t;a.goal=null;a.route=[];}}
function travel(g,a,target,dt,{radius=.27,staff=false,repath=false}={}){
    const obs=staff?g.layout.obstacles:g.layout.customerObstacles;
    if(distance(a,target)<=radius+.15){a.route=[];a.walk=0;return true;}
    const t=g.elapsed;
    if(!sameTarget(a.goal,target)||(!a.route.length&&t>=a.repathAt)||(repath&&t>=a.repathAt)){
        a.goTo(target,obs,radius);a.goal={x:target.x,z:target.z};a.repathAt=t+.50;
    }
    if(!a.route.length&&distance(a,target)<.68&&!a.blocked(target.x,target.z,obs,.14)){
        a.move(target.x-a.x,target.z-a.z,dt,obs);
    }else a.follow(dt,obs);
    return distance(a,target)<=radius+.15;
}
function face(a,p){a.face=Math.atan2(p.x-a.x,p.z-a.z);a.walk=0;}
function seek(g,a,dt,staff=false){
    // A normal customer waits outside the employee-only stockroom/counter.
    const p=g.player,l=g.layout;
    let target=p;
    if(!staff&&p.x<-4.82&&p.z<-2.5)target=l.stockDoor;
    if(!staff&&p.x>4.85&&p.z>3.6)target=l.queue[0];
    if(g.canTalk(a.id,2.65)){face(a,p);return true;}
    travel(g,a,target,dt,{radius:target===p?(distance(a,p)<2.65?.30:1.20):.25,staff,repath:true});
    return g.canTalk(a.id,2.65);
}
function goQueue(g,a){if(!g.run.queue.includes(a.id))g.run.queue.push(a.id);setState(a,"queue",g.elapsed);}
function removeQueue(g,id){g.run.queue=g.run.queue.filter(k=>k!==id);}
export function leave(g,id){
    const a=g.run.actors[id];if(!a||a.state==="leaving")return;
    if(id==="guest"&&!g.run.returned){g.run.guestLeftAt=g.elapsed;milestone(g,"missed",g.stage.guest.name+"이 기다리다 떠남");}
    if(a.basket==="drink"&&!a.paid)g.run.inventory.drinks++;
    if(a.basket==="snack"&&!a.paid)g.run.inventory.snacks++;
    a.basket=null;removeQueue(g,id);setState(a,"leaving",g.elapsed);
}
export function spawn(g,id){
    const info=actorInfo(g.stage,id),r=g.run;
    const a=new Player(g.layout.entrance.x,g.layout.entrance.z,id==="finder"?3.65:3.25);
    Object.assign(a,{id,state:"enter",since:g.elapsed,goal:null,repathAt:0,basket:null,paid:false,
        talkedAt:-100,stockAsked:false,lossAsked:false,reported:false,giftAsked:false,searchAfter:0,deadline:null});
    r.present[id]=r.arrived[id]=true;r.actors[id]=a;
    g.log(info.name+" 입장");
}
export function payable(g){
    const r=g.run,id=r?.queue[0],a=id&&r.actors[id];
    if(!a||a.state!=="queue"||!a.basket||distance(a,g.layout.queue[0])>.62)return null;
    return a;
}
export function checkout(g){
    const a=payable(g);if(!a)return false;
    const r=g.run,id=a.id;
    a.paid=true;r.served[id]=true;milestone(g,"sale-"+id,g.info(id).name+"의 상품을 계산함");
    r.inventory.money+=a.basket==="drink"?2000:1200;
    removeQueue(g,id);
    g.announce("결제 완료 · "+(a.basket==="drink"?"₩2,000":"₩1,200"));
    if(id==="guest"){
        r.held=true;
        a.deadline=Math.min(57,Math.max(a.deadline||g.elapsed+g.run.wait,g.elapsed+13));
        setState(a,"afterPay",g.elapsed);
    }else setState(a,"leaving",g.elapsed);
    g.sayIfNear(id,"감사합니다!",3.2);
    return true;
}
function customerLoss(g,a){
    const r=g.run;
    if(a.id!=="guest"||r.returned||a.lossAsked||!g.canHearLoss())return;
    if(g.canTalk(a.id,2.6)&&g.elapsed-a.talkedAt>=3.4&&g.elapsed>=(r.bubbles[a.id]?.until||0)&&!g.speechBusy(a.id)){
        a.lossAsked=true;a.talkedAt=g.elapsed;g.speak(a.id,g.stage.guest.line);g.recordClue("claim",g.stage.guest.line);
    }
}
function tickShopper(g,a,dt){
    const r=g.run,i=r.inventory,t=g.elapsed,l=g.layout,id=a.id,guest=id==="guest";
    const shelf=guest?l.points.fridge:l.customerSnack;
    if(a.state==="enter"){setState(a,"browse",t);return;}
    if(!g.tutorial&&guest&&a.deadline!==null&&t>a.deadline&&!r.returned){leave(g,id);return;}
    if(guest&&r.returned&&a.paid&&a.state!=="leaving"){leave(g,id);return;}
    switch(a.state){
        case "browse":
            if(travel(g,a,shelf,dt,{radius:.25})){setState(a,"looking",t);face(a,{x:shelf.x,z:shelf.z-(guest?1:0)});}
            break;
        case "looking":
            if(t-a.since<1.05)break;
            if(guest&&a.deadline===null)a.deadline=Math.min(56,t+r.wait);
            if(guest&&!i.drinks){
                setState(a,"seekStock",t);break;
            }
            if(!guest&&!i.snacks){leave(g,id);break;}
            a.basket=guest?"drink":"snack";
            if(guest)i.drinks--;else i.snacks--;
            goQueue(g,a);break;
        case "seekStock":
            if(i.drinks>0){setState(a,"browse",t);break;}
            if(seek(g,a,dt)&&(!a.stockAsked||t-a.talkedAt>9)&&!g.speechBusy(id)){
                a.stockAsked=true;a.talkedAt=t;
                g.speak(id,"저기요, "+g.stage.drink+" 진열대가 비었는데 재고 더 있나요?");
            }
            customerLoss(g,a);
            break;
        case "queue":{
            let n=r.queue.indexOf(id);if(n<0){goQueue(g,a);n=r.queue.indexOf(id);}
            const slot=l.queue[Math.min(n,l.queue.length-1)];
            if(travel(g,a,slot,dt,{radius:.24})){
                face(a,{x:slot.x,z:slot.z+1});
                if(n===0&&!g.atRegister()&&t-a.since>3.0&&t-a.talkedAt>5){
                    setState(a,"seekCashier",t);
                }
            }
            if(guest)customerLoss(g,a);
            break;
        }
        case "seekCashier":
            if(g.atRegister()){setState(a,"queue",t);break;}
            if(seek(g,a,dt)){
                if(!g.speechBusy(id)&&t-a.talkedAt>4){a.talkedAt=t;g.speak(id,"계산 좀 부탁드릴게요. 계산대로 와 주실 수 있나요?");setState(a,"queue",t);}
            }else if(t-a.since>7)setState(a,"queue",t);
            break;
        case "afterPay":
            if(r.returned){leave(g,id);break;}
            if(travel(g,a,l.guestWait,dt,{radius:.3}))setState(a,"checkBag",t);
            break;
        case "checkBag":
            if(t-a.since>1.2)setState(a,"seekLost",t);
            break;
        case "seekLost":
            if(r.returned){leave(g,id);break;}
            if(seek(g,a,dt)){
                customerLoss(g,a);
                if(a.lossAsked)setState(a,"waitStory",t);
            }
            break;
        case "waitStory":
            travel(g,a,l.guestWait,dt,{radius:.3});
            if(g.canTalk(id,2.4))face(a,g.player);
            break;
    }
}
function tickFinder(g,a,dt){
    const t=g.elapsed,r=g.run,s=g.stage,l=g.layout;
    if(!g.tutorial&&t>=s.finder.leave||r.gifted&&t-a.talkedAt>2.5){leave(g,a.id);return;}
    if(a.state==="enter"){setState(a,r.foundAvailable?"report":"deliver",t);return;}
    if(a.state==="deliver"){
        // Practice only: demonstrate the delivery. In the main game the evidence is already in place.
        const target=s.itemLocation==="counter"?l.queue[0]:l.item.approach;
        if(travel(g,a,target,dt,{radius:.28,staff:true})){
            r.foundAvailable=true;g.log("배달원이 물건을 내려놓았다.");setState(a,"report",t);
        }
    }else if(a.state==="report"){
        if(seek(g,a,dt,true)){
            if(!a.reported&&!g.speechBusy(a.id)){a.reported=true;r.finderTalked=true;a.talkedAt=t;g.speak(a.id,s.finder.line);g.recordClue("witness",s.finder.line);}
            else if(a.reported&&t-a.talkedAt>4.2&&!g.speechBusy(a.id)){a.giftAsked=true;a.talkedAt=t;g.speak(a.id,s.finder.giftLine);g.remember(s.finder.giftLine);setState(a,"waitGift",t);}
        }
    }else if(a.state==="waitGift"){
        travel(g,a,l.finderWait,dt,{radius:.25,staff:true});
        if(g.canTalk(a.id,2.4))face(a,g.player);
    }
}
export function tickCustomers(g,dt){
    const r=g.run;
    for(const id of actorIds){
        const info=actorInfo(g.stage,id);
        if(!r.arrived[id]&&(g.tutorial?g.tutorial.canSpawn(id):g.elapsed>=info.arrival))spawn(g,id);
        if(!r.present[id])continue;
        const a=r.actors[id];
        if(a.state==="leaving"){
            if(travel(g,a,g.layout.entrance,dt,{radius:.28,staff:id==="finder"})){
                r.present[id]=false;if(r.speech?.id===id)r.speech=null;
                g.log(info.name+" 퇴장");
            }
        }else if(isShopper(id))tickShopper(g,a,dt);
        else tickFinder(g,a,dt);
    }
}
