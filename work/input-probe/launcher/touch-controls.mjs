// Touch controls for phones and tablets: the original game keeps its default bindings (User.ini), these controls press
// them. Left thumb: movement stick (W/A/S/D, pushed to the edge = Shift sprint). Right side: drag to look (mouse
// movement). Buttons: Fire (left mouse, hold), Aim (right mouse = Zoom), Jump, Crouch, Prone, Reload, Use, weapons 1-4,
// Score (F1) and Menu (Escape). Shown only on touch screens (or with ?touch=1).
export function wantsTouchControls(){return new URLSearchParams(location.search).get('touch')==='1'||(matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>0);}

export function attachTouchControls({host,send,lookSensitivity=0.9,labels={}}){
 const root=document.createElement('div');root.className='touch-ui';root.setAttribute('aria-hidden','true');
 root.innerHTML=`<div class="touch-look"></div>
  <div class="touch-stick"><div class="touch-knob"></div></div>
  <div class="touch-buttons">
   <button data-key="Escape" class="t-small t-menu">${labels.menu||'Menu'}</button><button data-key="F1" class="t-small t-score">${labels.score||'Score'}</button>
   <div class="t-weapons"><button data-key="Digit1">1</button><button data-key="Digit2">2</button><button data-key="Digit3">3</button><button data-key="Digit4">4</button></div>
   <button data-key="KeyR" class="t-reload">${labels.reload||'Reload'}</button><button data-key="KeyF" class="t-use">${labels.use||'Use'}</button>
   <button data-key="KeyX" class="t-prone">${labels.prone||'Prone'}</button><button data-key="KeyC" class="t-crouch">${labels.crouch||'Crouch'}</button>
   <button data-key="Space" class="t-jump">${labels.jump||'Jump'}</button>
   <button data-mouse="1" class="t-aim">${labels.aim||'Aim'}</button>
   <button data-mouse="0" class="t-fire">${labels.fire||'Fire'}</button>
  </div>
  <div class="touch-rotate">${labels.rotate||'Turn your phone sideways to play'}</div>`;
 host.appendChild(root);
 const keyDown=new Set();const key=(code,down)=>{if(down===keyDown.has(code))return;if(down)keyDown.add(code);else keyDown.delete(code);send({kind:'key',code,down,repeat:false});};
 // Movement stick
 const stick=root.querySelector('.touch-stick'),knob=root.querySelector('.touch-knob');let stickId=null,cx=0,cy=0;
 const setMove=(dx,dy)=>{const r=Math.hypot(dx,dy),max=stick.clientWidth/2||60,n=Math.min(1,r/max),dead=0.22;
  const ax=r?dx/r:0,ay=r?dy/r:0;key('KeyW',n>dead&&ay<-0.38);key('KeyS',n>dead&&ay>0.38);key('KeyA',n>dead&&ax<-0.38);key('KeyD',n>dead&&ax>0.38);key('ShiftLeft',n>0.95&&ay<-0.6);
  const k=Math.min(r,max);knob.style.transform=`translate(${r?dx/r*k:0}px,${r?dy/r*k:0}px)`;};
 stick.addEventListener('touchstart',ev=>{ev.preventDefault();const t=ev.changedTouches[0];stickId=t.identifier;const b=stick.getBoundingClientRect();cx=b.left+b.width/2;cy=b.top+b.height/2;setMove(t.clientX-cx,t.clientY-cy);},{passive:false});
 stick.addEventListener('touchmove',ev=>{ev.preventDefault();for(const t of ev.changedTouches)if(t.identifier===stickId)setMove(t.clientX-cx,t.clientY-cy);},{passive:false});
 const stickEnd=ev=>{for(const t of ev.changedTouches)if(t.identifier===stickId){stickId=null;setMove(0,0);}};stick.addEventListener('touchend',stickEnd);stick.addEventListener('touchcancel',stickEnd);
 // Look: drag anywhere on the right part of the screen
 const look=root.querySelector('.touch-look');const looks=new Map();
 look.addEventListener('touchstart',ev=>{ev.preventDefault();for(const t of ev.changedTouches)looks.set(t.identifier,[t.clientX,t.clientY]);},{passive:false});
 look.addEventListener('touchmove',ev=>{ev.preventDefault();for(const t of ev.changedTouches){const p=looks.get(t.identifier);if(!p)continue;const dx=(t.clientX-p[0])*lookSensitivity*2,dy=(t.clientY-p[1])*lookSensitivity*2;
  looks.set(t.identifier,[t.clientX,t.clientY]);if(dx||dy)send({kind:'move',dx:Math.round(dx),dy:Math.round(dy),x:t.clientX,y:t.clientY});}},{passive:false});
 const lookEnd=ev=>{for(const t of ev.changedTouches)looks.delete(t.identifier);};look.addEventListener('touchend',lookEnd);look.addEventListener('touchcancel',lookEnd);
 // Buttons: press on touchstart, release on touchend; Fire also lets the thumb drag to aim while shooting.
 for(const b of root.querySelectorAll('.touch-buttons button')){const code=b.dataset.key,mouse=b.dataset.mouse;let id=null,last=null;
  const down=()=>{b.classList.add('on');if(code)send({kind:'key',code,down:true,repeat:false});else send({kind:'button',button:Number(mouse),down:true});};
  const up=()=>{b.classList.remove('on');if(code)send({kind:'key',code,down:false});else send({kind:'button',button:Number(mouse),down:false});};
  b.addEventListener('touchstart',ev=>{ev.preventDefault();const t=ev.changedTouches[0];id=t.identifier;last=[t.clientX,t.clientY];down();navigator.vibrate?.(8);},{passive:false});
  b.addEventListener('touchmove',ev=>{ev.preventDefault();if(mouse!=='0')return;for(const t of ev.changedTouches)if(t.identifier===id&&last){const dx=(t.clientX-last[0])*lookSensitivity*2,dy=(t.clientY-last[1])*lookSensitivity*2;last=[t.clientX,t.clientY];send({kind:'move',dx:Math.round(dx),dy:Math.round(dy),x:t.clientX,y:t.clientY});}},{passive:false});
  const end=ev=>{for(const t of ev.changedTouches)if(t.identifier===id){id=null;up();}};b.addEventListener('touchend',end);b.addEventListener('touchcancel',end);
  b.addEventListener('contextmenu',ev=>ev.preventDefault());}
 return {remove(){for(const c of [...keyDown])key(c,false);root.remove();},setSensitivity(v){lookSensitivity=v;}};
}
