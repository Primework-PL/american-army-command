// Guest keyboard state is based on delivered input events, never host OS polling.
export function createKeyState(source){
 const keys={8:[14],9:[15],13:[28,156],16:[42,54],17:[29,157],18:[56,184],20:[58],27:[1],32:[57],33:[201],34:[209],35:[207],36:[199],37:[203],38:[200],39:[205],40:[208],45:[210],46:[211],144:[69],145:[70],160:[42],161:[54],162:[29],163:[157],164:[56],165:[184],186:[39],187:[13],188:[51],189:[12],190:[52],191:[53],192:[41],219:[26],220:[43],221:[27],222:[40]};
 const letters=[30,48,46,32,18,33,34,35,23,36,37,38,50,49,24,25,16,19,31,20,22,47,17,45,21,44];letters.forEach((scan,i)=>keys[65+i]=[scan]);
 [11,2,3,4,5,6,7,8,9,10].forEach((scan,i)=>keys[48+i]=[scan]);
 for(let i=0;i<12;i++)keys[112+i]=[i<10?59+i:i===10?87:88];
 const toggles=new Map([[58,0],[69,0],[70,0]]);
 const overrides=new Map();let generation=source.generation;
 const unsubscribe=source.subscribe(e=>{for(const [vk,scans] of Object.entries(keys))if(e.kind==='keyboard'&&scans.includes(e.offset))overrides.delete(Number(vk));if(e.kind==='mouse')for(const [vk,button] of Object.entries(mouse))if(e.offset===12+button)overrides.delete(Number(vk));if(e.kind==='keyboard'&&e.data&&toggles.has(e.offset))toggles.set(e.offset,toggles.get(e.offset)^1)});
 const mouse={1:0,2:1,4:2,5:3,6:4};
 // MapVirtualKey (US layout): 0 VK->scan, 1 scan->VK, 2 VK->unshifted character, 3 scan->VK (left/right as in _EX).
 const oem={0xba:[39,';'],0xbb:[13,'='],0xbc:[51,','],0xbd:[12,'-'],0xbe:[52,'.'],0xbf:[53,'/'],0xc0:[41,'`'],0xdb:[26,'['],0xdc:[43,'\\'],0xdd:[27,']'],0xde:[40,"'"]};
 const scanOf=vk=>keys[vk]?.[0]??oem[vk]?.[0]??0;
 const vkOf=scan=>{for(const [vk,scans] of Object.entries(keys))if(scans.includes(scan))return Number(vk);for(const [vk,[sc]] of Object.entries(oem))if(sc===scan)return Number(vk);return 0;};
 function mapVirtualKey(code,type){code>>>=0;
  if(type===0)return scanOf(code)&0xff;
  if(type===1||type===3){const vk=vkOf(code&0xff);if(type===3&&vk===16)return code===54?0xa1:0xa0;if(type===3&&vk===17)return 0xa2;if(type===3&&vk===18)return 0xa4;return vk;}
  if(type===2){if(code>=65&&code<=90||code>=48&&code<=57||code===32||code===8||code===9||code===13||code===27)return code;return oem[code]?oem[code][1].charCodeAt(0):0;}
  return 0;}
 // GetKeyNameText (US English names): lParam bits 16-23 scan code, bit 24 extended key.
 const names={8:'Backspace',9:'Tab',13:'Enter',16:'Shift',17:'Ctrl',18:'Alt',20:'Caps Lock',27:'Esc',32:'Space',33:'Page Up',34:'Page Down',35:'End',36:'Home',37:'Left',38:'Up',39:'Right',40:'Down',45:'Insert',46:'Delete',144:'Num Lock',145:'Scroll Lock'};
 const numpad={71:'Num 7',72:'Num 8',73:'Num 9',74:'Num -',75:'Num 4',76:'Num 5',77:'Num 6',78:'Num +',79:'Num 1',80:'Num 2',81:'Num 3',82:'Num 0',83:'Num Del',55:'Num *'};
 function keyName(lParam){const scan=(lParam>>>16)&0xff,extended=(lParam>>>24)&1;
  if(!extended&&numpad[scan])return numpad[scan];if(extended&&scan===28)return 'Num Enter';if(extended&&scan===53)return 'Num /';
  const vk=vkOf(scan)||vkOf(scan|0x80);if(!vk)return '';if(vk>=112&&vk<=123)return 'F'+(vk-111);
  if(vk===17&&extended)return 'Right Ctrl';if(vk===18&&extended)return 'Right Alt';if(vk===16&&scan===54)return 'Right Shift';
  if(names[vk])return names[vk];const c=mapVirtualKey(vk,2);return c?String.fromCharCode(c):'';}
 return {keyName,mapVirtualKey,dispose:unsubscribe,set(bytes){if(!(bytes instanceof Uint8Array)||bytes.length!==256)throw Error('Keyboard state requires 256 bytes');for(let vk=0;vk<256;vk++)overrides.set(vk,bytes[vk]&129);for(const [scan] of toggles){const vk=Object.keys(keys).find(v=>keys[v].length===1&&keys[v][0]===scan);toggles.set(scan,bytes[vk]&1)}generation=source.generation;},get(vk){
  if(generation!==source.generation){for(const [vk,value] of overrides)overrides.set(vk,value&1);generation=source.generation;}
  if(!Number.isInteger(vk)||vk<0||vk>255)return 0;
  if(overrides.has(vk)){const value=overrides.get(vk);return (value&128?-32768:0)|(value&1)}
  const scans=keys[vk]||[],down=vk in mouse?!!source.buttons[mouse[vk]]:scans.some(scan=>source.keys[scan]&128);
  const toggle=scans.length===1?(toggles.get(scans[0])||0):0;
  // GetKeyState returns a signed SHORT with the pressed bit in bit 15.
  return (down?-32768:0)|toggle;
 }};
}
