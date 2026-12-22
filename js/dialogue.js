const choice = (id,label) => ({id,label});

export function getDialogue(game) {
    const {stage:s,run:r,dialogTarget:id} = game;
    const empty = (text="필요한 일이 있다면 매장 안을 이동해 보세요.") =>
        ({name:s.store,role:"매장 업무",text,choices:[]});

    if (!r || !id) return empty(game.phase==="ready"?"오늘도 무사히 근무를 마치길.":undefined);
    let choices=[], text="", name="", role="";
    const actor=s[id];

    if (id==="guest") {
        name=actor.name;role=actor.role;
        text=r.returned?"정말 고마워요. 이제 약속에 늦지 않겠어요!":actor.line;
        if(!r.served.guest) {
            choices.push(r.inventory.drinks>0?choice("sell","음료 판매 · ₩2,000"):choice("restock-move","창고로 이동"));
            choices.push(choice("alternative","다른 음료 추천 · ₩1,500"));
        }
        if(!r.held&&!r.returned) choices.push(choice("wait","물건을 찾을 때까지 기다려 달라고 하기"));
        if(r.inventory.item&&!r.returned) choices.push(choice("return",s.item+" 돌려주기"));
    } else if (id==="finder") {
        name=actor.name;role=actor.role;
        text=actor.line+" "+actor.giftLine;
        if(r.inventory.gifts) choices.push(choice("gift",s.gift+" 건네기"));
        if(!r.served.finder) choices.push(choice("snack","간식 판매 · ₩1,200"));
    } else if (id==="visitor") {
        name=actor.name;role=actor.role;
        text=r.served.visitor?"잘 먹겠습니다. 시간이 어째 좀 이상하네요.":"간식 하나만 계산해 주세요.";
        if(!r.served.visitor) choices.push(choice("snack","간식 판매 · ₩1,200"));
    } else {
        name=game.point(id)?.name||s.store;role="매장 업무";
        text={stock:s.drink+" 상자가 준비되어 있다.",counter:"손님을 응대하는 계산대.",lost:"분실물을 보관하는 곳이다.",window:s.windowClue,gift:s.gift+" 한 개가 남아 있다."}[id];
        if(id==="stock"&&r.inventory.drinks===0) choices.push(choice("restock",s.drink+" 3개 채우기"));
        if(id===s.itemLocation&&r.foundAvailable&&!r.inventory.item&&!r.returned) {
            const ready=!s.evidence||(s.evidence==="finder"?r.finderTalked:r.windowChecked);
            text=ready?"수상한 물건이 있다. 자세히 확인해 보자.":"아직 이 물건의 주인을 특정할 단서가 부족하다.";
            if(ready) choices.push(choice("take",s.item+" 확인하고 챙기기"));
        }
    }
    return {name,role,text,choices};
}
