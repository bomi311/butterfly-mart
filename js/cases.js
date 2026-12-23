// Three plausible physical documents. Neither inventory labels nor mesh colors
// reveal which one matches. The clue links a guest's memory to a public notice.
const CASES=[
    {name:"오디션 참가 확인서",noticeTitle:"심야 오디션 접수표",field:"예약 시간",requested:"00:20",
        rows:[["00:10","A-02"],["00:20","A-07"],["00:30","B-04"]],
        mark:"별",other:"달",wrongCode:"B-04",order:["code","mark","match"],color:"#759fc8"},
    {name:"공연 입장권",noticeTitle:"달빛 공연 좌석 안내",field:"좌석",requested:"2층 B열",
        rows:[["1층 A열","K-06"],["2층 B열","K-12"],["2층 C열","K-15"]],
        mark:"달",other:"별",wrongCode:"K-15",needsWitness:true,order:["match","code","mark"],color:"#e0bf6b"},
    {name:"전시회 초대장",noticeTitle:"새벽 전시회 프로그램",field:"전시 · 회차",requested:"바다 · 00:30",
        rows:[["바다 · 00:10","B-03"],["바다 · 00:30","B-07"],["도시 · 00:30","C-09"]],
        mark:"물결",other:"꽃",wrongCode:"B-03",needsWitness:true,order:["mark","match","code"],color:"#91ba99"}
];
export const isPaper=id=>["paper-a","paper-b","paper-c"].includes(id);
export const paperLabel=id=>"서류 "+id.slice(-1).toUpperCase();
export const markSymbol=mark=>({"별":"★","달":"☾","물결":"≈","꽃":"✿"})[mark]||"";
export function caseFor(stage){
    const c=CASES[stage.id-1],code=c.rows.find(row=>row[0]===c.requested)[1];
    return {...c,code,papers:c.order.map((kind,i)=>({
        id:"paper-"+["a","b","c"][i],
        label:"서류 "+["A","B","C"][i],
        code:kind==="mark"?c.wrongCode:code,
        mark:kind==="code"?c.other:c.mark
    }))};
}
export function paperMatches(c,p){return !!p&&p.code===c.code&&p.mark===c.mark;}
export const noticeText=c=>c.noticeTitle+" · "+c.rows.map(([a,b])=>a+" → "+b).join(" / ");
