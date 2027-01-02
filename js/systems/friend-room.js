// Peer-only room protocol. No server, authentication, or third-party ICE relay.
export const roomState=()=>({stock:2,drinks:0,hostHand:false,guestHand:false});
export function validPose(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isFinite(p.face)&&Math.abs(p.x)<=8.2&&p.z>=-6.15&&p.z<=6.1&&Math.abs(p.face)<=Math.PI+.01;}
export function validRoom(s){return s&&Number.isInteger(s.stock)&&s.stock>=0&&s.stock<=2&&[0,3,6].includes(s.drinks)&&typeof s.hostHand==="boolean"&&typeof s.guestHand==="boolean"&&s.stock+Number(s.hostHand)+Number(s.guestHand)+s.drinks/3===2;}
export function roomAct(state,who,id,pose,layout){
 if(!validRoom(state)||!validPose(pose)||!["host","guest"].includes(who)||!["stock","fridge"].includes(id))return false;
 const p=layout.points[id];if(Math.hypot(p.x-pose.x,p.z-pose.z)>1.45)return false;
 const key=who+"Hand";
 if(id==="stock"&&!state[key]&&state.stock>0){state.stock--;state[key]=true;return true;}
 if(id==="fridge"&&state[key]&&state.drinks<6){state[key]=false;state.drinks+=3;return true;}
 return false;
}
function encode(desc){return btoa(unescape(encodeURIComponent(JSON.stringify({type:desc.type,sdp:desc.sdp}))));}
function decode(code,type){
 if(typeof code!=="string"||code.length>140000)throw Error("코드 길이를 확인하세요.");
 const v=JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
 if(v?.type!==type||typeof v.sdp!=="string"||v.sdp.length>100000)throw Error("올바른 "+(type==="offer"?"초대":"응답")+" 코드를 입력하세요.");
 return v;
}
export class DirectRoom{
 constructor({onState,onMessage,onStatus}={}){this.onMessage=onMessage;this.onStatus=onStatus;this.onState=onState;this.pc=null;this.channel=null;}
 setup(){
  this.close();
  if(!globalThis.RTCPeerConnection)throw Error("이 브라우저는 직접 연결을 지원하지 않습니다.");
  const pc=this.pc=new RTCPeerConnection({iceServers:[]});
  pc.onconnectionstatechange=()=>{if(this.pc===pc)this.onStatus?.(pc.connectionState);};
  pc.ondatachannel=e=>{if(this.pc===pc)this.wire(e.channel);};
  return pc;
 }
 wire(ch){this.channel=ch;ch.onopen=()=>this.onState?.(true);ch.onclose=()=>this.onState?.(false);ch.onerror=()=>this.onStatus?.("failed");ch.onmessage=e=>{if(typeof e.data!=="string"||e.data.length>10000)return;try{const data=JSON.parse(e.data);if(data&&typeof data==="object")this.onMessage?.(data);}catch{}};}
 async gather(pc){
  if(pc.iceGatheringState==="complete")return;
  await new Promise(resolve=>{const timer=setTimeout(done,5000);function done(){clearTimeout(timer);pc.removeEventListener("icegatheringstatechange",check);resolve();}function check(){if(pc.iceGatheringState==="complete")done();}pc.addEventListener("icegatheringstatechange",check);});
 }
 async invite(){const pc=this.setup();this.wire(pc.createDataChannel("butterfly-work"));await pc.setLocalDescription(await pc.createOffer());await this.gather(pc);return encode(pc.localDescription);}
 async join(code){const pc=this.setup();await pc.setRemoteDescription(decode(code,"offer"));await pc.setLocalDescription(await pc.createAnswer());await this.gather(pc);return encode(pc.localDescription);}
 async accept(code){if(!this.pc||this.pc.signalingState!=="have-local-offer")throw Error("먼저 초대 코드를 만드세요.");await this.pc.setRemoteDescription(decode(code,"answer"));}
 send(v){if(this.channel?.readyState==="open"&&this.channel.bufferedAmount<64000)this.channel.send(JSON.stringify(v));}
 close(){const pc=this.pc,ch=this.channel;this.pc=null;this.channel=null;if(ch){ch.onclose=null;ch.onmessage=null;ch.close();}if(pc)pc.close();this.onState?.(false);}
}

// Four-person host-authoritative room; each invited seat owns its own connection.
export const GROUP_SLOTS=["host","guest1","guest2","guest3"];
export const GROUP_BOXES=4,GROUP_GOAL=GROUP_BOXES*3;
export const groupRoomState=()=>({stock:GROUP_BOXES,drinks:0,hands:Object.fromEntries(GROUP_SLOTS.map(k=>[k,false]))});
export function validGroupRoom(s){
 return !!s&&Number.isInteger(s.stock)&&s.stock>=0&&s.stock<=GROUP_BOXES&&Number.isInteger(s.drinks)&&s.drinks>=0&&s.drinks<=GROUP_GOAL&&s.drinks%3===0&&s.hands&&GROUP_SLOTS.every(k=>typeof s.hands[k]==="boolean")&&s.stock+GROUP_SLOTS.filter(k=>s.hands[k]).length+s.drinks/3===GROUP_BOXES;
}
export function groupAct(s,who,id,pose,layout){
 if(!validGroupRoom(s)||!GROUP_SLOTS.includes(who)||!validPose(pose)||!["stock","fridge"].includes(id))return false;
 const p=layout.points[id];if(!p||Math.hypot(p.x-pose.x,p.z-pose.z)>1.45)return false;
 if(id==="stock"&&!s.hands[who]&&s.stock>0){s.stock--;s.hands[who]=true;return true;}
 if(id==="fridge"&&s.hands[who]&&s.drinks<GROUP_GOAL){s.hands[who]=false;s.drinks+=3;return true;}
 return false;
}
export function releaseGroupHand(s,who){if(validGroupRoom(s)&&GROUP_SLOTS.includes(who)&&s.hands[who]){s.hands[who]=false;s.stock++;return true;}return false;}
export const validRoomId=id=>typeof id==="string"&&/^[a-f0-9]{16}$/.test(id);
export function roomLink(base,type,room,slot,code){
 if(!["invite","reply"].includes(type)||!validRoomId(room)||!GROUP_SLOTS.slice(1).includes(slot)||typeof code!=="string"||code.length>140000)throw Error("링크 정보가 올바르지 않습니다.");
 const url=new URL(base);url.hash=new URLSearchParams({type,room,slot,code}).toString();return url.href;
}
export function parseRoomLink(value){
 try{
  const p=new URL(value).hash.slice(1),q=new URLSearchParams(p),type=q.get("type"),room=q.get("room"),slot=q.get("slot"),code=q.get("code");
  if(!["invite","reply"].includes(type)||!validRoomId(room)||!GROUP_SLOTS.slice(1).includes(slot)||!code||code.length>140000)return null;
  decode(code,type==="invite"?"offer":"answer");
  return {type,room,slot,code};
 }catch{return null;}
}
