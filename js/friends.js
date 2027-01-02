import {Game} from "./game.js?v=28";
import {defaults} from "./storage.js?v=28";
import {Renderer} from "./renderer.js?v=28";
import {DirectRoom,GROUP_SLOTS,GROUP_GOAL,groupRoomState,validGroupRoom,groupAct,releaseGroupHand,validPose,roomLink,parseRoomLink} from "./systems/friend-room.js?v=28";
const $=id=>document.getElementById(id);
const peerSlots=GROUP_SLOTS.slice(1),colors=["#80aa8b","#b18cce","#80a4ce","#d9a77c"];
const g=new Game({...defaults(),comfort:true,worldNames:false,view:"close"});g.save=()=>{};g.start();g.groupMode=true;
const originalPoint=g.point.bind(g);g.point=id=>["stock","fridge"].includes(id)?originalPoint(id):null;g.points=()=>["stock","fridge"].map(id=>g.point(id));
let role=null,roomId=null,self="host",slots={},hostPeer=null,started=false,state=groupRoomState(),roster={},poses={},renderer=null,last=0,sendAt=0,keys=new Set(),invite=null,replyLink="",bus=null;
const base=location.href.split("#")[0];
const feedback=t=>{$("feedback").textContent=t;};
const text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v;};
const safeName=n=>typeof n==="string"?n.trim().slice(0,20)||"알바생":"알바생";
try{$("my-name").value=safeName(localStorage.getItem("butterfly-room-name")||"알바생");}catch{}
function myName(){const n=safeName($("my-name").value);try{localStorage.setItem("butterfly-room-name",n);}catch{}return n;}
function newId(){const a=new Uint8Array(8);crypto.getRandomValues(a);return [...a].map(n=>n.toString(16).padStart(2,"0")).join("");}
function show(view){for(const id of ["entry","host-room","guest-room","answer-page"])$(id).hidden=id!==view;$("lobby").hidden=false;$("room").hidden=true;}
function status(t){text("connection",t);}
function pose(){return {x:g.player.x,z:g.player.z,face:g.player.face};}
function poseAllowed(p){return validPose(p)&&!g.player.blocked(p.x,p.z,g.obstacles,g.player.clearance);}
function sendAll(msg){for(const k of peerSlots)if(slots[k]?.connected)slots[k].peer.send(msg);}
function validRoster(r){return r&&typeof r==="object"&&GROUP_SLOTS.every(k=>r[k]===undefined||typeof r[k]==="string"&&r[k].length<=20);}
let recent=[];try{const raw=JSON.parse(localStorage.getItem("butterfly-recent-friends")||"[]");if(Array.isArray(raw))recent=raw.filter(n=>typeof n==="string").slice(0,12);}catch{}
function renderRecent(){text("recent-friends",recent.length?recent.join(" · ")+" (이 브라우저의 별명 기록)":"아직 연결한 친구가 없어요.");}
function rememberFriends(){for(const k of GROUP_SLOTS)if(k!==self&&roster[k]&&!/^친구 [123]$/.test(roster[k])&&roster[k]!=="방장")recent=[roster[k],...recent.filter(n=>n!==roster[k])].slice(0,12);try{localStorage.setItem("butterfly-recent-friends",JSON.stringify(recent));}catch{}renderRecent();}
renderRecent();
function setRoster(r){if(validRoster(r)){roster={...r};rememberFriends();}}
function snapshot(){return {type:"snapshot",state,roster,poses};}
function publish(){sendAll(snapshot());sync();}
function updateStock(){g.run.inventory.boxes=state.stock;g.run.inventory.drinks=state.drinks;g.run.inventory.hand=state.hands[self]?"box":null;}
function sync(){
 updateStock();
 text("room-goal","함께 진열한 음료 "+state.drinks+" / "+GROUP_GOAL+"개");
 text("room-status",state.drinks===GROUP_GOAL?"모든 상자를 진열했어요!":state.hands[self]?"음료 상자를 들고 있어요 · 냉장고에서 E":"창고에서 상자를 집고 음료 냉장고에 진열하세요.");
 text("room-stock","창고 · "+state.stock+"상자");text("room-drinks","냉장고 · "+state.drinks+" / "+GROUP_GOAL+"개");
 const root=$("room-members"),names=GROUP_SLOTS.filter(k=>roster[k]).map(k=>roster[k]+(k===self?" (나)":""));
 const sig=JSON.stringify(names);if(root.dataset.sig!==sig){root.dataset.sig=sig;root.replaceChildren();for(const n of names){const e=document.createElement("span");e.textContent=n;root.append(e);}}
 $("finish-room").hidden=!started||state.drinks!==GROUP_GOAL;
 if(state.drinks===GROUP_GOAL)keys.clear();
}
function makeSeat(k,guest=false){
 const s=slots[k],connected=k==="host"||!!s?.connected||guest&&!!roster[k],name=roster[k]||(!guest&&k==="host"?myName():null);
 const el=document.createElement("article");el.className="seat"+(connected?" connected":"");
 const label=document.createElement("small");label.textContent=k==="host"?"방장":"친구 "+k.slice(-1);el.append(label);
 const title=document.createElement("strong");title.textContent=name||(!guest&&s?.pending?"초대 준비 중":"빈 자리");el.append(title);
 const st=document.createElement("span");st.className="seat-status";st.textContent=connected?(k===self?"나 · 준비 완료":"연결 완료"):s?.inviteUrl?"응답 링크 기다리는 중":"초대 가능";el.append(st);
 if(!guest&&k!=="host"&&!connected){const b=document.createElement("button");b.disabled=!!s?.pending||started;b.textContent=s?.inviteUrl?"초대 링크 다시 복사":"초대 링크 만들기";b.onclick=()=>inviteSeat(k);el.append(b);
  if(s?.inviteUrl){const reset=document.createElement("button");reset.className="secondary";reset.textContent="새 초대 링크 만들기";reset.onclick=()=>inviteSeat(k,true);reset.disabled=started;el.append(reset);
   const details=document.createElement("details"),summary=document.createElement("summary"),url=document.createElement("input");summary.textContent="초대 링크 직접 보기";url.readOnly=true;url.value=s.inviteUrl;url.setAttribute("aria-label","친구 초대 링크");url.onclick=()=>url.select();details.append(summary,url);el.append(details);}}
 return el;
}
function renderSeats(){
 if(role==="host"){
  const root=$("seats");root.replaceChildren();for(const k of GROUP_SLOTS)root.append(makeSeat(k));
  const n=1+peerSlots.filter(k=>slots[k]?.connected).length;text("host-count",n+" / 4");$("start-room").disabled=n<2||started;text("start-room",n<2?"함께 근무 시작하기 · 2명 이상":"함께 근무 시작하기 · "+n+"명");
 }else if(role==="guest"){
  const root=$("guest-seats");root.replaceChildren();for(const k of GROUP_SLOTS)root.append(makeSeat(k,true));
 }
}
async function copyLink(url){
 try{await navigator.clipboard.writeText(url);feedback("링크를 복사했어요. 친구에게 보내세요.");}
 catch{const field=document.createElement("textarea");field.value=url;field.setAttribute("readonly","");field.style.cssText="position:fixed;left:20px;bottom:20px;width:min(600px,90vw);height:75px;z-index:50";document.body.append(field);field.select();feedback("선택된 링크를 Ctrl+C로 복사하세요. 입력란 밖을 클릭하면 닫혀요.");field.addEventListener("blur",()=>field.remove(),{once:true});}
}
function installBus(){
 if(bus){bus.close();bus=null;}
 if(typeof BroadcastChannel!=="function")return;
 bus=new BroadcastChannel("butterfly-room-"+roomId);bus.onmessage=e=>{if(role==="host"&&e.data?.type==="reply"&&typeof e.data.url==="string")acceptReply(e.data.url).catch(err=>feedback(err.message));};
}
function closePeers(){
 for(const k of peerSlots){const s=slots[k];if(s){s.peer?.close();slots[k]=undefined;}}
 const p=hostPeer;hostPeer=null;p?.close();bus?.close();bus=null;
}
function exitGame(){started=false;keys.clear();g.remotePlayers=[];if(document.pointerLockElement)document.exitPointerLock?.();$("room").hidden=true;$("lobby").hidden=false;}
function clearRoom(){exitGame();const old=role;role=null;closePeers();slots={};roster={};poses={};roomId=null;self="host";replyLink="";state=groupRoomState();show("entry");status("친구 로비");$("invite-ready").hidden=true;$("join-form").hidden=true;$("entry").querySelector(".entry-actions").hidden=false;text("lobby-title","친구와 함께 근무하기");text("lobby-desc","같은 편의점에서 음료 상자를 옮기고 진열하세요.");if(old)history.replaceState(null,"",base);}
function hostLobby(){
 clearRoom();role="host";self="host";roomId=newId();roster={host:myName()};show("host-room");status("방장 · 초대 대기");text("lobby-title","내 친구 방");text("lobby-desc","빈 자리의 초대 링크를 만들어 친구에게 보내세요.");installBus();renderSeats();
}
$("create-room").onclick=hostLobby;
$("show-join").onclick=()=>{$("join-form").hidden=!$("join-form").hidden;};
$("close-host").onclick=()=>{clearRoom();feedback("방을 닫았어요.");};
$("leave-guest").onclick=()=>{clearRoom();feedback("친구 방에서 나왔어요.");};
function rosterUpdate(){sendAll({type:"roster",roster});renderSeats();}
function makeHostPeer(k){
 const slot={pending:true,connected:false,inviteUrl:null,peer:null};slots[k]=slot;
 const peer=new DirectRoom({
  onState:ready=>{
   if(role!=="host"||slots[k]!==slot)return;
   const was=slot.connected;slot.connected=ready;
   if(ready){slot.pending=false;roster[k]="친구 "+k.slice(-1);rosterUpdate();feedback(roster[k]+" 연결 완료! 2~4명이 준비되면 시작하세요.");}
   else if(was){delete roster[k];delete poses[k];releaseGroupHand(state,k);slot.inviteUrl=null;slot.pending=false;rosterUpdate();if(started)publish();feedback("친구 한 명이 나갔어요.");}
  },
  onStatus:s=>{if(slots[k]!==slot)return;if(s==="failed"){slot.pending=false;slot.inviteUrl=null;renderSeats();feedback("친구 "+k.slice(-1)+" 연결 실패. 같은 Wi-Fi에서 새 초대 링크를 만들어 보세요.");}},
  onMessage:m=>{
   if(role!=="host"||slots[k]!==slot||!slot.connected||!m)return;
   if(m.type==="hello"){roster[k]=safeName(m.name);rememberFriends();rosterUpdate();}
   if(!started)return;
   if(m.type==="pose"&&poseAllowed(m.pose)){poses[k]={...m.pose};}
   if(m.type==="action"&&poseAllowed(m.pose)&&groupAct(state,k,m.id,m.pose,g.layout)){poses[k]={...m.pose};publish();}
  }
 });slot.peer=peer;return slot;
}
async function inviteSeat(k,force=false){
 if(role!=="host"||started||!peerSlots.includes(k))return;
 const current=slots[k];if(current?.connected||current?.pending)return;
 if(current?.inviteUrl&&!force){await copyLink(current.inviteUrl);return;}
 current?.peer.close();const slot=makeHostPeer(k);renderSeats();feedback("친구 "+k.slice(-1)+" 초대 링크 만드는 중…");
 try{const code=await slot.peer.invite();if(role!=="host"||slots[k]!==slot)return;slot.inviteUrl=roomLink(base,"invite",roomId,k,code);slot.pending=false;renderSeats();await copyLink(slot.inviteUrl);}
 catch(e){slot.pending=false;slot.inviteUrl=null;renderSeats();feedback(e.message||"초대 링크를 만들지 못했어요.");}
}
async function acceptReply(value){
 const info=parseRoomLink(value);
 if(role!=="host"||!info||info.type!=="reply"||info.room!==roomId||!slots[info.slot]?.inviteUrl)throw Error("이 방의 친구가 보내준 올바른 응답 링크를 입력하세요.");
 const slot=slots[info.slot];if(slot.connected){feedback("이미 연결된 친구예요.");return;}
 if(slot.accepting){return;}slot.accepting=true;
 try{await slot.peer.accept(info.code);feedback("친구 "+info.slot.slice(-1)+" 연결 중…");}
 finally{slot.accepting=false;}
}
$("accept-reply").onclick=async()=>{try{await acceptReply($("answer-input").value.trim());$("answer-input").value="";}catch(e){feedback(e.message);}};
function setupInvite(info){
 invite=info;show("entry");$("entry").querySelector(".entry-actions").hidden=true;$("join-form").hidden=true;$("invite-ready").hidden=false;
 text("lobby-title","친구의 초대를 받았어요");text("lobby-desc","별명을 입력하면 친구와 연결할 수 있어요.");status("초대받음");
}
async function joinInvite(info){
 if(!info||info.type!=="invite")throw Error("올바른 초대 링크를 입력하세요.");
 const name=myName();role="guest";self=info.slot;roomId=info.room;roster={host:"방장",[self]:name};show("guest-room");$("reply-ready").hidden=true;$("guest-wait").hidden=true;
 status("응답 링크 준비 중");text("guest-heading","친구 방 참가 · "+name);
 let peer;peer=new DirectRoom({
  onState:ready=>{if(role!=="guest"||hostPeer!==peer)return;if(ready){status("방 입장 완료");$("reply-ready").hidden=true;$("guest-wait").hidden=false;peer.send({type:"hello",name});renderSeats();feedback("연결됐어요. 방장이 시작할 때까지 기다리세요.");}else if(started||!$("guest-wait").hidden){exitGame();show("guest-room");$("reply-ready").hidden=false;$("guest-wait").hidden=true;status("연결 끊김");feedback("방장과 연결이 끊겼어요. 새로 초대를 받아 주세요.");}},
  onStatus:s=>{if(role==="guest"&&hostPeer===peer&&["failed","disconnected"].includes(s)){status("연결 실패");feedback("연결하지 못했어요. 같은 Wi-Fi에서 새 초대 링크를 받아 다시 시도하세요.");}},
  onMessage:m=>{
   if(role!=="guest"||hostPeer!==peer||!m)return;
   if(m.type==="roster"&&validRoster(m.roster)){setRoster(m.roster);renderSeats();}
   if(m.type==="start"&&validGroupRoom(m.state)&&validRoster(m.roster)){state=m.state;setRoster(m.roster);enterGame();readPoses(m.poses);sync();}
   if(m.type==="snapshot"&&started&&validGroupRoom(m.state)&&validRoster(m.roster)){state=m.state;setRoster(m.roster);readPoses(m.poses);sync();}
   if(m.type==="poses"&&started)readPoses(m.poses);
   if(m.type==="stop"){exitGame();show("guest-room");$("guest-wait").hidden=false;renderSeats();feedback("근무가 끝났어요. 방장이 다시 시작할 수 있어요.");}
  }
 });hostPeer=peer;
 try{const answer=await peer.join(info.code);if(role!=="guest"||hostPeer!==peer)return;replyLink=roomLink(base,"reply",roomId,self,answer);$("reply-url").value=replyLink;$("reply-ready").hidden=false;status("응답 링크 전달 대기");feedback("응답 링크 복사 버튼을 누르고 초대한 친구에게 보내세요.");}
 catch(e){clearRoom();throw e;}
}
$("join-link").onclick=()=>joinInvite(parseRoomLink($("invite-input").value.trim())).catch(e=>feedback(e.message));
$("join-invite").onclick=()=>joinInvite(invite).catch(e=>feedback(e.message));
$("copy-reply").onclick=()=>copyLink(replyLink);
function readPoses(v){if(!v||typeof v!=="object")return;const clean={};for(const k of GROUP_SLOTS)if(k!==self&&roster[k]&&poseAllowed(v[k]))clean[k]={...v[k]};poses=clean;}
const spawnPoints=[{x:0,z:5.15},{x:2.4,z:5.15},{x:-1.4,z:5.15},{x:3.4,z:5.15}];
function enterGame(){
 started=true;keys.clear();const pos=spawnPoints[GROUP_SLOTS.indexOf(self)];Object.assign(g.player,pos,{face:Math.PI});g.movement.reset();$("lobby").hidden=true;$("room").hidden=false;renderer??=new Renderer($("world"),$("world-labels"),g);renderer.resize();sync();
}
$("start-room").onclick=()=>{
 if(role!=="host"||started||peerSlots.filter(k=>slots[k]?.connected).length<1)return;
 // Cancel unresolved invitations. Connected friends keep their data channels.
 for(const k of peerSlots)if(slots[k]&&!slots[k].connected){const peer=slots[k].peer;delete slots[k];peer.close();}
 state=groupRoomState();poses={};for(const k of GROUP_SLOTS)if(roster[k])poses[k]={...spawnPoints[GROUP_SLOTS.indexOf(k)],face:Math.PI};
 enterGame();sendAll({type:"start",state,roster,poses});publish();status("협동 근무 중");
};
function returnRoom(){
 if(role==="host"){sendAll({type:"stop"});exitGame();show("host-room");renderSeats();status("방장 · 준비 완료");feedback("친구 방으로 돌아왔어요. 다시 근무할 수 있어요.");}
 else{clearRoom();feedback("친구 로비로 돌아왔어요.");}
}
$("leave").onclick=returnRoom;$("finish-return").onclick=returnRoom;
const near=()=>["stock","fridge"].map(id=>({id,d:Math.hypot(g.player.x-g.layout.points[id].x,g.player.z-g.layout.points[id].z)})).filter(p=>p.d<=1.42).sort((a,b)=>a.d-b.d)[0]?.id;
function act(){if(!started||state.drinks===GROUP_GOAL)return;const id=near();if(!id)return;if(role==="host"){if(groupAct(state,self,id,pose(),g.layout))publish();}else hostPeer?.send({type:"action",id,pose:pose()});}
$("room-action").onclick=act;
window.addEventListener("keydown",e=>{if(!started||state.drinks===GROUP_GOAL||e.target.matches?.("input,textarea"))return;const k=e.key.toLowerCase();if(["w","a","s","d","arrowleft","arrowright","arrowup","arrowdown","e","shift"].includes(k)){e.preventDefault();if(k==="e"){if(!e.repeat)act();}else keys.add(k);}});
window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));window.addEventListener("blur",()=>keys.clear());
$("look").onclick=()=>{if(document.pointerLockElement===$("world"))document.exitPointerLock();else $("world").requestPointerLock?.();$("look").blur();};
document.addEventListener("mousemove",e=>{if(started&&document.pointerLockElement===$("world"))g.look(-e.movementX*.0018,-e.movementY*.0015);});
function frame(t){
 const dt=Math.min(.08,Math.max(0,(t-last)/1000));last=t;
 if(started&&renderer){
  if(state.drinks!==GROUP_GOAL)g.movement.step(g.player,keys,dt,g.obstacles,g.turnRate,g.data.walkFactor);
  const id=near(),b=$("room-action");b.disabled=!id||state.drinks===GROUP_GOAL;
  const label=id==="stock"?(state.hands[self]?"상자를 들고 있어요":"E · 상자 집기"):id==="fridge"?(state.hands[self]?"E · 음료 진열":"창고에서 상자를 가져오세요"):"대상 가까이 이동하세요";if(b.textContent!==label)b.textContent=label;
  if(t-sendAt>=100){if(role==="host"){poses.host=pose();sendAll({type:"poses",poses});}else hostPeer?.send({type:"pose",pose:pose()});sendAt=t;}
  g.remotePlayers=GROUP_SLOTS.filter(k=>k!==self&&roster[k]&&poses[k]).map(k=>({...poses[k],scene:"store",stage:g.stageIndex,walk:0,color:colors[GROUP_SLOTS.indexOf(k)],hand:state.hands[k]?"box":null}));
  renderer.draw(dt);
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
const initial=parseRoomLink(location.href);
if(initial?.type==="invite")setupInvite(initial);
else if(initial?.type==="reply"){
 show("answer-page");status("응답 전달");$("copy-answer").onclick=()=>copyLink(location.href);
 if(typeof BroadcastChannel==="function"){const channel=new BroadcastChannel("butterfly-room-"+initial.room);channel.postMessage({type:"reply",url:location.href});text("answer-status","기존 방 탭에 응답 링크를 보냈어요. 그 탭에서 연결 여부를 확인하세요. 연결되지 않으면 이 링크를 복사해 기존 방의 입력란에 붙여넣으세요.");setTimeout(()=>channel.close(),1500);}
 else text("answer-status","응답 링크를 복사해 초대한 방의 입력란에 붙여넣으세요.");
}
