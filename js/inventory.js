import {isPaper,paperLabel} from "./cases.js?v=27";
export class Inventory {
    constructor() {
        this.drinks=0;
        this.snacks=18;
        this.boxes=4;
        this.gifts=1;
        this.money=0;
        this.revenue=0;
        this.hand=null;
        this.dropped=[];
        this.nextDrop=0;
    }
    get item(){return isPaper(this.hand)||this.dropped.some(d=>isPaper(d.kind));}
    take(kind){if(this.hand)return false;this.hand=kind;return true;}
    consume(){const kind=this.hand;this.hand=null;return kind;}
    drop(x,z){
        if(!this.hand)return false;
        this.dropped.push({id:"drop-"+(++this.nextDrop),kind:this.consume(),x,z});
        return true;
    }
    pickup(id){
        const idx=this.dropped.findIndex(d=>d.id===id);
        if(idx<0||this.hand)return false;
        this.hand=this.dropped.splice(idx,1)[0].kind;return true;
    }
}
export function itemName(kind,s){
    if(isPaper(kind))return paperLabel(kind,s);
    if(kind==="decoy")return ["주황 봉투","보라색 쿠폰","빨간 봉투"][(s.template??s.id)-1];
    return ({"delivery-box":"물류 상자",box:s.drink+" 상자",drink:s.drink,paidDrink:"계산한 "+s.drink,
        broom:"빗자루",mop:"물걸레","trash-bag":"모은 쓰레기",gift:s.gift,lost:s.item,snack:"간식",paidSnack:"계산한 간식"})[kind]||"빈손";
}
