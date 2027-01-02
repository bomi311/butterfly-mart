import {movementAxis} from "./movement.js?v=22";
import {MOVEMENT_KEYS,handleKey} from "./controls.js?v=22";
export class InputController{
    constructor(game,ui,renderer){
        this.game=game;this.ui=ui;this.renderer=renderer;this.keys=new Set();this.pressed=new Set();this.serial=game.serial;this.phase=game.phase;
        const canvas=renderer.canvas;let drag=null;
        window.addEventListener("keydown",e=>{
            const k=e.key.toLowerCase(),modal=document.getElementById("modal");
            if(e.target.matches?.("input,select,textarea")&&k!=="escape")return;
            const accepted=handleKey(game,ui,k,{modalOpen:modal.open,modalType:ui.modalType,repeated:e.repeat});
            if(!accepted)return;
            e.preventDefault();
            if(!e.repeat&&MOVEMENT_KEYS.has(k)&&game.canMove&&!modal.open&&!this.keys.has(k)){
                this.keys.add(k);
                if(movementAxis(k))this.pressed.add(k);
            }
        });
        window.addEventListener("keyup",e=>this.keys.delete(e.key.toLowerCase()));
        const suspend=()=>{this.keys.clear();this.pressed.clear();drag=null;game.pause();};
        window.addEventListener("blur",suspend);
        document.addEventListener("visibilitychange",()=>{if(document.hidden)suspend();});
        canvas.addEventListener("contextmenu",e=>e.preventDefault());
        // A click is committed on pointerup, only if the pointer was not dragged.
        // Either mouse button (or touch/trackpad drag) rotates the view.
        canvas.addEventListener("pointerdown",e=>{
            if(!game.canMove||drag||![0,2].includes(e.button))return;
            drag={id:e.pointerId,button:e.button,x:e.clientX,y:e.clientY,dragging:e.button===2};
            try{canvas.setPointerCapture?.(e.pointerId);}catch{}
        });
        const rotateDrag=e=>{
            if(!drag||e.pointerId!==drag.id||!game.canMove)return;
            const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
            if(!drag.dragging&&Math.hypot(dx,dy)<5)return;
            drag.dragging=true;
            game.look(-dx*.004,-dy*.0035);
            drag.x=e.clientX;drag.y=e.clientY;
        };
        canvas.addEventListener("pointermove",rotateDrag);
        canvas.addEventListener("pointerup",e=>{
            if(!drag||e.pointerId!==drag.id)return;
            rotateDrag(e);
            const click=drag.button===0&&!drag.dragging&&game.canMove;drag=null;
            try{canvas.releasePointerCapture?.(e.pointerId);}catch{}
            if(!click)return;
            const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top,p=renderer.pick(x,y);
            if(p)game.navigate(p.id);
            else{const q=renderer.ground(x,y);if(q)game.moveTo(q.x,q.z);}
        });
        for(const event of ["pointercancel","lostpointercapture"])canvas.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
        document.getElementById("world-labels").addEventListener("click",e=>{
            const id=e.target.closest("[data-id]")?.dataset.id;if(id)game.navigate(id);
        });
    }
    update(){
        if(!this.game.canMove||this.serial!==this.game.serial&&this.game.phase==="running"){this.keys.clear();this.pressed.clear();}this.serial=this.game.serial;this.phase=this.game.phase;
        // Preserve taps completed between animation frames, but give them
        // only a tiny, bounded nudge rather than a full slow-frame movement.
        const snapshot=new Set(this.keys);
        const liveAxes=new Set([...this.keys].map(movementAxis));
        snapshot.tapOnly=new Set();
        for(const k of this.pressed){
            const axis=movementAxis(k);
            if(!this.keys.has(k)&&!liveAxes.has(axis)){
                snapshot.add(k);snapshot.tapOnly.add(axis);
            }
        }
        this.pressed.clear();
        return snapshot;
    }
}
