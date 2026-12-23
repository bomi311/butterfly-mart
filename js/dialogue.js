import {itemName} from "./inventory.js";
export function actionHint(game,id){
    const r=game.run,s=game.stage,i=r?.inventory,h=i?.hand;
    if(!r)return "";
    if(id.startsWith("drop-"))return h?"손이 차 있음":"물건 줍기";
    switch(id){
        case "stock":return h?"손이 차 있음":s.drink+" 상자 집기";
        case "fridge":return h==="box"?"상품 진열하기":s.drink+" 재고 "+i.drinks+"개";
        case "counter":return game.checkoutCustomer?"상품 스캔 · 결제하기":"계산대 대기";
        case "lost":return "보관대 확인";
        case "window":return "안내문 읽기";
        case "gift":return !h&&i.gifts?itemName("gift",s)+" 집기":"진열대 확인";
        case "snack":return "과자 재고 확인";
        case "evidence":case "decoy":return h?"손이 차 있음":"종이 물건 확인";
        case "guest":return ["lost","decoy"].includes(h)?"분실물 건네기":"대화하기";
        case "finder":return h==="gift"?s.gift+" 건네기":"대화하기";
        default:return "대화하기";
    }
}
