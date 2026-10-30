// Fixed C-locale ASCII classification. No locale switching / multibyte support.
export function asciiCtype(c){if(c<0||c>127)return 0;let flags=0;if(c<32||c===127)flags|=32;if(c===32||c>=9&&c<=13)flags|=8;if(c===32)flags|=64;if(c>=48&&c<=57)flags|=4|128;if(c>=65&&c<=90)flags|=1;if(c>=97&&c<=122)flags|=2;if(c>=65&&c<=70||c>=97&&c<=102)flags|=128;if(c>=33&&c<=126&&!(flags&7))flags|=16;return flags;}
export function installCtype(view,base=0x1500200){
 const table=base+0x300;view.setUint32(base,table,true);view.setUint32(base+4,1,true);
 for(let c=-128;c<256;c++)view.setUint16(table+c*2,asciiCtype(c),true);
 return {_pctype:base,__mb_cur_max:base+4,table,scope:'fixed C locale; ASCII classifications only'};
}
