// Fictional world clock. Real-world date and time never affect play.
export const START_CLOCK={yuna:19*60,dohyun:14*60,seorin:60,jun:20*60};
export const WORK_RATE=3, STREET_RATE=2;
export const WINDOWS=[[18,24],[8,23],[0,6],[8,22],[16,24],[0,4]];
const minute=m=>((Math.floor(m)%1440)+1440)%1440;
export function clockLabel(m){
 const t=minute(m);return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");
}
export function period(m){const h=minute(m)/60;return h<6?"dawn":h<12?"morning":h<17?"day":h<19?"evening":"night";}
export const PERIOD_NAMES={dawn:"새벽",morning:"아침",day:"낮",evening:"저녁",night:"밤"};
export function scheduleLabel(i){const w=WINDOWS[i];return w?w.map(h=>String(h).padStart(2,"0")+":00").join(" ~ "):"";}
export function isOpen(i,m){const w=WINDOWS[i];return !!w&&minute(m)>=w[0]*60&&minute(m)<w[1]*60;}
export function nextOpening(i,m){
 if(isOpen(i,m))return m;
 const w=WINDOWS[i];if(!w)return m;
 const start=Math.floor(m/1440)*1440+w[0]*60;return start>=m?start:start+1440;
}
export function penaltyFor(o){
 const missed=!o.resolved,unpaid=!o.guestPaid;
 const delay=Math.min(60,(missed?15:0)+(unpaid?10:0)+(o.disruptions?20:0));
 return {delay,boxes:(unpaid||o.disruptions)?1:0,drinks:missed?1:0};
}
export function penaltyText(p,includeStock=true){const a=[];if(p?.delay)a.push("정리·인수인계 "+p.delay+"분 추가");if(includeStock&&p?.boxes)a.push("다음 매장 물류 상자 −"+p.boxes);if(includeStock&&p?.drinks)a.push("다음 매장 진열 음료 −"+p.drinks+" (최소 0개)");return a.join(" · ");}
