/* HTTPS client for the XP launcher: Winsock + mbedTLS 3.6 (TLS 1.2), trusting only the bundled ISRG roots.
   XP's own TLS (Schannel) stops at TLS 1.0, which play.aao285.gg does not accept.
   Requests are HTTP/1.0 (one connection each, no chunked bodies), so a reply ends when the server closes. */
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include "mbedtls/ssl.h"
#include "mbedtls/entropy.h"
#include "mbedtls/ctr_drbg.h"
#include "mbedtls/x509_crt.h"
#include "mbedtls/error.h"
#include "app.h"
#include "roots.h"

/* ---- XP glue for mbedTLS ---- */
typedef BOOLEAN (WINAPI *RtlGenRandomFn)(PVOID, ULONG);
int mbedtls_hardware_poll(void *data, unsigned char *out, size_t len, size_t *olen){
 static RtlGenRandomFn gen;(void)data;
 if(!gen){HMODULE a=LoadLibraryA("advapi32.dll");if(a)gen=(RtlGenRandomFn)GetProcAddress(a,"SystemFunction036");}
 if(!gen||!gen(out,(ULONG)len))return -1;*olen=len;return 0;
}
struct tm *mbedtls_platform_gmtime_r(const mbedtls_time_t *tt, struct tm *buf){
 time_t t=(time_t)*tt;struct tm *g=gmtime(&t);if(!g)return NULL;*buf=*g;return buf;
}

static mbedtls_x509_crt g_roots;static int g_ready;static CRITICAL_SECTION g_lock;
char g_cookie[160];/* aa_session=<token> */
char g_origin[128]="https://play.aao285.gg";

void net_init(void){
 WSADATA w;WSAStartup(MAKEWORD(2,2),&w);InitializeCriticalSection(&g_lock);
 mbedtls_x509_crt_init(&g_roots);
 if(mbedtls_x509_crt_parse(&g_roots,(const unsigned char*)ROOTS_PEM,sizeof ROOTS_PEM)==0)g_ready=1;
}

static int bio_send(void *ctx,const unsigned char *b,size_t n){SOCKET s=*(SOCKET*)ctx;int r=send(s,(const char*)b,(int)(n>65536?65536:n),0);
 if(r<0)return WSAGetLastError()==WSAEWOULDBLOCK?MBEDTLS_ERR_SSL_WANT_WRITE:MBEDTLS_ERR_SSL_INTERNAL_ERROR;return r;}
static int bio_recv(void *ctx,unsigned char *b,size_t n){SOCKET s=*(SOCKET*)ctx;int r=recv(s,(char*)b,(int)(n>65536?65536:n),0);
 if(r<0)return WSAGetLastError()==WSAEWOULDBLOCK?MBEDTLS_ERR_SSL_WANT_READ:MBEDTLS_ERR_SSL_INTERNAL_ERROR;return r;}

static int parse_url(const char *url,char *host,int hn,char *port,char *path,int pn){
 const char *p;if(strncmp(url,"https://",8))return -1;p=url+8;
 {const char *e=p;while(*e&&*e!='/'&&*e!=':')e++;if(e-p<=0||e-p>=hn)return -1;memcpy(host,p,e-p);host[e-p]=0;p=e;}
 strcpy(port,"443");if(*p==':'){int i=0;p++;while(*p>='0'&&*p<='9'&&i<5)port[i++]=*p++;port[i]=0;}
 if(!*p)p="/";if((int)strlen(p)>=pn)return -1;strcpy(path,p);return 0;
}

static const char *hdr(const char *head,const char *name){/* value of a header line, case-insensitive */
 size_t n=strlen(name);const char *p=head;
 while((p=strchr(p,'\n'))){p++;if(!_strnicmp(p,name,n)&&p[n]==':'){p+=n+1;while(*p==' ')p++;return p;}}
 return NULL;
}
static void hcopy(const char *v,char *out,int on){int i=0;if(!v){out[0]=0;return;}while(v[i]&&v[i]!='\r'&&v[i]!='\n'&&i<on-1){out[i]=v[i];i++;}out[i]=0;}

/* One request. With a sink the body goes there piece by piece (downloads), otherwise into r->body (NUL-terminated,
   capped at 8 MB). cancel: set to stop a download. Returns 0 when an HTTP reply came, <0 on a network/TLS error. */
int http_request(const char *method,const char *url,const char *extra,const char *body,size_t blen,
                 http_resp *r,http_sink sink,void *ctx,volatile LONG *cancel){
 char host[256],port[8],path[2048];SOCKET s=INVALID_SOCKET;struct addrinfo hints,*ai=NULL,*a;int ret=-1,rc;
 mbedtls_ssl_context ssl;mbedtls_ssl_config conf;mbedtls_entropy_context ent;mbedtls_ctr_drbg_context drbg;
 char *head=NULL;size_t hl=0,hcap=16384;int inbody=0;size_t cap=0;
 memset(r,0,sizeof *r);r->clen=-1;
 if(!g_ready){snprintf(r->error,sizeof r->error,"certificates not loaded");return -1;}
 if(parse_url(url,host,sizeof host,port,path,sizeof path)){snprintf(r->error,sizeof r->error,"bad url");return -1;}
 mbedtls_ssl_init(&ssl);mbedtls_ssl_config_init(&conf);mbedtls_entropy_init(&ent);mbedtls_ctr_drbg_init(&drbg);
 memset(&hints,0,sizeof hints);hints.ai_family=AF_INET;hints.ai_socktype=SOCK_STREAM;
 if(getaddrinfo(host,port,&hints,&ai)){snprintf(r->error,sizeof r->error,"cannot resolve %s",host);goto out;}
 for(a=ai;a;a=a->ai_next){s=socket(a->ai_family,a->ai_socktype,a->ai_protocol);if(s==INVALID_SOCKET)continue;
  {DWORD tmo=30000;setsockopt(s,SOL_SOCKET,SO_RCVTIMEO,(char*)&tmo,sizeof tmo);setsockopt(s,SOL_SOCKET,SO_SNDTIMEO,(char*)&tmo,sizeof tmo);}
  if(connect(s,a->ai_addr,(int)a->ai_addrlen)==0)break;closesocket(s);s=INVALID_SOCKET;}
 if(s==INVALID_SOCKET){snprintf(r->error,sizeof r->error,"cannot connect to %s",host);goto out;}
 if(mbedtls_ctr_drbg_seed(&drbg,mbedtls_entropy_func,&ent,(const unsigned char*)"aao285-xp",9)){snprintf(r->error,sizeof r->error,"no random source");goto out;}
 mbedtls_ssl_config_defaults(&conf,MBEDTLS_SSL_IS_CLIENT,MBEDTLS_SSL_TRANSPORT_STREAM,MBEDTLS_SSL_PRESET_DEFAULT);
 mbedtls_ssl_conf_min_tls_version(&conf,MBEDTLS_SSL_VERSION_TLS1_2);
 mbedtls_ssl_conf_authmode(&conf,MBEDTLS_SSL_VERIFY_REQUIRED);
 mbedtls_ssl_conf_ca_chain(&conf,&g_roots,NULL);mbedtls_ssl_conf_rng(&conf,mbedtls_ctr_drbg_random,&drbg);
 if(mbedtls_ssl_setup(&ssl,&conf)||mbedtls_ssl_set_hostname(&ssl,host)){snprintf(r->error,sizeof r->error,"tls setup");goto out;}
 mbedtls_ssl_set_bio(&ssl,&s,bio_send,bio_recv,NULL);
 while((rc=mbedtls_ssl_handshake(&ssl))){if(rc!=MBEDTLS_ERR_SSL_WANT_READ&&rc!=MBEDTLS_ERR_SSL_WANT_WRITE){
  char e[96];mbedtls_strerror(rc,e,sizeof e);uint32_t f=mbedtls_ssl_get_verify_result(&ssl);
  snprintf(r->error,sizeof r->error,"TLS: %s%s",e,f&&f!=(uint32_t)-1?" (certificate not trusted)":"");goto out;}}
 {/* request */
  char *req=malloc(4096+blen);int n;size_t off=0;
  EnterCriticalSection(&g_lock);
  n=snprintf(req,4096,"%s %s HTTP/1.0\r\nHost: %s\r\nUser-Agent: AAO285-XP/" APP_VERSION "\r\nAccept: */*\r\nConnection: close\r\n%s%s%s%s",
   method,path,host,g_cookie[0]?"Cookie: ":"",g_cookie,g_cookie[0]?"\r\n":"",extra?extra:"");
  LeaveCriticalSection(&g_lock);
  if(body)n+=snprintf(req+n,4096-n,"Content-Type: application/json\r\nContent-Length: %u\r\n",(unsigned)blen);
  n+=snprintf(req+n,4096-n,"\r\n");if(body){memcpy(req+n,body,blen);n+=(int)blen;}
  while(off<(size_t)n){rc=mbedtls_ssl_write(&ssl,(unsigned char*)req+off,n-off);if(rc<=0){free(req);snprintf(r->error,sizeof r->error,"send failed");goto out;}off+=rc;}
  free(req);
 }
 head=malloc(hcap+1);
 for(;;){unsigned char buf[16384];if(cancel&&*cancel){snprintf(r->error,sizeof r->error,"cancelled");ret=-2;goto out;}
  rc=mbedtls_ssl_read(&ssl,buf,sizeof buf);
  if(rc==MBEDTLS_ERR_SSL_WANT_READ)continue;
  if(rc==MBEDTLS_ERR_SSL_PEER_CLOSE_NOTIFY||rc==0)break;
  if(rc<0){if(inbody&&r->clen<0)break;/* no length: the close ends it */snprintf(r->error,sizeof r->error,"connection lost");goto out;}
  if(!inbody){size_t take=rc;char *e;if(hl+take>hcap){snprintf(r->error,sizeof r->error,"bad reply");goto out;}
   memcpy(head+hl,buf,take);hl+=take;head[hl]=0;e=strstr(head,"\r\n\r\n");
   if(!e)continue;
   {size_t hlen=e+4-head;size_t rest=hl-hlen;const char *v;
    r->status=atoi(strchr(head,' ')?strchr(head,' ')+1:"0");
    v=hdr(head,"Content-Length");if(v)r->clen=_atoi64(v);
    hcopy(hdr(head,"ETag"),r->etag,sizeof r->etag);hcopy(hdr(head,"Content-Range"),r->range,sizeof r->range);
    v=hdr(head,"Set-Cookie");if(v&&!strncmp(v,"aa_session=",11)){char c[160];hcopy(v,c,sizeof c);{char *sc=strchr(c,';');if(sc)*sc=0;}
     EnterCriticalSection(&g_lock);strcpy(g_cookie,strcmp(c,"aa_session=")?c:"");LeaveCriticalSection(&g_lock);r->cookie_set=1;}
    inbody=1;
    if(rest){if(sink){if(sink(ctx,(unsigned char*)head+hlen,rest,r)){ret=-3;goto out;}}
     else{cap=rest+1;r->body=malloc(cap);memcpy(r->body,head+hlen,rest);r->len=rest;}}
    r->got=rest;}
   if(r->clen>=0&&r->got>=(size_t)r->clen&&!sink)break;
   continue;}
  if(sink){if(sink(ctx,buf,rc,r)){ret=-3;snprintf(r->error,sizeof r->error,"write failed");goto out;}}
  else{if(r->len+rc>8u<<20){snprintf(r->error,sizeof r->error,"reply too large");goto out;}
   if(r->len+rc+1>cap){cap=(r->len+rc+1)*2;r->body=realloc(r->body,cap);}memcpy(r->body+r->len,buf,rc);r->len+=rc;}
  r->got+=rc;
  if(r->clen>=0&&r->got>=(size_t)r->clen&&!sink)break;
 }
 if(!inbody){snprintf(r->error,sizeof r->error,"no reply");goto out;}
 if(!sink){if(!r->body)r->body=malloc(1);r->body[r->len]=0;}
 ret=0;
out:
 free(head);if(ret&&r->body){free(r->body);r->body=NULL;}
 mbedtls_ssl_close_notify(&ssl);if(s!=INVALID_SOCKET)closesocket(s);if(ai)freeaddrinfo(ai);
 mbedtls_ssl_free(&ssl);mbedtls_ssl_config_free(&conf);mbedtls_ctr_drbg_free(&drbg);mbedtls_entropy_free(&ent);
 return ret;
}

/* JSON API on play.aao285.gg: GET when body is NULL. The reply is parsed; *status gets the HTTP status. */
json *api(const char *path,const char *body,int *status,char *err,int en){
 char url[512];http_resp r;json *j;snprintf(url,sizeof url,"%s%s",g_origin,path);
 if(http_request(body?"POST":"GET",url,NULL,body,body?strlen(body):0,&r,NULL,NULL,NULL)){if(status)*status=0;if(err)snprintf(err,en,"%s",r.error);return NULL;}
 if(status)*status=r.status;j=json_parse(r.body);
 if(err){const char *m=json_str(json_get(j,"error"),NULL);snprintf(err,en,"%s",m?m:(r.status>=400?"HTTP error":""));if(r.status>=400&&!m)snprintf(err,en,"HTTP %d",r.status);}
 free(r.body);return j;
}

/* mbedTLS's platform.c still compiles a Windows vsnprintf wrapper around vsnprintf_s (built with
   -Dvsnprintf_s=xp_vsnprintf_s, see build.sh): XP's msvcrt.dll has no _vsnprintf_s. */
#include <stdarg.h>
int xp_vsnprintf_s(char *s,size_t n,size_t count,const char *fmt,va_list a){int r;(void)count;if(!s||!n)return -1;r=vsnprintf(s,n,fmt,a);if(r<0||(size_t)r>=n){s[n-1]=0;return -1;}return r;}
