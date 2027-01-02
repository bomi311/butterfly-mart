import {Game} from "./game.js?v=27";
import {defaults} from "./storage.js?v=27";
import {Renderer} from "./renderer.js?v=27";
import {DirectRoom,roomState,validPose,validRoom,roomAct} from "./systems/friend-room.js?v=27";
const $=id=>document.getElementById(id);
const g=new Game({...defaults(),comfort:true,worldNames:false});g.save=()=>{};g.start();
let state=roomState(),role=null,connected=false,remote=null,renderer=null,keys=new Set(),last=0,sendAt=0;
const feedback=t=>$("feedback").textContent=t;
let names=[];try{const data=JSON.parse(localStorage.getItem("butterfly-friends-v1")||"[]");if(Array.isArray(data))names=data.filter(n=>typeof n==="string"&&n.length<=20).slice(0,30);}catch{}
function saveNames(){try{localStorage.setItem("butterfly-friends-v1",JSON.stringify(names));}catch{}}
function list(){const root=$("friend-list");root.replaceChildren();for(const name of names){const li=document.createElement("li"),b=document.createElement("button");li.textContent=name;b.textContent="삭제";b.onclick=()=>{names=names.filter(n=>n!==name);saveNames();list();};li.append(b);root.append(li);}}
$("add-friend").onclick=()=>{const n=$("friend-name").value.trim();if(n&&!names.includes(n)&&names.length<30){names.push(n);saveNames();list();$("friend-name").value="";}};list();
const pose=()=>({x:g.player.x,z:g.player.z,face:g.player.face});
function sync(){g.run.inventory.boxes=state.stock;g.run.inventory.drinks=state.drinks;g.run.inventory.hand=state[(role||"host")+"Hand"]?"box":null;
 $("room-goal").textContent="함께 진열한 음료 "+state.drinks+" / 6개";
 $("room-status").textContent=state.drinks===6?"공동 업무 완료! 두 상자를 모두 진열했어요.":g.run.inventory.hand?"음료 상자를 들고 있어요 · 냉장고에서 E":"창고에서 상자를 집고 음료 냉장고에 진열하세요.";
}
function publish(){peer.send({type:"state",state});sync();}
function remoteAction(msg){if(role!=="host"||!remote)return;if(roomAct(state,"guest",msg.id,remote,g.layout))publish();}
const peer=new DirectRoom({
 onState:ready=>{
  connected=ready;$("connection").textContent=ready?"친구 연결 완료":"연결 전";
  if(ready){$("lobby").hidden=true;$("room").hidden=false;state=roomState();g.player.x=role==="host"?0:2.4;g.player.z=5.15;g.player.face=Math.PI;g.movement.reset();remote=null;renderer??=new Renderer($("world"),$("world-labels"),g);renderer.resize();sync();if(role==="host")publish();}
  else{$("room").hidden=true;$("lobby").hidden=false;keys.clear();g.remotePlayer=null;document.exitPointerLock?.();}
 },
 onStatus:status=>{$("connection").textContent=({new:"초대 준비",connecting:"연결 중",connected:"연결됨",disconnected:"연결 끊김",failed:"연결 실패",closed:"종료"})[status]||status;if(status==="failed")feedback("직접 연결하지 못했습니다. 같은 Wi-Fi에서 두 사람이 다시 초대·응답 코드를 교환해 보세요.");},
 onMessage:m=>{
  if(m.type==="pose"&&validPose(m.pose)&&!g.player.blocked(m.pose.x,m.pose.z,g.obstacles,g.player.clearance)){remote=m.pose;g.remotePlayer={...remote,scene:"store",stage:g.stageIndex,walk:0,hand:state[(role==="host"?"guest":"host")+"Hand"]?"box":null};}
  if(m.type==="state"&&role==="guest"&&validRoom(m.state)){state=m.state;sync();}
  if(m.type==="action")remoteAction(m);
 }
});
async function runButton(fn){try{$("host").disabled=$("join").disabled=$("accept").disabled=true;await fn();}catch(e){feedback(e.message||"연결 방법을 확인하세요.");}finally{$("host").disabled=$("join").disabled=$("accept").disabled=false;}}
$("host").onclick=()=>runButton(async()=>{role="host";$("outgoing").value=await peer.invite();feedback("초대 코드를 친구에게 보내세요. 친구의 응답 코드를 받으면 입력란에 붙여넣고 적용하세요.");});
$("join").onclick=()=>runButton(async()=>{role="guest";$("outgoing").value=await peer.join($("incoming").value);feedback("생성된 응답 코드를 초대한 사람에게 보내세요. 연결되면 자동으로 매장에 입장합니다.");});
$("accept").onclick=()=>runButton(async()=>{await peer.accept($("incoming").value);feedback("직접 연결을 시도하는 중입니다.");});
$("copy").onclick=async()=>{try{await navigator.clipboard.writeText($("outgoing").value);feedback("코드를 복사했습니다.");}catch{$("outgoing").select();feedback("선택된 코드를 Ctrl+C로 복사하세요.");}};
$("leave").onclick=()=>{peer.close();feedback("친구 근무를 종료했습니다.");};
const near=()=>["stock","fridge"].map(id=>({id,d:Math.hypot(g.player.x-g.layout.points[id].x,g.player.z-g.layout.points[id].z)})).filter(p=>p.d<=1.42).sort((a,b)=>a.d-b.d)[0]?.id;
function act(){if(!connected)return;const id=near();if(!id)return;if(role==="host"){if(roomAct(state,role,id,pose(),g.layout))publish();}else{peer.send({type:"pose",pose:pose()});peer.send({type:"action",id});}}
$("room-action").onclick=act;
window.addEventListener("keydown",e=>{if(!connected||e.target.matches("input,textarea"))return;const k=e.key.toLowerCase();if(["w","a","s","d","arrowleft","arrowright","arrowup","arrowdown","e","shift"].includes(k)){e.preventDefault();if(k==="e"){if(!e.repeat)act();}else keys.add(k);}});
window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));window.addEventListener("blur",()=>keys.clear());
$("look").onclick=()=>{if(document.pointerLockElement===$("world"))document.exitPointerLock();else $("world").requestPointerLock?.();};
document.addEventListener("mousemove",e=>{if(connected&&document.pointerLockElement===$("world"))g.look(-e.movementX*.0018,-e.movementY*.0015);});
function frame(t){const dt=Math.min(.08,Math.max(0,(t-last)/1000));last=t;if(connected&&renderer){g.movement.step(g.player,keys,dt,g.obstacles,g.turnRate,g.data.walkFactor);const id=near(),b=$("room-action");b.disabled=!id;b.textContent=id==="stock"?"E · 상자 집기":id==="fridge"?"E · 음료 진열":"대상 가까이 이동하세요";if(t-sendAt>=100){peer.send({type:"pose",pose:pose()});sendAt=t;}renderer.draw(dt);}requestAnimationFrame(frame);}requestAnimationFrame(frame);
