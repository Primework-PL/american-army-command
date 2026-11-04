// aao285-run.exe: starts the original America's Army 2.8.5 client (System\ArmyOps.exe) for the AAO285 desktop launcher.
//
// The 2.8.5 client asks americasarmy.com for authorization before it plays online; those servers are gone. Server.exe
// has a "LAN" token that switches the engine to LAN mode (Core.dll: G_AGPResetFlagsMask = 0x88, G_AGPFlags |= 0x80,
// G_AGPFlags4 |= 0x80) and ArmyOps.exe has none. The browser build sets the same three values after appInit
// (work/input-probe/test-core.mjs). This helper does that for the native client: it starts ArmyOps.exe as a debuggee,
// writes the values when Core.dll is mapped and again when the D3D9 driver loads (after appInit, before any travel),
// then detaches and leaves the game running on its own. No file of the game is changed.
//
// Usage: aao285-run.exe <game System folder> [ArmyOps.exe arguments, e.g. 83.168.68.126:1716?Name=zibi]
// Exit code: the game's exit code (the helper waits for the game), 2 = bad arguments, 3 = start failed.
// Build: C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /optimize /platform:x64 /out:aao285-run.exe aao285-run.cs
using System;using System.IO;using System.Runtime.InteropServices;using System.Text;using System.Collections.Generic;

static class Run{
 const uint DEBUG_ONLY_THIS_PROCESS=2,CREATE_LOAD_DLL=6,EXIT_PROCESS=5,EXCEPTION=1,CREATE_PROCESS=3,LOAD_DLL=6;
 const uint DBG_CONTINUE=0x00010002,DBG_EXCEPTION_NOT_HANDLED=0x80010001;
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct STARTUPINFO{public int cb;public string r,d,t;public int x,y,w,h,cx,cy,fa,flags;public short show,r2;public IntPtr r3,i,o,e;}
 [StructLayout(LayoutKind.Sequential)] struct PI{public IntPtr hp,ht;public int pid,tid;}
 // DEBUG_EVENT on x64: code, pid, tid, then a union aligned at 8 (offset 16), 160 bytes is enough.
 [StructLayout(LayoutKind.Explicit,Size=176)] struct DEBUG_EVENT{[FieldOffset(0)]public uint code;[FieldOffset(4)]public int pid;[FieldOffset(8)]public int tid;
  [FieldOffset(16)]public IntPtr u0;[FieldOffset(24)]public IntPtr u1;[FieldOffset(32)]public IntPtr u2;[FieldOffset(40)]public IntPtr u3;}
 [DllImport("kernel32",SetLastError=true,CharSet=CharSet.Unicode)] static extern bool CreateProcess(string app,StringBuilder cmd,IntPtr pa,IntPtr ta,bool inh,uint flags,IntPtr env,string cwd,ref STARTUPINFO si,out PI pi);
 [DllImport("kernel32",SetLastError=true)] static extern bool WaitForDebugEvent(out DEBUG_EVENT e,uint ms);
 [DllImport("kernel32",SetLastError=true)] static extern bool ContinueDebugEvent(int pid,int tid,uint status);
 [DllImport("kernel32",SetLastError=true)] static extern bool DebugActiveProcessStop(int pid);
 [DllImport("kernel32",SetLastError=true)] static extern bool DebugSetProcessKillOnExit(bool kill);
 [DllImport("kernel32",SetLastError=true)] static extern bool ReadProcessMemory(IntPtr h,IntPtr a,byte[] b,int n,out IntPtr r);
 [DllImport("kernel32",SetLastError=true)] static extern bool WriteProcessMemory(IntPtr h,IntPtr a,byte[] b,int n,out IntPtr w);
 [DllImport("kernel32",SetLastError=true,CharSet=CharSet.Unicode)] static extern uint GetFinalPathNameByHandle(IntPtr f,StringBuilder p,uint n,uint fl);
 [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
 [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr h,uint ms);
 [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr h,out uint c);
 [DllImport("kernel32",SetLastError=true)] static extern bool VirtualProtectEx(IntPtr h,IntPtr a,UIntPtr n,uint prot,out uint old);

 static void Log(string s){Console.WriteLine(DateTime.Now.ToString("HH:mm:ss.fff")+" "+s);}

 // Fast grenade draw (owner, 4 Nov, as in 2.5): Engine.dll UInput::ExecInputCommands holds back altswapshoulder /
 // crawling / crouching / Grenade* / Binoculars / FixJam (and jump) for 0.2 s after each of them ("You are still busy
 // initiating the last action"). The 0.2 is one double in Engine.dll's .rdata (RVA 0x3bb738, used once); it becomes 0
 // in the game's memory when Engine.dll loads. Only when it holds the expected 0.2 (same Engine.dll); no file changes.
 const uint ACTION_DELAY_RVA=0x3bb738;
 static void FastActions(IntPtr h,long engine){
  var a=new IntPtr(engine+ACTION_DELAY_RVA);var b=new byte[8];IntPtr n;
  if(!ReadProcessMemory(h,a,b,8,out n)||BitConverter.ToDouble(b,0)!=0.2){Log("action delay not patched: unexpected value");return;}
  uint old;if(!VirtualProtectEx(h,a,new UIntPtr(8),0x04,out old)){Log("action delay: protect failed "+Marshal.GetLastWin32Error());return;}
  bool ok=WriteProcessMemory(h,a,BitConverter.GetBytes(0.0),8,out n);uint tmp;VirtualProtectEx(h,a,new UIntPtr(8),old,out tmp);
  Log(ok?"action delay 0.2 s -> 0 (fast grenade draw)":"action delay write failed "+Marshal.GetLastWin32Error());}

 // Fast grenade switch (owner, 4 Nov): AGP.HumanController.Grenade answers a grenade key during a throw with "You haven't
 // finished throwing the last grenade." and returns. Its block in the loaded script bytecode is
 // [08 <name:4> 28 "<text>" 00 16 15 1c] (ClientMessage(text); return); every byte becomes AA's EX_Nothing (0x1c), a no-op
 // statement (same as test-core.mjs grenadeRule). AGP.u loads after the helper detaches, so a thread searches the game's
 // private read/write memory every 2 s (up to 2 min) and patches each exact match.
 [StructLayout(LayoutKind.Sequential)] struct MBI{public IntPtr BaseAddress,AllocationBase;public uint AllocationProtect,a1;public IntPtr RegionSize;public uint State,Protect,Type,a2;}
 [DllImport("kernel32",SetLastError=true)] static extern UIntPtr VirtualQueryEx(IntPtr h,IntPtr a,out MBI m,UIntPtr n);
 static readonly byte[] GRENADE_TEXT=Encoding.ASCII.GetBytes("You haven't finished throwing the last grenade.");
 static int GrenadeRule(IntPtr h){int patched=0;long a=0x10000;MBI m;var buf=new byte[1<<20];int tl=GRENADE_TEXT.Length;
  while(a<0x100000000L&&VirtualQueryEx(h,new IntPtr(a),out m,new UIntPtr((uint)Marshal.SizeOf(typeof(MBI)))).ToUInt64()!=0){
   long b=m.BaseAddress.ToInt64(),size=m.RegionSize.ToInt64();if(size<=0)break;
   if(m.State==0x1000&&m.Type==0x20000&&(m.Protect==0x04||m.Protect==0x40))
    for(long o=0;o<size;o+=buf.Length-(tl+16)){int len=(int)Math.Min(buf.Length,size-o);IntPtr got;if(len<=tl+16||!ReadProcessMemory(h,new IntPtr(b+o),buf,len,out got))break;int n=(int)got.ToInt64();
     for(int i=6;i+tl+4<=n;i++){if(buf[i]!=(byte)'Y'||buf[i-1]!=0x28||buf[i-6]!=0x08)continue;bool ok=true;for(int k=1;k<tl;k++)if(buf[i+k]!=GRENADE_TEXT[k]){ok=false;break;}
      int e=i+tl;if(!ok||buf[e]!=0||buf[e+1]!=0x16||buf[e+2]!=0x15||buf[e+3]!=0x1c)continue;
      var fill=new byte[e+4-(i-6)];for(int k=0;k<fill.Length;k++)fill[k]=0x1c;IntPtr w;if(WriteProcessMemory(h,new IntPtr(b+o+i-6),fill,fill.Length,out w))patched++;}
     if(len<buf.Length)break;}
   a=b+size;}
  return patched;}

 // RVA of an exported symbol, read from the DLL file (PE32 export directory).
 static uint ExportRva(string dll,string name){
  byte[] f=File.ReadAllBytes(dll);int pe=BitConverter.ToInt32(f,0x3C);int opt=pe+24;int nsec=BitConverter.ToUInt16(f,pe+6);int optSize=BitConverter.ToUInt16(f,pe+20);
  uint expRva=BitConverter.ToUInt32(f,opt+96);int sec=opt+optSize;
  Func<uint,int> off=rva=>{for(int i=0;i<nsec;i++){int s=sec+i*40;uint va=BitConverter.ToUInt32(f,s+12),sz=Math.Max(BitConverter.ToUInt32(f,s+8),BitConverter.ToUInt32(f,s+16)),raw=BitConverter.ToUInt32(f,s+20);
   if(rva>=va&&rva<va+sz)return (int)(rva-va+raw);}throw new Exception("rva not in a section");};
  int ed=off(expRva);uint n=BitConverter.ToUInt32(f,ed+24);int funcs=off(BitConverter.ToUInt32(f,ed+28)),names=off(BitConverter.ToUInt32(f,ed+32)),ords=off(BitConverter.ToUInt32(f,ed+36));
  for(int i=0;i<n;i++){int p=off(BitConverter.ToUInt32(f,names+i*4));int e=p;while(f[e]!=0)e++;
   if(Encoding.ASCII.GetString(f,p,e-p)==name){int ord=BitConverter.ToUInt16(f,ords+i*2);return BitConverter.ToUInt32(f,funcs+ord*4);}}
  throw new Exception("export not found: "+name);
 }
 static uint Read32(IntPtr h,long a){var b=new byte[4];IntPtr r;if(!ReadProcessMemory(h,new IntPtr(a),b,4,out r))throw new Exception("read failed at 0x"+a.ToString("x")+" error "+Marshal.GetLastWin32Error());return BitConverter.ToUInt32(b,0);}
 static void Write32(IntPtr h,long a,uint v){IntPtr w;if(!WriteProcessMemory(h,new IntPtr(a),BitConverter.GetBytes(v),4,out w))throw new Exception("write failed at 0x"+a.ToString("x")+" error "+Marshal.GetLastWin32Error());}

 static int Main(string[] args){
  if(args.Length<1||!File.Exists(Path.Combine(args[0],"ArmyOps.exe"))){Console.Error.WriteLine("usage: aao285-run.exe <System folder> [ArmyOps.exe arguments]");return 2;}
  string sys=Path.GetFullPath(args[0]);string exe=Path.Combine(sys,"ArmyOps.exe");
  var rest=new List<string>();for(int i=1;i<args.Length;i++)rest.Add(args[i]);
  uint rvaReset=ExportRva(Path.Combine(sys,"Core.dll"),"?G_AGPResetFlagsMask@@3KA"),rvaFlags=ExportRva(Path.Combine(sys,"Core.dll"),"?G_AGPFlags@@3KA"),rvaFlags4=ExportRva(Path.Combine(sys,"Core.dll"),"?G_AGPFlags4@@3KA");
  uint rvaAuto=ExportRva(Path.Combine(sys,"Core.dll"),"?G_AGP_UserHasAutoLoggedInOnce@@3KA");
  bool autoLogged=Environment.GetEnvironmentVariable("AAO285_AUTOLOGGED")=="1";
  var cmd=new StringBuilder("\""+exe+"\""+(rest.Count>0?" "+string.Join(" ",rest):""));
  var si=new STARTUPINFO();si.cb=Marshal.SizeOf(typeof(STARTUPINFO));PI pi;
  if(!CreateProcess(exe,cmd,IntPtr.Zero,IntPtr.Zero,false,DEBUG_ONLY_THIS_PROCESS,IntPtr.Zero,sys,ref si,out pi)){Console.Error.WriteLine("start failed, error "+Marshal.GetLastWin32Error());return 3;}
  Log("started ArmyOps.exe pid "+pi.pid+": "+cmd);
  DebugSetProcessKillOnExit(false);
  long core=0;int writes=0;bool detached=false;var start=DateTime.Now;
  while(!detached){
   DEBUG_EVENT e;if(!WaitForDebugEvent(out e,1000)){if((DateTime.Now-start).TotalSeconds>60){Log("no driver load within 60 s, detaching");DebugActiveProcessStop(pi.pid);break;}continue;}
   uint status=DBG_CONTINUE;
   if(e.code==LOAD_DLL||e.code==CREATE_PROCESS){
    // LOAD_DLL_DEBUG_INFO: hFile, lpBaseOfDll; CREATE_PROCESS_DEBUG_INFO: hFile, hProcess, hThread, lpBaseOfImage
    IntPtr file=e.u0;IntPtr baseAddr=e.code==LOAD_DLL?e.u1:e.u3;string name="";
    if(file!=IntPtr.Zero){var sb=new StringBuilder(1024);if(GetFinalPathNameByHandle(file,sb,1024,0)>0)name=Path.GetFileName(sb.ToString()).ToLowerInvariant();CloseHandle(file);}
    bool driver=name=="d3d9drv.dll"||name=="windrv.dll";
    if(name=="core.dll")core=baseAddr.ToInt64();
    if(name=="engine.dll")FastActions(pi.hp,baseAddr.ToInt64());
    if(core!=0&&(name=="core.dll"||driver)){
     try{
      Write32(pi.hp,core+rvaReset,0x88);Write32(pi.hp,core+rvaFlags,Read32(pi.hp,core+rvaFlags)|0x80);Write32(pi.hp,core+rvaFlags4,Read32(pi.hp,core+rvaFlags4)|0x80);if(autoLogged)Write32(pi.hp,core+rvaAuto,1);writes++;
      Log("LAN flags set at "+name+" load: reset=0x"+Read32(pi.hp,core+rvaReset).ToString("x")+" flags=0x"+Read32(pi.hp,core+rvaFlags).ToString("x")+" flags4=0x"+Read32(pi.hp,core+rvaFlags4).ToString("x"));
     }catch(Exception x){Log("flag write failed: "+x.Message);}
    }
    if(driver&&writes>=2){ContinueDebugEvent(e.pid,e.tid,DBG_CONTINUE);DebugActiveProcessStop(pi.pid);detached=true;Log("detached; the game runs on its own");break;}
   }else if(e.code==EXCEPTION){
    // EXCEPTION_DEBUG_INFO starts with EXCEPTION_RECORD.ExceptionCode. The loader's breakpoints (native and WOW64) are
    // ours to continue; every other exception goes back to the game, which handles it as without a debugger.
    uint exc=(uint)(e.u0.ToInt64()&0xffffffff);
    status=exc==0x80000003u||exc==0x4000001Fu?DBG_CONTINUE:DBG_EXCEPTION_NOT_HANDLED;
   }else if(e.code==EXIT_PROCESS){Log("game exited during start");return (int)e.u0.ToInt64();}
   ContinueDebugEvent(e.pid,e.tid,status);
  }
  {IntPtr hp=pi.hp;var t=new System.Threading.Thread(()=>{for(int i=0;i<60;i++){System.Threading.Thread.Sleep(2000);if(WaitForSingleObject(hp,0)==0)return;
    int n=GrenadeRule(hp);if(n>0){Log("grenade switch while throwing allowed ("+n+" script copies patched)");return;}}Log("grenade rule not found in 2 min");});
   t.IsBackground=true;t.Start();}
  WaitForSingleObject(pi.hp,0xFFFFFFFF);uint code;GetExitCodeProcess(pi.hp,out code);Log("game exited, code "+code);return (int)code;
 }
}
