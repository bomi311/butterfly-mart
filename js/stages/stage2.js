export default {
    id: 2,
    store: "달빛24",
    title: "잊어버린 약속",
    intro: "공연을 앞둔 손님이 입장권을 찾지 못하고 있다.",
    theme: {wall:"#dbd5ed",trim:"#aaa3cf",floor:"#e0e7ec",shelf:"#a3b6c8"},
    shelves:[{x:-2.7,z:-1.25,w:1.35,d:2.45},{x:-.2,z:.8,w:2.35,d:1.2}],
    drink:"코코아",item:"노란 입장권",gift:"따뜻한 손난로",
    itemLocation:"stock",
    guest:{name:"수아",role:"공연을 기다리는 손님",color:"#d3a0c8",arrival:5,x:2.05,z:2.5,
        line:"공연 입장권을 잃어버렸어요. 2층 B열이었는데 도장은 기억이 안 나요. 공연장 직원이 배달원에게 알려 줬을 거예요."},
    finder:{name:"도윤",role:"물류 기사",color:"#879bbf",arrival:16,leave:46,x:2,z:-.35,
        line:"입장권 세 장을 창고에 뒀어요. 공연장 직원이 수아 씨 표는 달 도장이라고 했어요. 번호는 창문 좌석표를 확인하세요.",
        giftLine:"손이 너무 시려서 마지막 배송이 걱정이에요."},
    visitor:{name:"재이",role:"퇴근길 직장인",color:"#e1b28f",arrival:27,x:-2.05,z:2.65},
    ending:"수아가 입장권을 되찾아 공연을 볼 수 있게 됐다.",
    perfect:"도윤도 손난로를 받아 마지막 배송을 무사히 마쳤다."
};
