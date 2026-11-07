/* Small JSON reader (UTF-8 in, UTF-8 strings out) and string escaping for the bodies the launcher sends. */
#include <stdlib.h>
#include <string.h>
#include <stdio.h>
#include <stdarg.h>
#include "app.h"

static const char *ws(const char *p){while(*p==' '||*p=='\t'||*p=='\n'||*p=='\r')p++;return p;}
static json *node(int t){json *j=calloc(1,sizeof *j);j->type=t;return j;}
static void put(char **o,size_t *n,size_t *c,unsigned v){char b[4];int k=0;
 if(v<0x80)b[k++]=(char)v;else if(v<0x800){b[k++]=(char)(0xC0|v>>6);b[k++]=(char)(0x80|(v&63));}
 else if(v<0x10000){b[k++]=(char)(0xE0|v>>12);b[k++]=(char)(0x80|((v>>6)&63));b[k++]=(char)(0x80|(v&63));}
 else{b[k++]=(char)(0xF0|v>>18);b[k++]=(char)(0x80|((v>>12)&63));b[k++]=(char)(0x80|((v>>6)&63));b[k++]=(char)(0x80|(v&63));}
 if(*n+k+1>*c){*c=(*c+k+1)*2;*o=realloc(*o,*c);}memcpy(*o+*n,b,k);*n+=k;}
static unsigned hex4(const char *p){unsigned v=0;int i;for(i=0;i<4;i++){char c=p[i];v<<=4;v|=c>='a'?c-'a'+10:c>='A'?c-'A'+10:c-'0';}return v;}
static const char *str(const char *p,char **out){size_t n=0,c=16;char *o=malloc(c);p++;
 while(*p&&*p!='"'){unsigned v=(unsigned char)*p++;
  if(v=='\\'){char e=*p++;if(!e){free(o);return NULL;}/* text ends in a lone backslash */switch(e){case 'n':v='\n';break;case 't':v='\t';break;case 'r':v='\r';break;case 'b':v='\b';break;case 'f':v='\f';break;
   case 'u':if(strlen(p)<4){free(o);return NULL;}v=hex4(p);p+=4;
    if(v>=0xD800&&v<0xDC00&&p[0]=='\\'&&p[1]=='u'&&strlen(p)>=6){unsigned lo=hex4(p+2);if(lo>=0xDC00&&lo<0xE000){v=0x10000+((v-0xD800)<<10)+(lo-0xDC00);p+=6;}}break;
   default:v=(unsigned char)e;}
   put(&o,&n,&c,v);}
  else{if(n+2>c){c*=2;o=realloc(o,c);}o[n++]=(char)v;}}
 if(*p!='"'){free(o);return NULL;}o[n]=0;*out=o;return p+1;}
static const char *val(const char *p,json **out,int depth);
static const char *val(const char *p,json **out,int depth){json *j;p=ws(p);if(depth>64)return NULL;
 if(*p=='{'||*p=='['){int obj=*p=='{';json *last=NULL;j=node(obj?J_OBJ:J_ARR);p=ws(p+1);
  if(*p==(obj?'}':']')){*out=j;return p+1;}
  for(;;){char *key=NULL;json *c;p=ws(p);
   if(obj){if(*p!='"'||!(p=str(p,&key))){json_free(j);return NULL;}p=ws(p);if(*p!=':'){free(key);json_free(j);return NULL;}p++;}
   if(!(p=val(p,&c,depth+1))){free(key);json_free(j);return NULL;}
   c->key=key;if(last)last->next=c;else j->child=c;last=c;j->n++;p=ws(p);
   if(*p==','){p++;continue;}if(*p==(obj?'}':']')){*out=j;return p+1;}json_free(j);return NULL;}}
 if(*p=='"'){char *s;if(!(p=str(p,&s)))return NULL;j=node(J_STR);j->s=s;*out=j;return p;}
 if(!strncmp(p,"true",4)){j=node(J_BOOL);j->num=1;*out=j;return p+4;}
 if(!strncmp(p,"false",5)){j=node(J_BOOL);*out=j;return p+5;}
 if(!strncmp(p,"null",4)){*out=node(J_NULL);return p+4;}
 if(*p=='-'||(*p>='0'&&*p<='9')){char *e;j=node(J_NUM);j->num=strtod(p,&e);*out=j;return e;}
 return NULL;}
json *json_parse(const char *text){json *j=NULL;if(!text)return NULL;if(!val(text,&j,0))return NULL;return j;}
void json_free(json *j){while(j){json *n=j->next;json_free(j->child);free(j->key);free(j->s);free(j);j=n;}}
json *json_get(json *o,const char *key){json *c;if(!o||o->type!=J_OBJ)return NULL;for(c=o->child;c;c=c->next)if(!strcmp(c->key,key))return c;return NULL;}
const char *json_str(json *j,const char *def){return j&&j->type==J_STR?j->s:def;}
double json_num(json *j,double def){return j&&(j->type==J_NUM||j->type==J_BOOL)?j->num:def;}
int json_true(json *j){return j&&((j->type==J_BOOL&&j->num)||(j->type==J_NUM&&j->num));}

/* "s" as a JSON string literal (quotes included), appended to a string builder */
void sb_esc(sb *b,const char *s){sb_add(b,"\"");
 for(;s&&*s;s++){unsigned char c=(unsigned char)*s;char t[8];
  if(c=='"'||c=='\\'){t[0]='\\';t[1]=(char)c;t[2]=0;sb_add(b,t);}
  else if(c<0x20){sprintf(t,"\\u%04x",c);sb_add(b,t);}
  else{t[0]=(char)c;t[1]=0;sb_add(b,t);}}
 sb_add(b,"\"");}
void sb_add(sb *b,const char *s){size_t n=strlen(s);if(b->len+n+1>b->cap){b->cap=(b->len+n+1)*2+64;b->s=realloc(b->s,b->cap);}memcpy(b->s+b->len,s,n+1);b->len+=n;}
void sb_fmt(sb *b,const char *f,...){char t[1024];va_list a;va_start(a,f);vsnprintf(t,sizeof t,f,a);va_end(a);sb_add(b,t);}
