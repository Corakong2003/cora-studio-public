/* The browser owns the input method. This guard only protects composition and focus. */
(function(host){
 'use strict';
 function createGuard({now=()=>performance.now(),settleMs=80}={}){
  let composing=false,settleUntil=0;
  const blocked=()=>composing||now()<settleUntil;
  return {
   start(){composing=true;settleUntil=0;},
   end(){composing=false;settleUntil=now()+settleMs;},
   blocked,
   composing:()=>composing,
   keydown(event){
    // keyCode229 covers WebKit's composition Enter reporting isComposing:false.
    if(composing||event.isComposing||event.keyCode===229||event.which===229)return 'composition';
    if(event.key!=='Enter'){settleUntil=0;return 'edit';}
    if(blocked())return 'composition';
    return event.shiftKey?'newline':'send';
   },
   keyup(event){if(event.key==='Enter'&&!composing&&!event.isComposing)settleUntil=0;},
   reset(){composing=false;settleUntil=0;}
  };
 }
 function focusAfterOpen({dialog,input,activeElement,composing=false}){
  if(composing||activeElement===input)return false;
  // Never steal focus from a control the visitor already selected during the fold.
  if(activeElement&&activeElement!==dialog&&dialog.contains(activeElement))return false;
  input.focus({preventScroll:true});return true;
 }
 const api={createGuard,focusAfterOpen};host.CoraTwinIME=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
