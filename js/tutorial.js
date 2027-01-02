// Untimed, hands-on practice. Uses real movement, stock, checkout and NPC logic.
const STEPS=[
    {title:"매장 둘러보기",text:"↑/↓로 전진·후진, ←/→로 옆걸음하세요. A/D로 좌우 회전, W/S로 위·아래를 봅니다. 방향키와 WASD를 함께 누르면 이동하며 둘러볼 수 있어요. 마우스 드래그로도 시점을 돌릴 수 있고 Shift는 달리기예요.",done:g=>Math.hypot(g.player.x-g.tutorial.origin.x,g.player.z-g.tutorial.origin.z)>1.3},
    {title:"첫 손님 계산하기",text:"손님이 과자를 고르고 계산대로 옵니다. 계산대 안쪽에서 기다렸다가 E로 결제하세요.",target:"counter",done:g=>g.run.served.regular},
    {title:"품절 요청 듣기",text:"학생 손님이 병커피를 찾고 있어요. 재고가 없으면 직원에게 다가와 말합니다. 가까이에서 이야기를 들어보세요.",target:"guest",done:g=>g.run.actors.guest?.stockAsked||g.run.restocked>0},
    {title:"창고에서 재고 가져오기",text:"창고의 병커피 상자 가까이에서 E를 누르세요. 머리 위 표지판을 클릭해도 됩니다.",target:"stock",kind:"box",done:g=>g.run.inventory.hand==="box"||g.run.restocked>0},
    {title:"커피 진열하기",text:"병커피 냉장고로 이동해 E를 누르면 상자 속 커피가 진열됩니다.",target:"fridge",kind:"box",done:g=>g.run.restocked>0},
    {title:"학생 손님 계산하기",text:"손님은 커피를 직접 가져옵니다. 계산대로 돌아가 준비된 상품을 E로 결제하세요.",target:"counter",done:g=>g.run.served.guest},
    {title:"사건 발생 · 분실물",text:"손님이 가방을 확인하다가 잃어버린 물건을 알아챕니다. 민아에게 가까이 가서 진술을 듣고, 어떤 물건인지 기억하세요. 물건을 조사할 때 오른쪽에서 확인한 정보를 비교할 수 있어요.",target:"guest",done:g=>g.run.clues.claim},
    {title:"목격자에게 단서 듣기",text:"배달원이 발견한 물건을 내려놓은 뒤 이야기를 해 줍니다. 가까이 가거나 E로 말을 걸어 어디에 두었는지 확인하세요.",target:"finder",done:g=>g.run.clues.witness},
    {title:"예약 번호 찾기",text:"민아가 기억한 예약 시간은 00:20. 창문 안내문을 E로 조사해서 그 시간의 접수 번호를 찾아보세요.",target:"window",done:g=>g.run.clues.notice},
    {title:"서류 3장 비교하기",text:"보관대의 서류를 E로 펼치세요. 각 서류를 클릭하고 뒤집어 번호와 도장을 확인하세요. 조사한 물건의 정보가 현장 비교 화면에 나타나요.",target:"evidence",done:g=>g.run.case.papers.every(p=>g.paperRead(p.id))},
    {title:"추리한 서류 집기",text:"안내문에서 찾은 접수 번호와 민아가 말한 별 도장, 두 조건이 모두 맞는 서류를 집으세요. 한 쪽만 맞으면 다른 사람 물건이에요.",target:"evidence",done:g=>g.run.returned||g.run.inventory.hand?.startsWith("paper-")},
    {title:"주인에게 직접 확인받기",text:"선택한 서류를 들고 민아에게 가서 E를 누르세요. 틀렸다면 F로 내려놓고 다시 조사하거나 Q로 손에 든 서류를 확인하세요.",target:"guest",done:g=>g.run.returned},
    {title:"또 다른 미래 바꾸기",text:"배달원은 비를 맞고 가야 해요. 생활용품 진열대에서 투명 우산을 E로 집으세요. 작은 도움으로 더 좋은 결말을 만들 수 있어요.",target:"gift",kind:"gift",done:g=>g.run.inventory.hand==="gift"||g.run.gifted},
    {title:"우산을 건네기",text:"배달원 준에게 다가가 E로 우산을 건네세요.",target:"finder",kind:"gift",done:g=>g.run.gifted}
];

export class Tutorial{
    constructor(game){this.step=0;this.origin={x:game.player.x,z:game.player.z};}
    canSpawn(id){return id==="regular"?this.step>=1:id==="guest"?this.step>=2:id==="finder"?this.step>=7:false;}
    canHearLoss(){return this.step>=6;}
    update(g){
        while(this.step<STEPS.length&&STEPS[this.step].done(g))this.step++;
        if(this.step===STEPS.length)g.completeTutorial();
    }
    view(g){
        const s=STEPS[this.step];if(!s)return null;
        const i=g.run.inventory;
        let target=s.target,text=s.text;
        if(this.step===11&&!i.hand&&!g.run.returned){
            target="evidence";text="다른 서류를 확인하고 집으세요. "+text;
            if(!g.point(target)){
                const dropped=i.dropped.find(p=>p.kind.startsWith("paper-"));
                if(dropped)target=dropped.id;
            }
        }
        if(this.step===10&&!g.point(target)&&!i.hand){
            const dropped=i.dropped.find(p=>p.kind.startsWith("paper-"));
            if(dropped)target=dropped.id;
        }
        // Recover dropped objects, or clear the hand if another item is held.
        if(s.kind&&i.hand!==s.kind){
            if(i.hand){
                target=null;text="먼저 F로 손에 든 물건을 내려놓으세요. "+text;
            }else if(!i.hand){
                const dropped=i.dropped.find(o=>o.kind===s.kind);
                if(dropped){target=dropped.id;text="내려놓은 물건을 다시 찾아 E로 집으세요. "+text;}
                else if(s.kind==="box"&&s.target==="fridge"){target="stock";text="창고에서 병커피 상자를 다시 가져오세요. "+text;}
                else if(s.kind==="lost"&&s.target==="guest"){target="evidence";}
                else if(s.kind==="gift"&&s.target==="finder"){target="gift";}
            }
        }
        return {title:s.title,text,target,total:STEPS.length,number:this.step+1,chapter:this.step<6?"근무 기초":this.step<12?"첫 사건":"작은 도움"};
    }
}
