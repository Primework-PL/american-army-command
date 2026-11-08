// Push-to-talk key (owner, 8 Nov 2026: "zmieniac sobie literke ... pod myszka ... kliknac klawisz i sie automatycznie
// wybierze"; default Ctrl, which in AA 2.8.5 was the engine's own VoiceTalk). One token per key = the key's name in
// User.ini [Engine.Input] (Ctrl, V, F, MiddleMouse, Mouse4 ...), so the same string serves:
//  - the page (browser KeyboardEvent.code / MouseEvent.button -> token),
//  - the in-game radio card (AAOVoiceHud.PTTKey, compared with the engine's EInputKey name "IK_"+token),
//  - the desktop helper (Windows virtual-key code for GetAsyncKeyState, aao285-run.exe --ptt <vk>),
//  - the conflict note (what the game itself does with that key, from User.ini).
export const DEFAULT_PTT='Ctrl';
const K={};
const add=(token,vk,codes)=>{K[token]={vk,codes:codes||[]};};
for(let i=0;i<26;i++){const c=String.fromCharCode(65+i);add(c,65+i,['Key'+c]);}
for(let i=0;i<10;i++)add(String(i),48+i,['Digit'+i]);
for(let i=1;i<=12;i++)add('F'+i,0x6f+i,['F'+i]);
for(let i=0;i<10;i++)add('NumPad'+i,0x60+i,['Numpad'+i]);
[['Ctrl',0x11,['ControlLeft','ControlRight']],['Shift',0x10,['ShiftLeft','ShiftRight']],['Alt',0x12,['AltLeft','AltRight']],
 ['Space',0x20,['Space']],['Tab',0x09,['Tab']],['CapsLock',0x14,['CapsLock']],['Tilde',0xc0,['Backquote']],['Enter',0x0d,['Enter','NumpadEnter']],
 ['Backspace',0x08,['Backspace']],['Minus',0xbd,['Minus']],['Equals',0xbb,['Equal']],['LeftBracket',0xdb,['BracketLeft']],
 ['RightBracket',0xdd,['BracketRight']],['Backslash',0xdc,['Backslash','IntlBackslash']],['Semicolon',0xba,['Semicolon']],
 ['SingleQuote',0xde,['Quote']],['Comma',0xbc,['Comma']],['Period',0xbe,['Period']],['Slash',0xbf,['Slash']],
 ['NumPadPeriod',0x6e,['NumpadDecimal']],['GreySlash',0x6f,['NumpadDivide']],['GreyStar',0x6a,['NumpadMultiply']],
 ['GreyMinus',0x6d,['NumpadSubtract']],['GreyPlus',0x6b,['NumpadAdd']],['Insert',0x2d,['Insert']],['Delete',0x2e,['Delete']],
 ['Home',0x24,['Home']],['End',0x23,['End']],['PageUp',0x21,['PageUp']],['PageDown',0x22,['PageDown']],
 ['Up',0x26,['ArrowUp']],['Down',0x28,['ArrowDown']],['Left',0x25,['ArrowLeft']],['Right',0x27,['ArrowRight']],
 // mouse: the left button fires and is never offered; MouseEvent.button 1 / 2 / 3 / 4
 ['MiddleMouse',0x04],['RightMouse',0x02],['Mouse4',0x05],['Mouse5',0x06]].forEach(([t,v,c])=>add(t,v,c));
const BY_CODE={};for(const [t,k] of Object.entries(K))for(const c of k.codes)BY_CODE[c]=t;
const MOUSE={1:'MiddleMouse',2:'RightMouse',3:'Mouse4',4:'Mouse5'};
export const validKey=t=>Object.prototype.hasOwnProperty.call(K,String(t||''));
export const keyOr=t=>validKey(t)?t:DEFAULT_PTT;
export const vkOf=t=>K[keyOr(t)].vk;
export const fromKeyEvent=ev=>BY_CODE[ev?.code]||'';
export const fromMouseEvent=ev=>MOUSE[ev?.button]||'';
export const matchesKey=(ev,t)=>fromKeyEvent(ev)===keyOr(t);
export const matchesMouse=(ev,t)=>fromMouseEvent(ev)===keyOr(t);
// The side mouse buttons reach AA 2.8.5's input as IK_UnknownC1 / IK_UnknownC2 (logged in the game on PC2, 8 Nov 2026;
// its own "Mouse4=" row never fires for them), so the radio card and the binding check use those names.
const ENGINE={Mouse4:'UnknownC1',Mouse5:'UnknownC2'};
export const engineName=t=>{t=keyOr(t);return ENGINE[t]||t;};
const SHOW={Ctrl:'Ctrl',Shift:'Shift',Alt:'Alt',Space:'Space',Tab:'Tab',CapsLock:'Caps Lock',Tilde:'`',Enter:'Enter',Backspace:'Backspace',
 Minus:'-',Equals:'=',LeftBracket:'[',RightBracket:']',Backslash:'\\',Semicolon:';',SingleQuote:"'",Comma:',',Period:'.',Slash:'/',
 NumPadPeriod:'Num .',GreySlash:'Num /',GreyStar:'Num *',GreyMinus:'Num -',GreyPlus:'Num +',PageUp:'Page Up',PageDown:'Page Down',
 Up:'↑',Down:'↓',Left:'←',Right:'→',MiddleMouse:'Mouse 3',RightMouse:'Mouse 2',Mouse4:'Mouse 4',Mouse5:'Mouse 5'};
export const keyLabel=t=>{t=keyOr(t);return SHOW[t]||(t.startsWith('NumPad')?'Num '+t.slice(6):t);};
// What the original game does with that key: the account's User.ini [Engine.Input], else the 2.8.5 defaults below.
// Ctrl is not a conflict: its VoiceTalk (the engine's own voice chat, which also turns the game sound down) is
// switched off by the launcher, the team voice replaces it.
// 2.8.5 DefUser.ini [Engine.Input] (non-empty rows; Ctrl and the fire button left out)
const DEF_BINDS={"1":"SwapHands","2":"GrenadeFrag","3":"GrenadeSmoke","4":"GrenadeFlash","5":"GrenadeIncendiary","6":"DemolitionItem","7":"SwapAltShoulder","8":"Pistol","F1":"ScoreToggle","F2":"SelectClass","F3":"SelectTeam","F4":"ToggleSAISize","F5":"VoteKick","F6":"ClientStats","F7":"Cancel","F8":"shot","F9":"Gamma +","F10":"Brightness +","F11":"Contrast +","F12":"admin CommandPost","A":"StrafeLeft","B":"Binoculars","C":"Crouching","D":"StrafeRight","E":"LeanRight","F":"Action","G":"SupportedFire","H":"Hooah","I":"HealSelf","J":"Fixjam","K":"SetSeatbelt","L":"Suppressor","M":"CallMedic","N":"ZeroRange","O":"SetSquadTarget","P":"ESSObjectiveReport","Q":"LeanLeft","R":"Reload","S":"MoveBackward","T":"Talk","U":"ReportIn","V":"NV","W":"MoveForward","X":"Crawling","Y":"TeamTalk","Z":"EnemySpotted","Escape":"ShowMenu","Tilde":"Console","Tab":"CommoCycle","Shift":"FastMove","Alt":"Sprint","Space":"Jump","Backspace":"ThrowWeapon","Equals":"OpenDemoControls","LeftBracket":"ToggleSAIDisplay","RightBracket":"ToggleObjectiveDisplay","Backslash":"AltFire","Semicolon":"ToggleSAIPlayerInfo","Comma":"ZoomOut","Period":"ZoomIn","Home":"LookToggle","PageUp":"LookUp","PageDown":"LookDown","End":"CenterView","Insert":"Strafe","Up":"LookUp","Down":"LookDown","Left":"TurnLeft","Right":"TurnRight","NumPad0":"commohand","NumPad1":"commoshout","NumPad2":"CommoSouth","NumPad3":"commowhisper","NumPad4":"CommoWest","NumPad5":"commoglobal","NumPad6":"CommoEast","NumPad7":"commoradio","NumPad8":"CommoNorth","NumPad9":"commosquad","MiddleMouse":"AltFire","RightMouse":"Zoom","Mouse4":"SupportedFire"};
export function gameBinding(t,userIni){t=engineName(t);if(t==='Ctrl')return '';
 const m=/^\[Engine\.Input\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/m.exec(String(userIni||''));
 if(m){const v=(new RegExp('^'+t+'\\s*=(.*)$','m')).exec(m[1]);if(v)return v[1].trim();}
 return DEF_BINDS[t]||'';}
