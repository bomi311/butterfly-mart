import {STAGES} from "./index.js?v=9.0";
const [a,b,c]=STAGES;
export const STORY_STORES=[
 ...STAGES,
 {...b,id:4,template:2,store:"별빛 픽업점",title:"잘못 전달된 주문",intro:"예약 픽업대에서 서로 다른 주문을 확인해야 한다.",theme:{wall:"#c9dfdf",trim:"#649ca5",floor:"#d9e8e7",shelf:"#8ea9b0"},drink:"차가운 라테",item:"예약 디저트",guest:{...b.guest,name:"은서",arrival:6},finder:{...b.finder,name:"준",arrival:14},visitor:{...b.visitor,name:"민아",arrival:27},ending:"은서에게 정확한 주문을 건네고, 준은 다음 배송지로 향했다.",perfect:"은서와 준이 서로의 사정을 이해하고 함께 다음 배송을 마쳤다."},
 {...a,id:5,template:1,store:"골목마트",title:"오래된 약속",intro:"누군가 소중한 확인서를 골목에 떨어뜨렸다.",theme:{wall:"#ead7b8",trim:"#a88763",floor:"#d7c9af",shelf:"#986e50"},drink:"캔커피",item:"촬영 확인서",guest:{...a.guest,name:"수아",arrival:6},finder:{...a.finder,name:"시우",arrival:16},visitor:{...a.visitor,name:"하린",arrival:30},ending:"수아가 확인서를 되찾아 오래 기다렸던 약속을 지켰다.",perfect:"수아와 시우가 비를 피해 함께 오래된 골목을 지나갔다."},
 {...c,id:6,template:3,store:"나비길 심야점",title:"시간이 멈춘 골목",intro:"오래된 영수증에 적힌 주소 끝에 가게가 있다.",theme:{wall:"#d2ccdf",trim:"#69758f",floor:"#ddd4df",shelf:"#9481a3"},drink:"홍차",guest:{...c.guest,name:"민아",arrival:5},finder:{...c.finder,name:"준",arrival:13},visitor:{...c.visitor,name:"수아",arrival:27},ending:"영수증에 얽힌 손님들이 마지막 셔틀을 함께 탔다.",perfect:"잊혔던 밤의 약속이 다시 이어지고, 골목의 편의점에 아침이 찾아왔다."}
];
export const templateOf=s=>s.template??s.id;
