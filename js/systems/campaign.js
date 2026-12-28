// Retain each branch's best completed timeline, independent of the rolling test log.
const rank=r=>r?.result==="완벽"?2:r?.result==="성공"?1:0;
export function mergeClear(clears,record){
 if(!record||![1,2,3].includes(record.stage)||!rank(record))return;
 const old=clears[record.stage];
 if(!old||rank(record)>rank(old)||rank(record)===rank(old)&&(record.score>old.score||record.score===old.score&&record.duration<old.duration)){
   clears[record.stage]={...record};
 }
}
export function campaignSummary(data){
 const clears={...data.clears};
 for(const r of data.records||[])mergeClear(clears,r);
 const completed=[1,2,3].filter(id=>rank(clears[id])>0);
 return {clears,completed,count:completed.length,perfect:completed.filter(id=>rank(clears[id])===2).length,total:completed.reduce((sum,id)=>sum+clears[id].score,0),time:completed.reduce((sum,id)=>sum+clears[id].duration,0),missing:[1,2,3].filter(id=>!completed.includes(id))};
}
