/* PAC Anticheat 1.0 identity from the XP launcher: MAC addresses of the network cards (GetAdaptersInfo, XP) and the
   machine id = SHA-256("aao285-pac:" + Windows MachineGuid, lower case), the same value the desktop app sends.
   Sent with the sign-in and the PAC check before a game start; a PAC ban covers the account, its IPs and MACs. */
#include <winsock2.h>
#include <windows.h>
#include <iphlpapi.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "mbedtls/sha256.h"
#include "app.h"

void pac_identity(sb *b){/* appends ,"macs":[...],"hwid":"...","source":"xp" to a JSON object being built */
 ULONG len=0;IP_ADAPTER_INFO *ai,*a;int n=0;HKEY k;
 sb_add(b,",\"source\":\"xp\",\"macs\":[");
 if(GetAdaptersInfo(NULL,&len)==ERROR_BUFFER_OVERFLOW&&len<1u<<20){ai=malloc(len);
  if(GetAdaptersInfo(ai,&len)==NO_ERROR)for(a=ai;a&&n<8;a=a->Next){char m[24];int z=1,i;if(a->AddressLength!=6)continue;for(i=0;i<6;i++)if(a->Address[i])z=0;if(z)continue;
   sprintf(m,"%02X:%02X:%02X:%02X:%02X:%02X",a->Address[0],a->Address[1],a->Address[2],a->Address[3],a->Address[4],a->Address[5]);if(n)sb_add(b,",");sb_esc(b,m);n++;}
  free(ai);}
 sb_add(b,"]");
 if(RegOpenKeyExW(HKEY_LOCAL_MACHINE,L"SOFTWARE\\Microsoft\\Cryptography",0,KEY_READ|0x0100/*KEY_WOW64_64KEY*/,&k)==ERROR_SUCCESS){
  WCHAR g[80];DWORD sz=sizeof g,type;
  if(RegQueryValueExW(k,L"MachineGuid",NULL,&type,(BYTE*)g,&sz)==ERROR_SUCCESS&&type==REG_SZ){char u[100],raw[140],hex[65];unsigned char d[32];int i;
   g[79]=0;w2u(g,u,sizeof u);for(i=0;u[i];i++)if(u[i]>='A'&&u[i]<='Z')u[i]+=32;snprintf(raw,sizeof raw,"aao285-pac:%s",u);
   mbedtls_sha256((unsigned char*)raw,strlen(raw),d,0);for(i=0;i<32;i++)sprintf(hex+i*2,"%02x",d[i]);sb_add(b,",\"hwid\":");sb_esc(b,hex);}
  RegCloseKey(k);}
}
