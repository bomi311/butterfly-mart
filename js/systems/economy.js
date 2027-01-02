// Store turnover and the character's earnings are deliberately separate.
export const SALES_TARGET=3000;
export const PACK_PRICE=700;
export const balance=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000?n:0;
export const grossSales=r=>balance(r?.inventory?.revenue);
export function shiftPay(revenue){
 const sales=balance(revenue),met=sales>=SALES_TARGET;
 return {revenue:sales,wage:1000+Math.floor(sales/10)+(met?500:0),salesTargetMet:met};
}
export function applyIncome(active,outcome){
 const pay=shiftPay(outcome.revenue);
 Object.assign(outcome,pay);active.wallet=balance(active.wallet)+pay.wage;
}
export const won=n=>"₩"+balance(n).toLocaleString("ko-KR");
