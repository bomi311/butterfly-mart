// One physical action per interaction. Never presents a conversation menu.
import {itemName} from "./inventory.js";
export function actionHint(game,id){
    const r=game.run,s=game.stage,i=r?.inventory,h=i?.hand;
    if(!r)return "";
    if(id.startsWith("drop-"))return h?"손이 차 있음":"물건 줍기";
    switch(id){
        case "stock":return h?"손이 차 있음":"재고 상자 집기";
        case "fridge":return h==="box"?"음료 채우기":!h?(i.drinks?"음료 꺼내기":"재고 없음"): "손이 차 있음";
        case "counter":return ["drink","snack"].includes(h)?"바코드 스캔":h?"계산할 물건이 아님":"계산대 확인";
        case "lost":return "보관대 확인";
        case "window":return "안내문 읽기";
        case "gift":return !h&&i.gifts?itemName("gift",s)+" 집기":"진열대 확인";
        case "snack":return h?"손이 차 있음":"간식 집기";
        case "evidence":case "decoy":return h?"손이 차 있음":"종이 물건 확인하기";
        case "guest":return ["lost","decoy"].includes(h)?"분실물 건네기":h==="paidDrink"?"음료 건네기":"대화하기";
        case "finder":return h==="gift"?s.gift+" 건네기":"대화하기";
        case "visitor":return h==="paidSnack"?"간식 건네기":"대화하기";
        default:return "상호작용";
    }
}
export const actorIds=["guest","finder","visitor"];
export function actorLine(game,id){
    const s=game.stage,r=game.run;
    if(id==="guest"){
        if(r.returned)return "정말 고마워요! 이제 늦지 않겠어요.";
        if(r.served.guest)return "고마워요. 음료를 마시면서 조금 더 기다릴게요.";
        return s.guest.line;
    }
    if(id==="finder")return r.gifted?"와, 정말 고마워요. 덕분에 힘이 나네요!":s.finder.line+" "+s.finder.giftLine;
    return r.served.visitor?"잘 먹겠습니다!":"간식 하나만 계산해 주세요.";
}
