import assert from "node:assert/strict";
import fs from "node:fs";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";
import {ENDINGS} from "../js/systems/story.js";
import {spawn} from "../js/customers.js";
import {Renderer} from "../js/renderer.js";
import {UI} from "../js/ui.js";
class Element{
    constructor(){this.style={};this.dataset={};this.classList={toggle(){},remove(){},add(){}};this.children=[];}
    append(...e){this.children.push(...e);}
    replaceChildren(...e){this.children=e;}
    remove(){}
    addEventListener(){}
    showModal(){this.open=true;}
    close(){this.open=false;}
}
const html=fs.readFileSync(new URL("../index.html",import.meta.url),"utf8");
const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
globalThis.document={getElementById:id=>ids.get(id),createElement:()=>new Element(),body:new Element()};
globalThis.ResizeObserver=class{observe(){}};
let pixels;
const ctx={createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:img=>{pixels=img;}};
const canvas=ids.get("world");canvas.getContext=kind=>kind==="2d"?ctx:null;
let size={width:1310,height:502};canvas.parentElement={getBoundingClientRect:()=>size};
const game=new Game(defaults()),ui=new UI(game),renderer=new Renderer(canvas,ids.get("world-labels"),game);
const debug=(name)=>{
    if(!process.env.PREVIEW)return;
    const {width:w,height:h,data}=pixels,out=Buffer.alloc(w*h*3);
    for(let i=0;i<w*h;i++)for(let c=0;c<3;c++)out[i*3+c]=data[i*4+3]?data[i*4+c]:[40,65,72][c];
    fs.writeFileSync("/tmp/"+name+".ppm",Buffer.concat([Buffer.from("P6\n"+w+" "+h+"\n255\n"),out]));
    console.log(name,[...renderer.labelMap.values()].filter(e=>!e.hidden).map(e=>e.textContent||e.dataset.label).join(" | "));
};
game.start();for(let i=0;i<3*30;i++)game.tick(1/30);
renderer.draw();ui.render();assert.equal(ids.get("subtitle").hidden,true);
assert(pixels.data.some((v,i)=>i%4===3&&v===255));debug("mart-register");
for(let i=0;i<13*30;i++){
    game.tick(1/30);if(game.checkoutCustomer)game.interact("counter");
}
renderer.draw();ui.render();assert.equal(ids.get("subtitle").hidden,false);debug("mart-customer");
game.player.x=5.5;game.player.z=-2.4;game.data.reduced=true;renderer.draw();ui.render();debug("mart-coffee");
game.player.x=-6.45;game.player.z=-3.25;renderer.draw();ui.render();debug("mart-stock");
game.data.reduced=false;
size={width:1650,height:800};renderer.resize();renderer.draw();ui.render();
game.rotate(Math.PI/2);renderer.draw();game.pause();ui.render();assert.equal(ids.get("overlay").hidden,false);
game.switchStage(2);renderer.draw();ui.render();assert.equal(ids.get("store-name").textContent,"새벽상점");
console.log("PASS mock DOM, contextual speech, canvas fallback, two camera viewport sizes, pause, stage switch");
ids.get("start").onclick();ui.render();renderer.draw();
assert(game.tutorial);assert.equal(ids.get("guide-card").hidden,false);assert.equal(ids.get("time").textContent,"연습 · ∞");
assert.equal(ids.get("stage-select").disabled,true);
ids.get("tutorial").onclick();ui.render();
assert.equal(game.stage.id,3);assert.equal(ids.get("secondary-start").hidden,false);
ids.get("secondary-start").onclick();ui.render();
assert.equal(game.tutorial,null);assert.equal(game.phase,"running");assert.equal(ids.get("guide-label").textContent,"편의점 근무");
console.log("PASS first-start tutorial, guide and direct main-game option in mock DOM");
game.switchStage(0);game.start();game.run.foundAvailable=true;
game.player.x=game.layout.item.approach.x;game.player.z=game.layout.item.approach.z;
game.interact("evidence");ui.render();renderer.draw();
assert.equal(ids.get("inspection").hidden,false);
assert.equal(ids.get("overlay").hidden,true);
const panel=ids.get("inspection-content"),tray=panel.children[1];
assert.equal(tray.children.length,5);
tray.children[0].onclick();assert.equal(game.inspection.kind,"paper");
assert.equal(game.inspection.side,"front");
panel.children[1].onclick();assert.equal(game.inspection.side,"back");
assert(game.paperRead("paper-a"));
const take=panel.children[2].children.at(-1);
assert.equal(take.disabled,false);take.onclick();
assert.equal(game.run.inventory.hand,"paper-a");assert.equal(ids.get("inspection").hidden,true);
ids.get("inspect-held").onclick();assert.equal(game.inspection.fromTray,false);ids.get("inspection-close").onclick();
assert.equal(game.phase,"running");console.log("PASS mock DOM tray inspection, front/back click, take, reinspection and close");

game.switchStage(2);game.start();
game.player.x=game.layout.points.window.x;game.player.z=game.layout.points.window.z;
game.interact("window");ui.render();
assert.equal(game.inspection.kind,"sign");
assert.equal(ids.get("inspection-title").textContent,"창문 셔틀 안내판 · 수정");
const signPanel=ids.get("inspection-content"),sign=signPanel.children[1];
sign.children[2].children[3].onclick();assert.notEqual(game.inspection.draft.time,game.run.case.initial.time);
assert.equal(signPanel.children[2].disabled,true,"Cannot save without source clues");
game.closeInspection();ui.render();assert.equal(ids.get("inspection").hidden,true);
console.log("PASS mock DOM sign editor dial, missing-clue gate, close");

// Verify the early ending panel reflects the actual time without waiting for 120 s.
game.start();game.tick(12);game.run.returned=true;game.run.gifted=true;game.run.served.guest=true;
game.finishIfComplete();ui.render();
assert.equal(game.phase,"success");assert.equal(ids.get("overlay-title").textContent,"완벽한 시간선");
assert(ids.get("overlay-description").textContent.includes("12.0초 만에 조기 종료"));
assert.equal(game.data.records.at(-1).duration,12);
assert.equal(ids.get("secondary-start").hidden,false); // unsolved earlier stages remain
assert.equal(ids.get("finale").hidden,true);
ids.get("secondary-start").onclick();ui.render();assert.equal(game.elapsed,0);assert.equal(game.phase,"running");
console.log("PASS early result panel, actual completion time and restart");

// The actual stock shelf is labeled even inside the stockroom.
game.switchStage(1);game.start();game.data.reduced=true;game.data.view="third";
game.player.x=game.layout.points.stock.x;game.player.z=game.layout.points.stock.z;
renderer.draw(.1);renderer.draw(.1);ui.render();
assert.equal(renderer.labelMap.get("sign-stock").hidden,true);
const stockLabel=renderer.labelMap.get("sign-stock-box");
assert.equal(stockLabel.hidden,false);assert.equal(stockLabel.dataset.id,"stock");
assert(stockLabel.textContent.includes("코코아 재고 상자"));
assert(ids.get("interaction-hint").textContent.includes("코코아"));
debug("mart-cocoa-stock");
console.log("PASS actual cocoa shelf label renders in the stockroom, independently of entrance/cake signs");

// Both controls are outside the scrollable timeline; successful players walk to the next branch.
assert(html.includes('<div class="overlay-copy" id="overlay-copy">'));
assert(html.includes('</div>\n                        <div class="overlay-actions">'));
const css=fs.readFileSync(new URL("../css/game.css",import.meta.url),"utf8");
assert(css.includes(".overlay-actions{flex:0 0 auto"));
assert(css.includes(".overlay-copy{min-height:0;overflow:hidden"));
assert(css.includes(".result-chain{max-height:138px;min-height:0;flex:1 1 auto;overflow-y:auto"));
assert(css.includes("overscroll-behavior:contain"));
game.switchStage(1);game.start();game.run.returned=true;game.run.served.guest=true;game.run.gifted=true;game.finishIfComplete();ui.render();
assert(ids.get("start").textContent.includes("퇴근하기"));
assert.equal(ids.get("secondary-start").hidden,false);
assert.equal(ids.get("secondary-start").textContent,"같은 매장 다시 근무");
ids.get("secondary-start").onclick();ui.render();assert.equal(game.stage.id,2);assert.equal(game.elapsed,0);assert.equal(game.phase,"running");
game.run.returned=true;game.run.served.guest=true;game.run.gifted=true;game.finishIfComplete();ui.render();
ids.get("start").onclick();ui.render();assert.equal(game.stage.id,2);assert.equal(game.phase,"offDuty");assert.equal(ids.get("overlay").hidden,true);
game.navigate("exit");for(let i=0;i<300&&game.phase==="offDuty";i++)game.tick(1/30);
assert.equal(game.phase,"street");ui.render();renderer.draw();debug("mart-street");assert.equal(ids.get("time").textContent,"이동 · ∞");
game.navigate("store-2");for(let i=0;i<600&&game.phase==="street";i++)game.tick(1/30);
assert.equal(game.stage.id,3);assert.equal(game.phase,"running");assert.equal(game.elapsed,0);
console.log("PASS result actions outside the scrollable area, replay and next-shift buttons");

// Elevated close follow-camera faces the notice while keeping the avatar visible.
game.switchStage(2);game.start();game.data.view="close";game.data.reduced=true;
game.player.x=-2.05;game.player.z=3;game.cameraAngle=Math.PI;game.cameraPitch=-.23;
renderer.draw(.1);renderer.draw(.1);ui.render();
assert(renderer.camera.close);assert(!renderer.camera.firstPerson);
assert.equal(ids.get("crosshair").hidden,true);
assert.equal(renderer.visibleFixtures.length,renderer.store.fixtures.length);
const avatar=renderer.camera.project([game.player.x,1.85,game.player.z],renderer.cssW,renderer.cssH);
assert(avatar.visible&&avatar.y>=0&&avatar.y<=renderer.cssH);
assert.equal(renderer.labelMap.get("sign-notice").hidden,false);
assert(renderer.labelMap.get("sign-notice").textContent.includes("셔틀"));
debug("mart-close-window");
ids.get("view-mode").onclick();renderer.draw();assert.equal(game.data.view,"eye");assert(renderer.camera.firstPerson);assert.equal(ids.get("crosshair").hidden,false);
ids.get("view-mode").onclick();renderer.draw();assert.equal(game.data.view,"third");assert.equal(ids.get("crosshair").hidden,true);
game.toggleView();game.player.x=game.layout.points.window.x;game.player.z=game.layout.points.window.z;
ui.render();assert.equal(ids.get("map-window").onclick,undefined);assert.equal(ids.get("guide-target").onclick,undefined);
game.interact("window");assert.equal(game.phase,"inspecting");assert.equal(game.inspection.kind,"sign");
console.log("PASS elevated close follow-camera window signage, view switching, informational map and E inspection");

// Exercise the actual renderer at a repeatedly changing edge. A stock shelf has
// exactly one actionable label, even if its sign falls outside the view.
game.switchStage(1);game.start();game.data.view="close";game.data.reduced=true;
game.player.x=game.layout.points.stock.x;game.player.z=game.layout.points.stock.z;
renderer.draw(.1);renderer.draw(.1);
const shelf=renderer.store.signs.find(p=>p.id==="sign-stock-box");
const project=renderer.camera.project.bind(renderer.camera);
const occlusion=renderer.occluded.bind(renderer);
let atEdge=false;
renderer.camera.project=(p,w,h)=>p[0]===shelf.x&&p[1]===shelf.y&&p[2]===shelf.z
    ?{x:atEdge?-24:w*.52,y:h*.45,z:2,visible:true}:project(p,w,h);
renderer.occluded=()=>false;
for(let i=0;i<8;i++)renderer.drawLabels(.034);
assert.equal(renderer.labelMap.get("sign-stock-box").hidden,false);
for(let i=0;i<80;i++){
    atEdge=i%2===0;renderer.drawLabels(.034);
    assert.equal(renderer.labelMap.get("sign-stock-box").hidden,false,"edge jitter must not flash");
    assert.equal(renderer.labelMap.get("stock").hidden,true,"fallback must never compete with the primary stock sign");
}
atEdge=true;
for(let i=0;i<15;i++)renderer.drawLabels(.034);
assert.equal(renderer.labelMap.get("sign-stock-box").hidden,true);
assert.equal(renderer.labelMap.get("stock").hidden,true);
renderer.camera.project=project;renderer.occluded=occlusion;
console.log("PASS actual label renderer: 80 rapid edge changes, one stock label, no alternate popup");

// Finale appears only once all three branches have a successful real record.
game.resetData();game.data.tutorialDone=true;
for(let stage=0;stage<3;stage++){
 game.switchStage(stage);game.start();game.run.returned=true;game.run.served.guest=true;game.run.gifted=true;game.finishIfComplete();ui.render();
 assert.equal(ids.get("finale").hidden,stage!==2);
}
assert.equal(ids.get("finale-rank").textContent,"S");
assert.equal(ids.get("finale-stories").children.length,3);
ids.get("finale-close").onclick();ui.render();assert.equal(ids.get("finale").hidden,true);
ids.get("finale-open").onclick();ui.render();assert.equal(ids.get("finale").hidden,false);
ids.get("finale-replay").onclick();ui.render();assert.equal(game.phase,"running");assert.equal(game.stage.id,1);assert.equal(ids.get("finale").hidden,true);
console.log("PASS all-branch finale, replay, reopen, persistable best results");

// Camera is behind the same avatar when looking into the service aisle or reversing.
game.switchStage(2);game.start();game.data.reduced=true;game.data.view="close";
const westWall=game.layout.partitions.find(o=>o.d>3);
const westShelf=game.layout.shelves.filter(o=>["noodles","snacks","supplies"].includes(o.id)).sort((a,b)=>a.x-b.x)[0];
game.player.x=(westWall.x+westWall.w/2+westShelf.x-westShelf.w/2)/2;game.player.z=.4;
game.rotate(-game.cameraAngle);renderer.draw();ui.render();debug("mart-v81-wide-aisle");
game.rotate(Math.PI);for(let j=0;j<65;j++){game.tick(1/30);renderer.camera.update(game,renderer.cssW/renderer.cssH,1/30);}renderer.draw();ui.render();debug("mart-v81-turned-avatar");
assert(Math.abs(Math.sin(game.player.face-renderer.camera.angle-Math.PI))<1e-6);
console.log("PASS wide stockroom corridor render and synced 180-degree camera/character turn");

// Actual keyboard corner: the model changes facing first, then the view follows.
game.switchStage(2);game.start();game.data.reduced=false;game.data.view="close";
game.player.x=0;game.player.z=4.85;renderer.draw(.04);
game.tick(.10,new Set(["arrowright"]));renderer.draw(.033);debug("mart-v82-turn-start");
assert(game.player.face>Math.PI/2&&game.player.face<Math.PI);
assert(renderer.camera.angle<0&&renderer.camera.angle>-Math.PI/2);
for(let j=0;j<10;j++)game.tick(.033,new Set(["arrowright"]));
const intended=Math.PI-game.turnRate*(.10+10*.033);
assert(Math.abs(game.player.face-intended)<1e-6);
game.tick(.1);assert(Math.abs(game.player.face-intended)<1e-6);
for(let n=0;n<40;n++)renderer.camera.update(game,renderer.cssW/renderer.cssH,.1);
renderer.draw(.033);debug("mart-v82-turn-followed");
assert(Math.abs(renderer.camera.angle-(intended-Math.PI))<1e-6);
console.log("PASS visible keyboard corner followed by actual camera heading");

ui.open("settings");
const controls=ids.get("modal-content").children;
const select=controls[0].children[1];
assert.equal(select.id,"turn-speed");assert.equal(select.value,"135");
select.value="90";select.onchange();assert.equal(game.data.turnSpeed,90);assert(Math.abs(game.turnRate-Math.PI/2)<1e-8);select.value="120";select.onchange();
const walkSelect=controls[1].children[1];assert.equal(walkSelect.id,"walk-speed");assert.equal(walkSelect.value,"0.9");
walkSelect.value="1.1";walkSelect.onchange();assert.equal(game.data.walkFactor,1.1);
walkSelect.value="0.9";walkSelect.onchange();
ids.get("modal").close();ui.open("help");
assert(ids.get("modal-content").children.some(e=>e.textContent?.includes("시간선은 한 번의 근무")));
assert(html.includes("<small>근무 횟수</small>"));
console.log("PASS settings speed selection and clear shift count/timeline explanation");

// Both camera modes actually render: eye view uses its own foreground mesh.
game.switchStage(0);game.start();game.data.view="close";game.data.reduced=false;game.cameraPitch=-.23;
renderer.draw(1/60);debug("mart-v88-close");
game.toggleView();renderer.draw(1/60);ui.render();debug("mart-v88-eye");
assert.equal(renderer.camera.firstPerson,true);
assert.deepEqual(renderer.camera.eye,[game.player.x,1.53,game.player.z]);
const eyePixels=Buffer.from(pixels.data);
game.tick(.10,new Set(["arrowright"]));renderer.draw(1/60);debug("mart-v88-eye-turn");
assert.notDeepEqual(Buffer.from(pixels.data),eyePixels);
assert.equal(renderer.camera.eye[0],game.player.x);
assert.equal(renderer.camera.eye[2],game.player.z);
game.toggleView();renderer.draw(1/60);assert.equal(renderer.camera.mode,"third");
game.toggleView();renderer.draw(1/60);assert.equal(renderer.camera.mode,"close");
console.log("PASS rendered eye-height view, fixed pivot while turning, and three view modes");

// Actual story UI and renderer with an isolated data object. Hidden sections
// are absent from the player-facing menu, not just disabled.
const storyGame=new Game(defaults());storyGame.enableStory();
const storyUI=new UI(storyGame),storyRenderer=new Renderer(canvas,ids.get("world-labels"),storyGame);
const storyContents=ids.get("story-screen-content");
const tags=(root)=>[root.textContent,...root.children.flatMap(tags)].filter(Boolean);
assert.equal(ids.get("story-screen").hidden,false);assert.equal(ids.get("stage-controls").hidden,true);
const findButton=(root,label)=>root.textContent===label&&typeof root.onclick==="function"?root:root.children.map(e=>findButton(e,label)).find(Boolean);
assert(tags(storyContents).includes("첫 출근이신가요?"));assert(tags(storyContents).includes("나의 엔딩"));assert(!tags(storyContents).includes("나의 비밀 컬렉션"));
findButton(storyContents,"나의 엔딩").onclick();
const catalogue=()=>storyContents.children.find(e=>e.className==="ending-catalogue");
assert.equal(catalogue().children.length,5);assert.equal(catalogue().children.filter(e=>e.className.includes("ending-locked")).length,5);
for(const e of Object.values(ENDINGS))assert(!tags(storyContents).includes(e.title),"unseen ending title is not rendered");
findButton(storyContents,"돌아가기").onclick();
findButton(storyContents,"튜토리얼 시작").onclick();assert(storyGame.tutorial);assert(storyGame.data.tutorialPromptSeen);
assert(decode(JSON.stringify(storyGame.data)).tutorialPromptSeen);
assert.equal(storyGame.data.loops,0);assert.equal(storyGame.story.active,null);
ids.get("tutorial").onclick();storyUI.render();assert.equal(storyGame.phase,"home");assert(findButton(storyContents,"튜토리얼"));assert(!tags(storyContents).includes("첫 출근이신가요?"));
// Verify skip directly advances to character selection and persists across refresh.
storyGame.data.tutorialPromptSeen=false;storyUI.storyView.show("home");findButton(storyContents,"바로 게임 시작").onclick();assert(storyGame.data.tutorialPromptSeen);
assert.equal(storyContents.children.find(e=>e.className==="story-characters").children.length,3);
storyContents.children.find(e=>e.className==="story-characters").children[1].onclick();
storyUI.render();storyRenderer.draw();assert.equal(storyGame.stageIndex,1);assert.equal(ids.get("story-screen").hidden,true);
assert.equal(ids.get("episode").textContent,"도현");assert.equal(ids.get("notes").hidden,true);
for(let n=0;n<120*30+3;n++)storyGame.tick(1/30);
storyUI.render();assert.equal(storyGame.activeStory.phase,"travel");assert.equal(ids.get("overlay").hidden,false);assert.equal(ids.get("start").textContent,"퇴근하기 · 출입구로 이동");
ids.get("start").onclick();storyGame.navigate("exit");for(let n=0;n<20*30&&storyGame.phase!=="street";n++)storyGame.tick(1/30);
assert.equal(storyGame.phase,"street");storyUI.render();storyRenderer.draw();debug("mart-v25-street");assert.equal(ids.get("guide-title").textContent,"다음 편의점을 찾아보세요");
assert(!storyRenderer.street.signs.some(p=>p.id==="street-sign-5"));
const target=storyGame.availableStores[0];storyGame.navigate("store-"+target);for(let n=0;n<65*30&&storyGame.phase==="street"&&storyGame.pending;n++)storyGame.tick(1/30);
if(storyGame.phase==="street"){if(!storyGame.storeOpen(target)){storyGame.interact("store-"+target);assert(storyGame.storeOpen(target));}storyGame.interact("store-"+target);}
assert.equal(storyGame.stageIndex,target);storyUI.render();storyRenderer.draw();assert(pixels.data.some((v,i)=>i%4===3&&v===255));
storyGame.goHome();storyUI.storyView.show("home");assert(tags(storyContents).includes("이어하기"));
const homeMenu=storyContents.children.find(e=>e.className.includes("home-menu"));
assert.equal(homeMenu.children.at(-1).textContent,"이어하기");assert(homeMenu.children.at(-1).className.includes("continue-main"));
assert.equal(homeMenu.children.at(-2).textContent,"설정");
ids.get("modal").close();storyUI.open("settings");
const audioSettings=ids.get("modal-content").children.find(e=>e.className==="audio-settings");
const musicGroup=audioSettings.children[1],effectGroup=audioSettings.children[2];
const musicToggle=musicGroup.children[0].children[1],effectSlider=effectGroup.children[1].children[1];
musicToggle.checked=false;musicToggle.onchange();effectSlider.value="25";effectSlider.oninput();
assert.equal(storyGame.data.musicEnabled,false);assert.equal(storyGame.data.effectsVolume,25);assert.equal(musicGroup.children[1].children[1].disabled,true);
ids.get("modal").close();
storyGame.story.secrets.push("store");storyUI.storyView.sig="";storyUI.render();assert(tags(storyContents).includes("나의 비밀 컬렉션"));
// Unlock a normal ending, then a hidden ending; neither locked slot nor hidden title leaks.
const previousStory=storyGame.story.active;
storyGame.story.endings.push({key:"dawn",character:"dohyun",path:previousStory.path,fingerprint:"test-normal"});
storyUI.storyView.show("endings");assert.equal(catalogue().children.length,5);
assert.equal(catalogue().children.filter(e=>e.className.includes("ending-locked")).length,4);
assert(tags(storyContents).includes(ENDINGS.dawn.title));assert(!tags(storyContents).includes(ENDINGS.midnight.title));
storyGame.story.endings.push({key:"midnight",character:"dohyun",path:previousStory.path,fingerprint:"test-hidden"});
storyUI.storyView.show("endings");assert.equal(catalogue().children.length,6);assert(tags(storyContents).includes(ENDINGS.midnight.title));
// A repeat tutorial never overwrites the ongoing story.
storyUI.storyView.show("home");findButton(storyContents,"튜토리얼").onclick();assert.equal(storyGame.story.active,previousStory);
storyGame.completeTutorial();storyUI.render();ids.get("start").onclick();assert.equal(storyGame.phase,"home");assert.equal(storyGame.story.active,previousStory);assert(findButton(storyContents,"이어하기"));
console.log("PASS first-entry tutorial, skip and replay, persistent preference, five blind normal endings, hidden ending only after discovery and preserved story");

// Explicitly force a complaint at the deadline: results and buttons must
// be usable on the first render, before the background reaction has expired.
storyGame.goHome();storyUI.storyView.show("home");storyGame.chooseCharacter("yuna");
const forceDeadline=()=>{
 if(!storyGame.run.actors.guest)spawn(storyGame,"guest");
 storyGame.run.actors.guest.state="waitStory";storyGame.run.actors.guest.deadline=100;
 storyGame.run.elapsed=119.99;storyGame.tick(.02);storyUI.render();
 assert(storyGame.run.aftermath?.remaining>0,"reaction is still active");
};
forceDeadline();assert.equal(storyGame.phase,"failure");assert.equal(ids.get("overlay").hidden,false);assert.equal(ids.get("overlay-title").textContent,"근무 실패");
assert.equal(ids.get("overlay-description").textContent,"실패 원인\n"+storyGame.run.result.reason);
assert.equal(ids.get("result-chain").hidden,true);assert.equal(ids.get("secondary-start").textContent,"같은 근무 다시 하기");
assert.equal(ids.get("shift-history").hidden,false);assert(tags(ids.get("shift-history")).some(t=>t.endsWith("· 실패")));

assert.equal(storyGame.elapsed,120);ids.get("start").onclick();assert.equal(storyGame.phase,"offDuty");assert.equal(storyGame.run.aftermath.remaining,0);
storyGame.navigate("exit");for(let n=0;n<20*30&&storyGame.phase!=="street";n++)storyGame.tick(1/30);
const fallback=storyGame.availableStores[0];storyGame.navigate("store-"+fallback);for(let n=0;n<65*30&&storyGame.phase==="street"&&storyGame.pending;n++)storyGame.tick(1/30);
if(storyGame.phase==="street"){if(!storyGame.storeOpen(fallback))storyGame.interact("store-"+fallback);storyGame.interact("store-"+fallback);}
assert.equal(storyGame.phase,"running");forceDeadline();
assert.equal(storyGame.activeStory.phase,"dead");assert.equal(ids.get("story-screen").hidden,false);assert(tags(storyContents).includes("막다른 길"));assert(findButton(storyContents,"새 이야기 시작"));assert(findButton(storyContents,"같은 근무 다시 하기"));assert(tags(storyContents).includes("실패 원인"));
console.log("PASS immediate shift result and story ending while customer reaction is still playing");
const intuitiveGame=new Game(defaults());intuitiveGame.enableStory();intuitiveGame.chooseCharacter("dohyun");
const intuitiveUI=new UI(intuitiveGame),intuitiveRenderer=new Renderer(canvas,ids.get("world-labels"),intuitiveGame);
intuitiveRenderer.onAction=id=>intuitiveUI.performInteraction(id);
intuitiveRenderer.onTargetChange=()=>intuitiveUI.renderInteraction();
const stock=intuitiveGame.point("stock");intuitiveGame.player.x=stock.x;intuitiveGame.player.z=stock.z;
intuitiveGame.cameraAngle=0;intuitiveRenderer.draw(.15);intuitiveRenderer.draw(.15);intuitiveUI.render();
assert.equal(ids.get("shift-goals").hidden,false);
assert.equal(ids.get("warehouse-board").hidden,false);
assert(ids.get("warehouse-boxes").textContent.includes("코코아"));
assert.equal(ids.get("time").textContent,"02:00");
assert.equal(ids.get("world-action").hidden,false);
assert.equal(ids.get("world-action").dataset.id,"stock");
const initialBoxes=intuitiveGame.run.inventory.boxes,initialInputs=intuitiveGame.inputCount;
ids.get("world-action").onclick();
assert.equal(intuitiveGame.run.inventory.boxes,initialBoxes-1);
assert.equal(intuitiveGame.inputCount,initialInputs+1);
assert(ids.get("inventory").textContent.includes("코코아"));
assert(ids.get("interaction-hint").textContent.includes("손 비우기"));
console.log("PASS V26 on-object click is one real action with immediately updated fixed bottom prompt and warehouse inventory");

assert.equal(intuitiveGame.data.worldNames,false);assert.equal(intuitiveGame.data.comfort,true);
assert(fs.readFileSync(new URL("../css/theme.css",import.meta.url),"utf8").includes(".fixed-labels #world-labels .world-label"));
console.log("PASS V27 fixed labels default and explicit failure-only reason, retry, history badges");
const townGame=new Game(defaults());townGame.enableStory();townGame.chooseCharacter("yuna");
const townUI=new UI(townGame),townRenderer=new Renderer(canvas,ids.get("world-labels"),townGame);
townUI.render();assert.equal(ids.get("fixed-directory").hidden,false);assert(tags(ids.get("directory-list")).includes("창고"));assert(tags(ids.get("directory-list")).includes(townGame.stage.drink+" 냉장고"));
townGame.run.returned=townGame.run.gifted=townGame.run.served.guest=true;townGame.run.inventory.revenue=3200;townGame.finish();townGame.depart();townGame.enterStreet();townUI.render();
assert(tags(ids.get("directory-list")).includes("병원"));
const door=townGame.point("enter-town-hospital");Object.assign(townGame.player,{x:door.x,z:door.z});townGame.interact(door.id);townUI.render();townRenderer.draw();
assert.equal(ids.get("guide-title").textContent,"나비길 병원");assert.equal(ids.get("store-name").textContent,"나비길 병원");assert(tags(ids.get("directory-list")).includes("병원 안내 데스크"));assert(pixels.data.some((v,i)=>i%4===3&&v===255));
townGame.goHome();townUI.storyView.show("home");assert.equal(ids.get("story-screen").dataset.lobby,"true");assert(tags(storyContents).includes("나비길 로비"));assert(tags(storyContents).includes("₩1,820"));assert(findButton(storyContents,"이어하기"));
findButton(storyContents,"이어하기").onclick();townUI.render();assert.equal(townGame.phase,"facility");assert.equal(townGame.facility.id,"town-hospital");
console.log("PASS V28 fixed name directory, room interior Canvas rendering, persistent lobby dashboard, saved facility continuation");
