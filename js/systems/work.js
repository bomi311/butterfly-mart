import {recharge} from "./town.js?v=28";
import {choreInteraction} from "./chores.js?v=28";
import {Inventory,itemName} from "../inventory.js?v=28";
import {checkout} from "../customers.js?v=28";
import {caseFor,isPaper} from "../cases.js?v=28";
import {milestone} from "./timeline.js?v=28";

// Shift-local data is reset together. Saved memories never contain current inventory.
export function createShift(stage,wait,tutorial=false,limit=120,complexity=5,variant=0,clock=null){
    const c=caseFor(stage,tutorial?3:complexity,tutorial?0:variant,clock),inventory=new Inventory();
    inventory.drinks=[0,2,1][(stage.template??stage.id)-1];
    return {elapsed:0,inventory,wait,limit,present:{},arrived:{},served:{},actors:{},queue:[],
        held:false,returned:false,gifted:false,foundAvailable:!tutorial,finderTalked:false,
        windowChecked:false,recorded:false,speech:null,bubbles:{},clues:{},restocked:0,
        tutorialNotes:[],case:c,taken:{},observed:{},wrongReturns:0,labelled:{},
        sign:c.kind==="sign"?{...c.initial}:null,signSaved:false,milestones:[],mess:[],deliveries:tutorial?0:Math.min(2,stage.id-1),delivered:0,cleaned:0,calm:0,disruptions:0,complaints:[],waterDrunk:0,restroomUsed:0};
}
export function workInteraction(g,id){
    const r=g.run,i=r.inventory,h=i.hand,s=g.stage;
    if(choreInteraction(g,id))return true;
    const announce=t=>{g.announce(t);g.log(t);};
    if(id.startsWith("drop-")){
        if(i.pickup(id))announce(g.hand+" 다시 집음");else g.announce("손이 차 있어요.");return true;
    }
    switch(id){
        case "water":
        case "restroom":{
            if(h){g.announce("먼저 F로 손에 든 물건을 내려놓으세요.");return true;}
            const key=id==="water"?"waterDrunk":"restroomUsed";
            r[key]=(r[key]||0)+1;if(id==="water")recharge(g,25);
            milestone(g,id,id==="water"?"생수를 마시고 잠깐 휴식함":"직원 화장실을 이용함");
            g.announce(id==="water"?"생수 한 잔 · 체력 +25":"화장실 이용 완료 · 다시 업무를 시작하세요.");
            return true;
        }
        case "stock":
            if(!h&&i.boxes>0){i.boxes--;i.take("box");announce(itemName("box",s)+" 집음");}
            else g.announce(h?"손에 든 물건을 F로 먼저 내려놓으세요.":"창고 재고 상자가 없어요.");
            return true;
        case "fridge":
            if(h==="box"){
                if(i.drinks>=6){g.announce("진열대가 가득 찼어요.");return true;}
                i.consume();i.drinks=Math.min(6,i.drinks+3);r.restocked++;
                announce(s.drink+" 진열 완료 · "+i.drinks+"개");milestone(g,"stock","품절된 음료를 보충함");
            }else g.announce(s.drink+" 재고 "+i.drinks+"개 / 6개"+(i.drinks===0?" · 창고에서 상자를 가져오세요.":""));
            return true;
        case "counter":
            if(checkout(g))return true;
            if(r.case.kind==="parcel"&&isPaper(h)){g.investigation.relabel();return true;}
            g.announce("계산대에 손님이 오면 E로 결제하세요.");return true;
        case "gift":
            if(i.gifts&&!h){i.gifts--;i.take("gift");announce(s.gift+" 집음");}
            else g.announce(h?"손이 차 있어요.":"상품이 없어요.");
            return true;
        case "snack":g.announce("과자 재고 "+i.snacks+"개");return true;
        case "finder":
            if(h==="gift"&&!r.gifted&&r.foundAvailable&&(!g.tutorial||r.finderTalked)){
                i.consume();r.gifted=true;r.actors.finder.talkedAt=g.elapsed;
                if(!r.finderTalked){
                    r.finderTalked=true;r.actors.finder.reported=true;
                    g.recordClue("witness",r.case.finderLine);
                    g.speak(id,"고마워요! "+r.case.finderLine);
                }else g.speak(id,"정말 고마워요! 덕분에 힘이 나네요.");
                announce(s.gift+" 전달");
                milestone(g,"kindness",s.finder.name+"에게 "+s.gift+"을 건넴");return true;
            }
            return false;
        case "regular":case "visitor":
            g.speak(id,r.actors[id].basket&&!r.actors[id].paid?"계산대에서 결제할게요.":"상품을 둘러보고 있어요.");return true;
        default:return false;
    }
}
