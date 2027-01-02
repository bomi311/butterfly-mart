import assert from "node:assert/strict";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";
import {Player} from "../js/player.js";
import {STORY_STREET_BOUNDS,STREET_OBSTACLES,streetDoor} from "../js/street.js";
import {LANDMARKS} from "../js/systems/town.js";
import {FACILITY_DATA,FACILITY_BOUNDS,FACILITY_OBSTACLES,facilityMesh,facilityPoints} from "../js/systems/facilities.js";
import {GROUP_SLOTS,GROUP_GOAL,groupRoomState,validGroupRoom,groupAct,releaseGroupHand,roomLink,parseRoomLink,DirectRoom} from "../js/systems/friend-room.js";
import {spawn,tickCustomers} from "../js/customers.js";
import {shiftPay} from "../js/systems/economy.js";
const fresh=data=>{const g=new Game(data||defaults());g.enableStory();return g;};
let g=fresh();g.chooseCharacter("yuna");g.run.returned=g.run.gifted=g.run.served.guest=true;g.run.inventory.revenue=3200;g.finish();g.depart();g.enterStreet();
const entry=id=>"enter-"+id;
const use=id=>{const p=g.point(id);assert(p,id);assert(!g.player.blocked(p.x,p.z,g.obstacles,g.player.clearance),"reachable "+id);Object.assign(g.player,{x:p.x,z:p.z});g.interact(id);};
for(const p of LANDMARKS){const target=g.point(entry(p.id));for(let i=0;i<6;i++){const from=streetDoor(i),avatar=new Player(from.x,from.z);avatar.bounds=STORY_STREET_BOUNDS;avatar.clearance=.26;assert(avatar.goTo(target,STREET_OBSTACLES,.55));const last=avatar.route.at(-1);assert(avatar.near(target,.55)||last&&Math.hypot(last.x-target.x,last.z-target.z)<=.55,"street facility door reachable "+i+" "+p.id);}
 const mesh=facilityMesh(p.id);assert(mesh.tris.length>100);for(const point of facilityPoints(p.id)){const player=new Player(0,3.25);player.bounds=FACILITY_BOUNDS;assert(player.goTo(point,FACILITY_OBSTACLES,.5));const end=player.route.at(-1);assert(player.near(point,.5)||end&&Math.hypot(end.x-point.x,end.z-point.z)<=.5,"inside facility route");}
}
g.activeStory.energy=30;const initial=g.activeStory.wallet;
use(entry("town-hospital"));assert.equal(g.phase,"facility");use("facility-rest");assert.equal(g.energy,90);assert.equal(g.activeStory.wallet,initial-400);
use("facility-desk");assert.equal(g.activeStory.town.errand,1);g.save();const x=g.player.x,z=g.player.z;g.goHome();assert.equal(g.phase,"home");g=fresh(decode(JSON.stringify(g.data)));assert(g.continueStory());assert.equal(g.phase,"facility");assert.equal(g.facility.id,"town-hospital");assert.equal(g.player.x,x);assert.equal(g.player.z,z);
use("facility-exit");assert.equal(g.phase,"street");use(entry("town-apartment"));use("facility-desk");assert.equal(g.activeStory.town.errand,2);assert.equal(g.activeStory.wallet,initial+200);use("facility-desk");assert.equal(g.activeStory.wallet,initial+200);use("facility-parcel");assert.equal(g.activeStory.town.errand,3);use("facility-exit");
use(entry("town-house"));use("facility-desk");assert.equal(g.activeStory.town.errand,4);assert.equal(g.activeStory.wallet,initial+800);use("facility-rest");assert.equal(g.energy,100);assert(g.activeStory.town.houseMeal);use("facility-desk");assert.equal(g.activeStory.wallet,initial+800);use("facility-exit");assert.equal(g.activeStory.facilityVisit,null);
assert.equal(decode(JSON.stringify(g.data)).story.active.town.errand,4);assert.equal(shiftPay(3200).wage,1820);assert.equal(shiftPay(0).wage,1000);
console.log("PASS V28 18 exterior facility routes, three walkable interiors, resident errands, one-time wallet rewards, energy use and resume from lobby at exact interior position");
const room=groupRoomState(),layout=g.layout,pose=id=>({...layout.points[id],face:0});for(const slot of GROUP_SLOTS)assert(groupAct(room,slot,"stock",pose("stock"),layout));
assert.equal(room.stock,0);assert(!groupAct(room,"host","stock",pose("stock"),layout));assert(releaseGroupHand(room,"guest3"));assert.equal(room.stock,1);assert(groupAct(room,"guest3","stock",pose("stock"),layout));
assert(!groupAct(room,"guest5","fridge",pose("fridge"),layout));assert(!groupAct(room,"guest1","fridge",{x:0,z:0,face:0},layout));for(const slot of GROUP_SLOTS)assert(groupAct(room,slot,"fridge",pose("fridge"),layout));assert.equal(room.drinks,GROUP_GOAL);assert(validGroupRoom(room));assert(!validGroupRoom({...room,stock:1}));
const roomId="1234567890abcdef";const base="https://example.org/friends.html";
const code=type=>btoa(JSON.stringify({type,sdp:"v=0\r\na=test"}));
for(const slot of GROUP_SLOTS.slice(1)){const link=roomLink(base,"invite",roomId,slot,code("offer"));assert.equal(parseRoomLink(link).slot,slot);assert.equal(parseRoomLink(roomLink(base,"reply",roomId,slot,code("answer"))).type,"reply");}
assert.equal(parseRoomLink(base+"#type=invite&room=bad"),null);assert.throws(()=>roomLink(base,"invite",roomId,"guest4",code("offer")));
console.log("PASS V28 four-seat stock conservation, invalid/duplicate actions, disconnect box recovery, unique invite/reply links");
// The WebRTC API is mocked: exercises independent negotiation and message routing, not a real network.
let counter=0;const pending=new Map();
class Channel {
 constructor(){this.readyState="connecting";this.bufferedAmount=0;}
 send(data){this.other?.onmessage?.({data});}
 close(){this.readyState="closed";this.onclose?.();}
}
class MockPC {
 constructor(){this.iceGatheringState="complete";this.signalingState="stable";this.connectionState="new";}
 createDataChannel(){return this.channel=new Channel();}
 async createOffer(){this.id="offer-"+(++counter);pending.set(this.id,this);return {type:"offer",sdp:this.id};}
 async createAnswer(){return {type:"answer",sdp:this.id};}
 async setLocalDescription(d){this.localDescription=d;this.signalingState=d.type==="offer"?"have-local-offer":"stable";}
 async setRemoteDescription(d){
  if(d.type==="offer"){this.id=d.sdp;const h=pending.get(this.id);this.channel=new Channel();h.channel.other=this.channel;this.channel.other=h.channel;this.ondatachannel?.({channel:this.channel});}
  else{this.signalingState="stable";this.channel.readyState=this.channel.other.readyState="open";this.channel.onopen?.();this.channel.other.onopen?.();}
 }
 close(){this.connectionState="closed";}
}
globalThis.RTCPeerConnection=MockPC;
const hosts=[],guests=[],received=[];
for(const slot of GROUP_SLOTS.slice(1)){
 const h=new DirectRoom({onMessage:m=>received.push([slot,m])}),p=new DirectRoom();hosts.push(h);guests.push(p);
 const offer=await h.invite();const invite=parseRoomLink(roomLink(base,"invite",roomId,slot,offer));const answer=await p.join(invite.code);
 await h.accept(parseRoomLink(roomLink(base,"reply",roomId,slot,answer)).code);p.send({type:"hello",seat:slot});
}
assert.equal(received.length,3);assert.deepEqual(received.map(([slot,m])=>[slot,m.seat]),[["guest1","guest1"],["guest2","guest2"],["guest3","guest3"]]);for(const h of hosts)h.close();for(const p of guests)p.close();
console.log("PASS V28 three independent mock peer connections and reply routing (real WebRTC not tested)");
const eye=fresh();eye.chooseCharacter("yuna");eye.data.view="eye";spawn(eye,"guest");const actor=eye.run.actors.guest;actor.state="seekStock";actor.since=eye.elapsed;eye.player.x=6;eye.player.z=4.3;eye.run.inventory.drinks=0;
for(let i=0;i<80;i++){eye.run.elapsed+=.03;tickCustomers(eye,.03);}
if(actor.goal)assert(Math.hypot(actor.goal.x-eye.layout.guestWait.x,actor.goal.z-eye.layout.guestWait.z)<.01,"first-person NPC seeks fixed wait point");
assert.equal(decode(JSON.stringify({...defaults(),directoryDefault28:false,worldNames:true})).worldNames,false);
console.log("PASS V28 first-person fixed NPC destination and old moving-label preference migration");
