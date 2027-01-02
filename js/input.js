import {movementAxis} from "./movement.js?v=28";
import {MOVEMENT_KEYS,handleKey} from "./controls.js?v=28";
export class InputController{
    constructor(game,ui,renderer){
        this.game=game;this.ui=ui;this.renderer=renderer;this.keys=new Set();this.pressed=new Set();this.serial=game.serial;this.phase=game.phase;
        const canvas=renderer.canvas;let drag=null;
        const look=document.getElementById("mouse-look");
        const locked=()=>document.pointerLockElement===canvas;
        if(look){
            look.onclick=()=>{
                if(locked()){document.exitPointerLock?.();return;}
                if(!game.canMove)return;
                if(!canvas.requestPointerLock){game.announce("이 브라우저는 마우스 고정 미지원 · 드래그 또는 방향키 사용");ui.render?.();return;}
                try{const request=canvas.requestPointerLock();request?.catch?.(()=>{game.announce("마우스 시점 고정 불가 · 드래그 또는 방향키 사용");ui.render?.();});}catch{game.announce("마우스 고정 불가 · 방향키 사용");ui.render?.();}
            };
            document.addEventListener("pointerlockchange",()=>{look.textContent=locked()?"Esc · 마우스 해제":"마우스 시점";renderer.clearPointer?.();});
            document.addEventListener("mousemove",e=>{if(locked()&&game.canMove){game.look(-e.movementX*(game.data.comfort ? .0018 : .003),-e.movementY*(game.data.comfort ? .0015 : .0026));renderer.setPointer?.(renderer.cssW/2,renderer.cssH/2);}});
        }
        this.releaseLook=()=>{if(locked())document.exitPointerLock?.();};
        window.addEventListener("keydown",e=>{
            const k=e.key.toLowerCase(),modal=document.getElementById("modal");
            if(e.target.matches?.("input,select,textarea")&&k!=="escape")return;
            const accepted=handleKey(game,ui,k,{modalOpen:modal.open,modalType:ui.modalType,repeated:e.repeat});
            if(!accepted)return;
            e.preventDefault();
            if(!e.repeat&&!MOVEMENT_KEYS.has(k))ui.render?.();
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
        // Both buttons are view controls only; a click never selects a destination.
        canvas.addEventListener("pointerdown",e=>{
            if(!game.canMove||locked()||drag||![0,2].includes(e.button))return;
            renderer.clearPointer?.();
            drag={id:e.pointerId,x:e.clientX,y:e.clientY,dragging:false};
            try{canvas.setPointerCapture?.(e.pointerId);}catch{}
        });
        const rotateDrag=e=>{
            if(!drag||e.pointerId!==drag.id||!game.canMove)return;
            const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
            if(!drag.dragging&&Math.hypot(dx,dy)<2)return;
            drag.dragging=true;
            game.look(-dx*(game.data.comfort ? .0025 : .004),-dy*(game.data.comfort ? .0022 : .0035));
            drag.x=e.clientX;drag.y=e.clientY;
        };
        canvas.addEventListener("pointermove",e=>{
            rotateDrag(e);
            if(!drag&&!locked()){const r=canvas.getBoundingClientRect?.();if(r)renderer.setPointer?.(e.clientX-r.left,e.clientY-r.top);}
        });
        canvas.addEventListener("pointerleave",e=>{if(e.relatedTarget?.id!=="world-action")renderer.clearPointer?.();});
        canvas.addEventListener("pointerup",e=>{
            if(!drag||e.pointerId!==drag.id)return;
            rotateDrag(e);
            drag=null;
            try{canvas.releasePointerCapture?.(e.pointerId);}catch{}
        });
        for(const event of ["pointercancel","lostpointercapture"])canvas.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
    }
    update(){
        if(!this.game.canMove)this.releaseLook?.();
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
