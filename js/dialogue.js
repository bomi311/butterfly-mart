import {isPaper} from "./cases.js?v=27";
import {itemName} from "./inventory.js?v=27";
export function actionHint(game,id){
    const r=game.run,s=game.stage,i=r?.inventory,h=i?.hand;
    if(!r)return "";
    if(id.startsWith("drop-"))return h?"손이 차 있음":"물건 줍기";
    switch(id){
        case "water":return "물 마시기";
        case "restroom":return "화장실 이용하기";
        case "stock":return h?"손 비우기 안내":i.boxes?s.drink+" 상자 집기":"재고 없음 확인";
        case "fridge":return h==="box"?"상품 진열하기":s.drink+" 재고 "+i.drinks+"개";
        case "counter":return game.checkoutCustomer?"상품 스캔 · 결제하기":r.case.kind==="parcel"&&isPaper(h)?"새 픽업 라벨 발급":"계산대 확인";
        case "lost":return "보관대 확인";
        case "window":return r.case.kind==="sign"?"셔틀 안내판 조사·수정":"안내문 조사";
        case "gift":return !h&&i.gifts?itemName("gift",s)+" 집기":"진열대 확인";
        case "snack":return "과자 재고 확인";
        case "evidence":return r.case.kind==="sign"?"공식 배차표 조사":r.case.object+" 조사";
        case "guest":return r.case.kind==="sign"&&r.signSaved&&!r.returned?"수정한 안내 알려주기":isPaper(h)?"물건 전달하기":"대화하기";
        case "finder":return h==="gift"?s.gift+" 건네기":"대화하기";
        default:return "대화하기";
    }
}
