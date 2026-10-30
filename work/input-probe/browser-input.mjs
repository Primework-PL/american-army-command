// Foreground, nonexclusive diagnostic surface; no pointer lock or game viewport.
export function bindBrowserInput(surface,session,onSample){
 const doc=surface.ownerDocument,win=doc.defaultView,cleanups=[];let active=false;
 const listen=(target,event,fn,options)=>{target.addEventListener(event,fn,options);cleanups.push(()=>target.removeEventListener(event,fn,options));};
 const sample=event=>onSample({event,...session.read()});
 const focus=value=>{active=value;session.focus(value);sample(value?'focus':'blur');};
 listen(surface,'focus',()=>focus(true));listen(surface,'blur',()=>focus(false));
 listen(win,'blur',()=>focus(false));listen(win,'focus',()=>{if(doc.activeElement===surface&&!doc.hidden)focus(true);});
 listen(doc,'visibilitychange',()=>{if(doc.hidden)focus(false);else if(doc.activeElement===surface)focus(true);});
 listen(surface,'keydown',e=>{if(e.code==='Tab')return;if(active&&!e.metaKey&&!e.ctrlKey&&session.source.key(e.code,true)){e.preventDefault();sample('keydown '+e.code);}});
 listen(win,'keyup',e=>{if(active&&session.source.key(e.code,false))sample('keyup '+e.code);});
 listen(surface,'mousedown',e=>{surface.focus();if(active&&session.source.button(e.button,true)){e.preventDefault();sample('mousedown '+e.button);}});
 listen(win,'mouseup',e=>{if(active&&session.source.button(e.button,false))sample('mouseup '+e.button);});
 listen(surface,'mousemove',e=>{if(active&&session.source.move(e.movementX,e.movementY))sample('mousemove');});
 // Wheel values are normalized to 120 units per event direction, not physical ticks.
 listen(surface,'wheel',e=>{if(active&&e.deltaY){e.preventDefault();session.source.move(0,0,-Math.sign(e.deltaY)*120);sample('wheel');}},{passive:false});
 listen(surface,'contextmenu',e=>{if(active)e.preventDefault();});
 if(doc.activeElement===surface)focus(true);
 return ()=>{cleanups.forEach(fn=>fn());session.dispose();};
}
