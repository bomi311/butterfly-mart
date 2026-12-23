// Untimed, hands-on practice. Uses real movement, stock, checkout and NPC logic.
const STEPS=[
    {title:"매장 둘러보기",text:"WASD 또는 방향키로 이동해 보세요. 바닥을 클릭해도 이동할 수 있어요.",done:g=>Math.hypot(g.player.x-g.tutorial.origin.x,g.player.z-g.tutorial.origin.z)>1.3},
    {title:"첫 손님 계산하기",text:"손님이 과자를 고르고 계산대로 옵니다. 계산대 안쪽에서 기다렸다가 E로 결제하세요.",target:"counter",done:g=>g.run.served.regular},
    {title:"품절 요청 듣기",text:"학생 손님이 병커피를 찾고 있어요. 재고가 없으면 직원에게 다가와 말합니다. 가까이에서 이야기를 들어보세요.",target:"guest",done:g=>g.run.actors.guest?.stockAsked||g.run.restocked>0},
    {title:"창고에서 재고 가져오기",text:"창고의 병커피 상자 가까이에서 E를 누르세요. 머리 위 표지판을 클릭해도 됩니다.",target:"stock",kind:"box",done:g=>g.run.inventory.hand==="box"||g.run.restocked>0},
    {title:"커피 진열하기",text:"병커피 냉장고로 이동해 E를 누르면 상자 속 커피가 진열됩니다.",target:"fridge",kind:"box",done:g=>g.run.restocked>0},
    {title:"학생 손님 계산하기",text:"손님은 커피를 직접 가져옵니다. 계산대로 돌아가 준비된 상품을 E로 결제하세요.",target:"counter",done:g=>g.run.served.guest},
    {title:"사건 발생 · 분실물",text:"손님이 가방을 확인하다가 잃어버린 물건을 알아챕니다. 민아에게 가까이 가서 진술을 듣고, 어떤 물건인지 기억하세요. N을 누르면 기억 노트를 볼 수 있어요.",target:"guest",done:g=>g.run.clues.claim},
    {title:"목격자에게 단서 듣기",text:"배달원이 발견한 물건을 내려놓은 뒤 이야기를 해 줍니다. 가까이 가거나 E로 말을 걸어 어디에 두었는지 확인하세요.",target:"finder",done:g=>g.run.clues.witness},
    {title:"다른 물건도 확인하기",text:"계산대의 종이 물건을 E로 집어 보세요. 색과 내용이 민아의 진술과 일치하는지 확인하세요. N으로 진술과 비교할 수 있어요.",target:"decoy",kind:"decoy",done:g=>g.run.clues.decoy},
    {title:"단서 비교하기",text:"주황 봉투에는 마트 영수증이 들어 있어요. 민아가 말한 오디션 확인서와 다르죠? F로 내려놓으세요.",done:g=>g.run.inventory.hand!=="decoy"},
    {title:"일치하는 증거 찾기",text:"배달원이 말한 분실물 보관대를 찾아 종이 물건을 E로 확인하세요. 이름과 내용이 모두 일치하는지 보세요.",target:"evidence",kind:"lost",done:g=>g.run.inventory.hand==="lost"||g.run.returned},
    {title:"주인에게 직접 돌려주기",text:"봉투의 이름은 민아, 내용은 오디션 참가 확인서입니다. 민아에게 가서 E로 건네면 사건 해결!",target:"guest",kind:"lost",done:g=>g.run.returned},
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
        return {title:s.title,text,target,total:STEPS.length,number:this.step+1};
    }
}
