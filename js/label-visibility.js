// A tiny dwell interval plus separate entrance/exit thresholds prevents labels
// from repeatedly flashing when camera occlusion or player distance fluctuates.
export const LABEL_DWELL=.18;
export function labelVisible(state,wanted,dt,hardHide=false){
    if(hardHide){state.visible=false;state.pending=0;return false;}
    if(state.visible===undefined){state.visible=wanted;state.pending=0;return wanted;}
    if(wanted===state.visible){state.pending=0;return state.visible;}
    state.pending=(state.pending||0)+Math.max(0,Math.min(.15,dt));
    if(state.pending>=LABEL_DWELL){state.visible=wanted;state.pending=0;}
    return state.visible;
}
