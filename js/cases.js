// Each branch has a different final action, not just a recolored mystery.
const CASES=[
    {kind:"document",name:"오디션 참가 확인서",object:"서류",noticeTitle:"심야 오디션 접수표",field:"예약 시간",codeLabel:"접수 번호",markLabel:"도장",requested:"00:20",
        rows:[["00:10","A-02"],["00:20","A-07"],["00:30","B-04"]],
        mark:"별",other:"달",wrongCode:"B-04",order:["code","mark","match"],color:"#759fc8",
        objective:"분실 확인서를 찾아 돌려주기",solved:"확인서를 주인에게 전달함"},
    {kind:"parcel",name:"생일 케이크 예약 상자",object:"상자",noticeTitle:"예약 상품 픽업표",field:"픽업 예약",codeLabel:"주문 번호",markLabel:"내용물 태그",requested:"23:50",
        rows:[["23:40","K-06"],["23:50","K-12"],["00:00","K-15"]],
        mark:"딸기",other:"초코",wrongCode:"K-15",needsWitness:true,order:["match","code","mark"],color:"#e0bf6b",
        objective:"주문을 확인하고 잘못 붙은 배송 라벨 수정",solved:"새 라벨을 붙여 예약 상품 전달함"},
    {kind:"sign",name:"심야 셔틀 운행 안내판",object:"안내판",noticeTitle:"셔틀 출발 안내판",needsWitness:true,
        times:["00:10","00:15","00:20"],stops:["정문 A","측문 B","후문 C"],
        initial:{time:"00:20",stop:"정문 A"},correct:{time:"00:10",stop:"후문 C"},
        routes:[["바다 전시","정상","00:20","정문 A"],["바다 전시","임시","00:10","후문 C"],["도시 전시","임시","00:15","측문 B"]],
        objective:"잘못된 셔틀 안내를 고치고 손님에게 알리기",solved:"셔틀 안내를 수정하고 손님에게 알림"}
];
export const isPaper=id=>["paper-a","paper-b","paper-c"].includes(id);
export const paperLabel=(id,stage)=> (stage?.id===2?"상자 ":"서류 ")+id.slice(-1).toUpperCase();
export const markSymbol=mark=>({"별":"★","달":"☾","물결":"≈","꽃":"✿","딸기":"🍓","초코":"🍫"})[mark]||"";
export function caseFor(stage){
    const c=CASES[stage.id-1];
    if(c.kind==="sign")return {...c,papers:[]};
    const code=c.rows.find(row=>row[0]===c.requested)[1];
    return {...c,code,papers:c.order.map((kind,i)=>({
        id:"paper-"+["a","b","c"][i],label:c.object+" "+["A","B","C"][i],
        code:kind==="mark"?c.wrongCode:code,mark:kind==="code"?c.other:c.mark
    }))};
}
export function paperMatches(c,p){return !!p&&p.code===c.code&&p.mark===c.mark;}
export const noticeText=c=>c.kind==="sign"?"기존 셔틀 안내판 · "+c.initial.time+" / "+c.initial.stop:c.noticeTitle+" · "+c.rows.map(([a,b])=>a+" → "+b).join(" / ");
export const routeText=c=>"배달원이 가져온 배차표 · "+c.routes.map(row=>row.join(" / ")).join(" | ");
export const evidenceName=r=>r.case.kind==="sign"?"공식 배차표":(r.case.kind==="parcel"?"예약 케이크":r.case.object)+" "+r.case.papers.filter(p=>!r.taken[p.id]).length+(r.case.kind==="parcel"?"개":"장");
export const evidenceAvailable=r=>!!r?.foundAvailable&&(r.case.kind==="sign"||r.case.papers.some(p=>!r.taken[p.id]));
