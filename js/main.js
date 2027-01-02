import {Game} from "./game.js?v=27";
import {Renderer} from "./renderer.js?v=27";
import {UI} from "./ui.js?v=27";
import {InputController} from "./input.js?v=27";
import {GameAudio} from "./audio.js?v=27";
const game=new Game();game.enableStory();
const renderer=new Renderer(document.getElementById("world"),document.getElementById("world-labels"),game);
const ui=new UI(game),input=new InputController(game,ui,renderer);
renderer.onAction=id=>ui.performInteraction(id);renderer.onTargetChange=()=>ui.renderInteraction();
const sound=new GameAudio(game);
document.addEventListener("pointerdown",()=>sound.unlock(),{once:true});
document.addEventListener("keydown",()=>sound.unlock(),{once:true});
document.addEventListener("click",e=>{if(e.target.closest?.("button:not(:disabled)"))sound.effect("click");});
document.addEventListener("change",()=>sound.update());
document.addEventListener("input",()=>sound.update());
let previous=performance.now(),lastDraw=0,lastUI=0,lastSave=0,lastPhase=game.phase;
window.addEventListener("pagehide",()=>game.save());
document.addEventListener("visibilitychange",()=>{if(document.hidden)game.save();sound.update();});
function frame(now){
    const dt=Math.min(.25,Math.max(0,(now-previous)/1000));previous=now;
    game.tick(dt,input.update());
    sound.update();
    if(game.phase!=="home"&&now-lastDraw>=(renderer.graphics.gl?15:65)){
        renderer.draw(Math.min(.15,(now-lastDraw)/1000));lastDraw=now;
    }
    if(now-lastUI>=100||game.phase!==lastPhase){ui.render();lastUI=now;lastPhase=game.phase;}
    if(game.storyMode&&game.canMove&&now-lastSave>=2000){game.save();lastSave=now;}
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
