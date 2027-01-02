export default {
    id: 1,
    store: "밤비마트",
    title: "마지막 버스",
    intro: "막차를 기다리는 학생이 파란 봉투를 잃어버렸다.",
    theme: { wall: "#f1dbb4", trim: "#78a997", floor: "#e6dfc6", shelf: "#c5a07a" },
    shelves: [{x:-2.7,z:.25,w:1.35,d:2.45},{x:-.25,z:-1.1,w:1.35,d:2.45}],
    drink: "병커피", item: "파란 봉투", gift: "투명 우산",
    itemLocation: "lost",
    guest: { name:"민아", role:"오디션을 앞둔 학생", color:"#e9aa78",
        arrival:7,x:2.05,z:2.5, line:"오디션 확인서를 잃어버렸어요. 예약은 00:20이고 뒤쪽에 별 도장이 찍혀 있었어요. 접수 번호는 기억이 안 나요." },
    finder: {name:"준",role:"야간 배달원",color:"#78a4aa",arrival:18,leave:49,x:2,z:-.35,
        line:"정류장 앞에서 비슷한 서류 세 장을 주워 분실물 보관대에 뒀어요. 창문 접수표에서 예약 번호를 확인해 보세요.",
        giftLine:"저 우산이 없어 비를 맞고 가야 하거든요. 투명 우산 한 개만 가져다 주실 수 있나요?"},
    visitor:{name:"유리",role:"단골 손님",color:"#b4a7cb",arrival:34,x:-1.05,z:2.6},
    ending:"민아가 참가 확인서를 되찾고 마지막 버스를 탔다.",
    perfect:"준이 우산을 쓰고 민아와 함께 정류장까지 갔다."
};
