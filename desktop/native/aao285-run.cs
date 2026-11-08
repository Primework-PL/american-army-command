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
using System;using System.Linq;using System.IO;using System.Runtime.InteropServices;using System.Text;using System.Collections.Generic;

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
 // display modes (--modes) and the borderless window (--borderless), owner 6 Nov 2026 (OWNER-TASKS 33 / 34)
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct DEVMODE{[MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string dmDeviceName;public ushort dmSpecVersion,dmDriverVersion,dmSize,dmDriverExtra;public uint dmFields;public int dmPositionX,dmPositionY;public uint dmDisplayOrientation,dmDisplayFixedOutput;public short dmColor,dmDuplex,dmYResolution,dmTTOption,dmCollate;[MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string dmFormName;public ushort dmLogPixels;public uint dmBitsPerPel,dmPelsWidth,dmPelsHeight,dmDisplayFlags,dmDisplayFrequency,dmICMMethod,dmICMIntent,dmMediaType,dmDitherType,dmReserved1,dmReserved2,dmPanningWidth,dmPanningHeight;}
 [DllImport("user32",CharSet=CharSet.Unicode)] static extern bool EnumDisplaySettings(string dev,int mode,ref DEVMODE dm);
 delegate bool EnumWindowsProc(IntPtr h,IntPtr l);
 [DllImport("user32")] static extern bool EnumWindows(EnumWindowsProc cb,IntPtr l);
 [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
 [DllImport("user32",EntryPoint="GetWindowLongW")] static extern int GetWindowLong(IntPtr h,int i);
 [DllImport("user32",EntryPoint="SetWindowLongW")] static extern int SetWindowLong(IntPtr h,int i,int v);
 [DllImport("user32")] static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int hh,uint flags);
 [DllImport("user32")] static extern int GetSystemMetrics(int i);
 [DllImport("user32",SetLastError=true)] static extern bool AllowSetForegroundWindow(int pid);
 [DllImport("user32",SetLastError=true,CharSet=CharSet.Unicode)] static extern IntPtr CreateWindowEx(uint ex,string cls,string title,uint style,int x,int y,int w,int h,IntPtr parent,IntPtr menu,IntPtr inst,IntPtr param);
 [DllImport("user32")] static extern bool SetForegroundWindow(IntPtr h);
 [DllImport("user32")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32")] static extern bool DestroyWindow(IntPtr h);
 const int GWL_STYLE=-16,GWL_EXSTYLE=-20,WS_CAPTION=0x00C00000,WS_THICKFRAME=0x00040000,WS_MINIMIZEBOX=0x00020000,WS_MAXIMIZEBOX=0x00010000,WS_SYSMENU=0x00080000,WS_EX_DLGMODALFRAME=0x0001,WS_EX_CLIENTEDGE=0x0200,WS_EX_STATICEDGE=0x00020000;
 const uint SWP_FRAMECHANGED=0x0020,SWP_SHOWWINDOW=0x0040,SWP_NOZORDER=0x0004;
 // "WxH@Hz" for every mode the primary display offers, one per line (the launcher's Hz / resolution pickers)
 static int PrintModes(){var seen=new HashSet<string>();var dm=new DEVMODE();dm.dmSize=(ushort)Marshal.SizeOf(typeof(DEVMODE));
  for(int i=0;EnumDisplaySettings(null,i,ref dm);i++){if(dm.dmBitsPerPel<32||dm.dmPelsWidth<640)continue;string k=dm.dmPelsWidth+"x"+dm.dmPelsHeight+"@"+dm.dmDisplayFrequency;if(seen.Add(k))Console.WriteLine(k);}
  dm=new DEVMODE();dm.dmSize=(ushort)Marshal.SizeOf(typeof(DEVMODE));if(EnumDisplaySettings(null,-1,ref dm))Console.WriteLine("current "+dm.dmPelsWidth+"x"+dm.dmPelsHeight+"@"+dm.dmDisplayFrequency);return 0;}
 // The game's window without its frame, covering the screen (a window, so no exclusive mode: minimizing and alt-tab do
 // not reset the D3D device, resolution changes in the game only resize the window). Re-applied when the game makes a
 // new window (its Settings recreate the viewport).
 static IntPtr GameWindow(uint pid){IntPtr found=IntPtr.Zero;EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p!=pid||!IsWindowVisible(h))return true;var sb=new StringBuilder(128);GetWindowText(h,sb,128);if(sb.ToString().IndexOf("America",StringComparison.OrdinalIgnoreCase)<0)return true;found=h;return false;},IntPtr.Zero);return found;}
 static void Borderless(IntPtr hp,uint pid){int sw=GetSystemMetrics(0),sh=GetSystemMetrics(1);int done=0;
  while(WaitForSingleObject(hp,0)!=0){System.Threading.Thread.Sleep(done==0?500:2000);IntPtr h=GameWindow(pid);if(h==IntPtr.Zero)continue;
   int st=GetWindowLong(h,GWL_STYLE);if((st&WS_CAPTION)==0&&(st&WS_THICKFRAME)==0)continue;
   SetWindowLong(h,GWL_STYLE,st&~(WS_CAPTION|WS_THICKFRAME|WS_MINIMIZEBOX|WS_MAXIMIZEBOX|WS_SYSMENU));
   SetWindowLong(h,GWL_EXSTYLE,GetWindowLong(h,GWL_EXSTYLE)&~(WS_EX_DLGMODALFRAME|WS_EX_CLIENTEDGE|WS_EX_STATICEDGE));
   SetWindowPos(h,IntPtr.Zero,0,0,sw,sh,SWP_FRAMECHANGED|SWP_SHOWWINDOW|SWP_NOZORDER);done++;Log("borderless window "+sw+"x"+sh+(done>1?" (again)":""));}}
 [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
 [DllImport("user32")] static extern short GetAsyncKeyState(int vk);
 [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr h,uint ms);
 [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr h,out uint c);
 [DllImport("kernel32",SetLastError=true)] static extern bool VirtualProtectEx(IntPtr h,IntPtr a,UIntPtr n,uint prot,out uint old);

 static void Log(string s){Console.WriteLine(DateTime.Now.ToString("HH:mm:ss.fff")+" "+s);}
 // Test switch (6 Nov 2026, weapon not usable after a spawn on the original game only): AAO285_HELPER_OFF=delay,busytime,busy
 // turns single patches off (delay = 0.2 s action delay, busytime = next-allowed-action time kept at 0, busy = the
 // grenade refusals), e.g. `setx AAO285_HELPER_OFF delay,busytime` on Windows, then restart the app.
 static readonly string HELPER_OFF=(Environment.GetEnvironmentVariable("AAO285_HELPER_OFF")??"").ToLowerInvariant();
 static bool Off(string what){foreach(var p in HELPER_OFF.Split(',',';',' '))if(p.Trim()==what){return true;}return false;}

 // Fast grenade draw (owner, 4 Nov, as in 2.5): Engine.dll UInput::ExecInputCommands holds back altswapshoulder /
 // crawling / crouching / Grenade* / Binoculars / FixJam (and jump) for 0.2 s after each of them ("You are still busy
 // initiating the last action"). The 0.2 is one double in Engine.dll's .rdata (RVA 0x3bb738, used once); it becomes 0
 // in the game's memory when Engine.dll loads. Only when it holds the expected 0.2 (same Engine.dll); no file changes.
 const uint ACTION_DELAY_RVA=0x3bb738,BUSY_TIME_RVA=0x53f38c;static long engineBase;
 static void FastActions(IntPtr h,long engine){
  var a=new IntPtr(engine+ACTION_DELAY_RVA);var b=new byte[8];IntPtr n;
  if(!ReadProcessMemory(h,a,b,8,out n)||BitConverter.ToDouble(b,0)!=0.2){Log("action delay not patched: unexpected value");return;}
  uint old;if(!VirtualProtectEx(h,a,new UIntPtr(8),0x04,out old)){Log("action delay: protect failed "+Marshal.GetLastWin32Error());return;}
  bool ok=WriteProcessMemory(h,a,BitConverter.GetBytes(0.0),8,out n);uint tmp;VirtualProtectEx(h,a,new UIntPtr(8),old,out tmp);
  Log(ok?"action delay 0.2 s -> 0 (fast grenade draw)":"action delay write failed "+Marshal.GetLastWin32Error());}

 // No "busy" refusals (owner, 4-5 Nov): AGP.HumanController.Grenade / CanSwapHands / CanSwapAltShoulder answer a key
 // with ClientMessage("<text>") and return. Each block in the loaded script bytecode is [08 <name:4> 28 "<text>" 00 16 15
 // 1c|20] (ClientMessage(text); return / return false); every byte becomes AA's EX_Nothing (0x1c), a no-op statement (same
 // texts as test-core.mjs BUSY_TEXTS; ladder / parachute / binoculars / fire-while-sprinting stay). AGP.u loads after the helper detaches, so a thread searches the game's
 // private read/write memory every 2 s (up to 2 min) and patches each exact match.
 [StructLayout(LayoutKind.Sequential)] struct MBI{public IntPtr BaseAddress,AllocationBase;public uint AllocationProtect,a1;public IntPtr RegionSize;public uint State,Protect,Type,a2;}
 [DllImport("kernel32",SetLastError=true)] static extern UIntPtr VirtualQueryEx(IntPtr h,IntPtr a,out MBI m,UIntPtr n);
 // Grenade refusals only (6 Nov 2026): this search is not limited to the grenade functions like the browser's
 // (test-core grenadeRule: Grenade / CanSwapHands / CanSwapAltShoulder), so the weapon-change refusals ("cannot change
 // weapons while you are busy", "while sprinting", "adjusting your position") were also removed from the normal weapon
 // switch: after a spawn the weapon stayed "readying" for ever ("You cannot sprint while readying your weapon", owner).
 static readonly byte[][] BUSY_TEXTS=new string[]{"You haven't finished throwing the last grenade.","Your weapon is busy and you cannot select a grenade yet.","You are busy reloading and cannot select a grenade yet."}.Select(t=>Encoding.ASCII.GetBytes(t)).ToArray();
 static int GrenadeRule(IntPtr h){int patched=0;long a=0x10000;MBI m;var buf=new byte[1<<20];int tl=BUSY_TEXTS.Max(t=>t.Length);
  while(a<0x100000000L&&VirtualQueryEx(h,new IntPtr(a),out m,new UIntPtr((uint)Marshal.SizeOf(typeof(MBI)))).ToUInt64()!=0){
   long b=m.BaseAddress.ToInt64(),size=m.RegionSize.ToInt64();if(size<=0)break;
   if(m.State==0x1000&&m.Type==0x20000&&(m.Protect==0x04||m.Protect==0x40))
    for(long o=0;o<size;o+=buf.Length-(tl+16)){int len=(int)Math.Min(buf.Length,size-o);IntPtr got;if(len<=tl+16||!ReadProcessMemory(h,new IntPtr(b+o),buf,len,out got))break;int n=(int)got.ToInt64();
     for(int i=6;i+4<n;i++){if(buf[i]!=(byte)'Y'||buf[i-1]!=0x28||buf[i-6]!=0x08)continue;int e=-1;
      foreach(var T in BUSY_TEXTS){if(i+T.Length+4>n)continue;bool ok=true;for(int k=1;k<T.Length;k++)if(buf[i+k]!=T[k]){ok=false;break;}if(ok){e=i+T.Length;break;}}
      if(e<0||buf[e]!=0||buf[e+1]!=0x16||buf[e+2]!=0x15||(buf[e+3]!=0x1c&&buf[e+3]!=0x20))continue;
      var fill=new byte[e+4-(i-6)];for(int k=0;k<fill.Length;k++)fill[k]=0x1c;IntPtr w;if(WriteProcessMemory(h,new IntPtr(b+o+i-6),fill,fill.Length,out w))patched++;}
     if(len<buf.Length)break;}
   a=b+size;}
  return patched;}


 // Free-for-all (owner, 5 Nov 2026: on Deathmatch everyone sees everyone else as the enemy model): Engine.
 // PlayerReplicationInfo.IsFriend (184 bytes) ends with "if (Team == None || otherTeam == None) return Other == self;
 // return Team == otherTeam;" at 0x9f / 0xa8. The 9 bytes of "return Other == self" are copied over "return Team ==
 // otherTeam", so only the player himself is a friend (AGP_Character.SetSkinsAndMeshes picks the OpFor mesh for everyone
 // else). Same patch as test-core.mjs ffaFriends in the browser. Signature (to check the function before patching) from
 // tools/aao285-ucc `sig Engine PlayerReplicationInfo IsFriend`: '?' bytes are 4-byte operands, different per process.
 const string FRIEND_HEX="0a2100827700e05301022916131000110118b3a4000600043401e8f901021615230a5b00827700e05301022916130700340110aaa300160a59009a111100e05301020500040170c4a20005000401c87fb2001e161523065b0015200a8700827200a857050229161309007700e05301022916160e00a85705021100e05301020500040170c4a2000aa80084720170c4a20029161309007200a8570502291616157200e0530102141615720170c4a20000a857050216151c22";
 const string FRIEND_MASK="xxxxxx????xxxxxxx????xxxxx????xxxxxxxxx????xxxxxxx????xxxxxxxx????xxxx????xxxx????xxxxxxxxxxxxxxx????xxxxxxx????xxxxx????xx????xxxx????xxxxxx????xxxxxxx????xxxxxx????xxxxx????x????xxxx";

 // The live UFunction PlayerReplicationInfo.IsFriend, found through Core.dll's object list (GObjObjects, FName::Names;
 // UObject Outer +0x1c, Name +0x24, Class +0x28, UStruct Script data +0x58 / length +0x5c, as the browser runtime uses
 // them). A raw memory search also matched copies in the package loader's buffers: patching one of those gave
 // "Critical: Bad expr token 4c ... UProperty::Serialize" on joining (5 Nov). The function's bytes are checked against
 // FRIEND_HEX / FRIEND_MASK before the 9-byte copy.
 static int FriendRuleObj(IntPtr h,long core,uint rvaObjs,uint rvaNames){
  Func<long,int,byte[]> rd=(a,n)=>{var b=new byte[n];IntPtr got;return ReadProcessMemory(h,new IntPtr(a),b,n,out got)&&got.ToInt64()==n?b:null;};
  var nt=rd(core+rvaNames,8);var ot=rd(core+rvaObjs,8);if(nt==null||ot==null)return -1;
  uint nData=BitConverter.ToUInt32(nt,0),nNum=BitConverter.ToUInt32(nt,4),oData=BitConverter.ToUInt32(ot,0),oNum=BitConverter.ToUInt32(ot,4);
  if(nNum==0||nNum>2000000||oNum==0||oNum>4000000)return -1;
  var names=rd(nData,(int)nNum*4);var objs=rd(oData,(int)oNum*4);if(names==null||objs==null)return -1;
  Func<string,int> nameIdx=w=>{byte[] want=Encoding.Unicode.GetBytes(w+"\0");for(int i=0;i<nNum;i++){uint e=BitConverter.ToUInt32(names,i*4);if(e==0)continue;var t=rd(e+12,want.Length);
    if(t!=null){bool ok=true;for(int k=0;k<want.Length&&ok;k++)if(t[k]!=want[k])ok=false;if(ok)return i;}}return -1;};
  int nIs=nameIdx("IsFriend"),nPri=nameIdx("PlayerReplicationInfo"),nFn=nameIdx("Function");if(nIs<0||nPri<0||nFn<0)return -1;
  int nRadar=nameIdx("HUDRadar"),nCompass=nameIdx("UIHUDCompass"),nDT=nameIdx("DrawTeam"),nDTN=nameIdx("DrawTeamNames");
  var RADAR=new[]{new{nameIdx=nDT,outerIdx=nRadar,len=593,end=0x14,head=(byte)0x0e,label="HUDRadar.DrawTeam"},new{nameIdx=nDTN,outerIdx=nRadar,len=291,end=0x14,head=(byte)0x0e,label="HUDRadar.DrawTeamNames"},new{nameIdx=nDT,outerIdx=nCompass,len=276,end=0x0b,head=(byte)0x0a,label="UIHUDCompass.DrawTeam"}};
  int nDraw=nameIdx("Draw"),nDrawPlayer=nameIdx("DrawPlayer");
  var EDITS=new[]{new{nameIdx=nDraw,len=605,at=0xf1,size=21,label="HUDRadar.Draw: you are the squad leader"},new{nameIdx=nDrawPlayer,len=5115,at=0x2ad,size=38,label="HUDRadar.DrawPlayer: no dead icon"}};
  byte[] sig=new byte[FRIEND_HEX.Length/2];for(int i=0;i<sig.Length;i++)sig[i]=Convert.ToByte(FRIEND_HEX.Substring(i*2,2),16);
  int patched=0;
  for(int i=0;i<oNum;i++){uint o=BitConverter.ToUInt32(objs,i*4);if(o==0)continue;var hd=rd(o,0x60);if(hd==null)continue;
   int nm=BitConverter.ToInt32(hd,0x24);
   // radar (owner, 5 Nov: on Deathmatch the minimap shows only yourself): HUDRadar.DrawTeam / DrawTeamNames and
   // UIHUDCompass.DrawTeam draw the team mates; each function's first statement -> return + EX_Nothing (same as
   // test-core.mjs ffaRadar), so only your own dot (HUDRadar.Draw) stays
   foreach(var R in RADAR){if(nm!=R.nameIdx||R.nameIdx<0)continue;uint ro=BitConverter.ToUInt32(hd,0x1c),rc=BitConverter.ToUInt32(hd,0x28);var roh=ro!=0?rd(ro,0x28):null;var rch=rc!=0?rd(rc,0x28):null;
    if(roh==null||rch==null||BitConverter.ToInt32(roh,0x24)!=R.outerIdx||BitConverter.ToInt32(rch,0x24)!=nFn||BitConverter.ToInt32(hd,0x5c)!=R.len)continue;
    uint rdat=BitConverter.ToUInt32(hd,0x58);var rb=rd(rdat,R.end);if(rb==null)continue;bool pd=rb[0]==0x15;for(int k=1;k<R.end&&pd;k++)if(rb[k]!=0x1c)pd=false;if(pd||rb[0]!=R.head)continue;
    var rr=new byte[R.end];rr[0]=0x15;for(int k=1;k<R.end;k++)rr[k]=0x1c;IntPtr rw;if(WriteProcessMemory(h,new IntPtr(rdat),rr,R.end,out rw)){patched++;Log("free-for-all: radar "+R.label+" shows only you");}}
   // your own radar icon (owner, 6 Nov): always the squad leader's (captain) icon, never the dead one after a death (same
   // as test-core.mjs ffaRadar EDITS): HUDRadar.Draw 0xf1 "MySQLPRI = myPRI.GetSquadLeader()" -> "MySQLPRI = myPRI" +
   // EX_Nothing; HUDRadar.DrawPlayer 0x2ad "if (PRI.bDead || PRI.bOutOfLives) {dead icon}" -> "goto 0x3aa" + EX_Nothing
   foreach(var E in EDITS){if(nm!=E.nameIdx||E.nameIdx<0)continue;uint eo=BitConverter.ToUInt32(hd,0x1c),ec=BitConverter.ToUInt32(hd,0x28);var eoh=eo!=0?rd(eo,0x28):null;var ech=ec!=0?rd(ec,0x28):null;
    if(eoh==null||ech==null||BitConverter.ToInt32(eoh,0x24)!=nRadar||BitConverter.ToInt32(ech,0x24)!=nFn||BitConverter.ToInt32(hd,0x5c)!=E.len)continue;
    uint edat=BitConverter.ToUInt32(hd,0x58);var eb=rd(edat+E.at,E.size);if(eb==null)continue;byte[] rep2=null;
    if(E.at==0xf1&&eb[0]==0x0e&&eb[1]==0x01&&eb[6]==0x11&&eb[7]==0x01){rep2=new byte[E.size];rep2[0]=0x0e;Array.Copy(eb,1,rep2,1,5);Array.Copy(eb,7,rep2,6,5);for(int k=11;k<E.size;k++)rep2[k]=0x1c;}
    else if(E.at==0x2ad&&eb[0]==0x0a&&eb[1]==0xaa&&eb[2]==0x03){rep2=new byte[E.size];rep2[0]=0x06;rep2[1]=0xaa;rep2[2]=0x03;for(int k=3;k<E.size;k++)rep2[k]=0x1c;}
    if(rep2==null)continue;IntPtr ew;if(WriteProcessMemory(h,new IntPtr(edat+E.at),rep2,E.size,out ew)){patched++;Log("free-for-all: radar "+E.label);}}
   if(nm!=nIs)continue;uint outer=BitConverter.ToUInt32(hd,0x1c),cls=BitConverter.ToUInt32(hd,0x28);
   var oh=outer!=0?rd(outer,0x28):null;var ch=cls!=0?rd(cls,0x28):null;if(oh==null||ch==null)continue;
   if(BitConverter.ToInt32(oh,0x24)!=nPri||BitConverter.ToInt32(ch,0x24)!=nFn)continue;
   uint data=BitConverter.ToUInt32(hd,0x58);int len=BitConverter.ToInt32(hd,0x5c);if(len!=sig.Length)continue;var code=rd(data,len);if(code==null)continue;
   bool same=true;for(int k=0;k<len&&same;k++)if(FRIEND_MASK[k]=='x'&&code[k]!=sig[k])same=false;
   bool done=true;for(int k=0;k<9;k++)if(code[0xa8+k]!=code[0x9f+k])done=false;for(int k=9;k<13;k++)if(code[0xa8+k]!=0x1c)done=false;
   if(done)continue;if(!same||code[0x9f]!=0x15||code[0xa8]!=0x15){Log("free-for-all: IsFriend differs, not changed");continue;}
   // the old statement is 13 bytes (0xa8-0xb4): 9 copied + 4 EX_Nothing (0x1c), so every byte stays a valid token for
   // the engine's script serializer (garbage collection / loading walk the whole bytecode; leftovers = "Bad expr token")
   var rep=new byte[13];Array.Copy(code,0x9f,rep,0,9);for(int k=9;k<13;k++)rep[k]=0x1c;IntPtr w;if(WriteProcessMemory(h,new IntPtr(data+0xa8),rep,13,out w))patched++;}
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

 // --mic-level (owner, 8 Nov 2026: a level bar under your own name in the radio card): the app writes "L <0-100>" lines
 // on stdin while you talk; the value goes into AAOVoiceHud.MicLevel of the running game. The object is found through
 // GObjObjects (class named AAOVoiceHud), the field by the two marker ints declared right before it (MicMagicA / B);
 // before every write the markers are read again, so a freed object is never written.
 const int MIC_A=0x4D49434C,MIC_B=0x35414F41;
 static List<long> FindMicLevel(IntPtr h,long core,uint rvaObjs,uint rvaNames){var found=new List<long>();
  Func<long,int,byte[]> rd=(a,n)=>{var b=new byte[n];IntPtr got;return ReadProcessMemory(h,new IntPtr(a),b,n,out got)&&got.ToInt64()==n?b:null;};
  var nt=rd(core+rvaNames,8);var ot=rd(core+rvaObjs,8);if(nt==null||ot==null)return found;
  uint nData=BitConverter.ToUInt32(nt,0),nNum=BitConverter.ToUInt32(nt,4),oData=BitConverter.ToUInt32(ot,0),oNum=BitConverter.ToUInt32(ot,4);
  if(nNum==0||nNum>2000000||oNum==0||oNum>4000000)return found;
  var names=rd(nData,(int)nNum*4);var objs=rd(oData,(int)oNum*4);if(names==null||objs==null)return found;
  byte[] want=Encoding.Unicode.GetBytes("AAOVoiceHud\0");int idx=-1;
  for(int i=0;i<nNum&&idx<0;i++){uint e=BitConverter.ToUInt32(names,i*4);if(e==0)continue;var t=rd(e+12,want.Length);if(t==null)continue;bool ok=true;for(int k=0;k<want.Length&&ok;k++)if(t[k]!=want[k])ok=false;if(ok)idx=i;}
  if(idx<0)return found;
  var classes=new HashSet<uint>();var heads=new Dictionary<uint,uint>();
  for(int i=0;i<oNum;i++){uint o=BitConverter.ToUInt32(objs,i*4);if(o==0)continue;var hd=rd(o,0x2c);if(hd==null)continue;
   if(BitConverter.ToInt32(hd,0x24)==idx)classes.Add(o);heads[o]=BitConverter.ToUInt32(hd,0x28);}
  foreach(var kv in heads){if(!classes.Contains(kv.Value))continue;var body=rd(kv.Key,0x800);if(body==null)continue;
   for(int k=0x2c;k+12<=body.Length;k+=4)if(BitConverter.ToInt32(body,k)==MIC_A&&BitConverter.ToInt32(body,k+4)==MIC_B){found.Add(kv.Key+k+8);break;}}
  return found;}
 static void MicLevelLoop(IntPtr h,long core,uint rvaObjs,uint rvaNames){
  int level=0,shown=-1;var targets=new List<long>();DateTime nextScan=DateTime.MinValue;
  var reader=new System.Threading.Thread(()=>{try{string line;while((line=Console.In.ReadLine())!=null){int v;if(line.StartsWith("L ")&&int.TryParse(line.Substring(2),out v))System.Threading.Volatile.Write(ref level,Math.Max(0,Math.Min(100,v)));}}catch{}
   System.Threading.Volatile.Write(ref level,0);});reader.IsBackground=true;reader.Start();
  var chk=new byte[8];IntPtr n;
  while(WaitForSingleObject(h,20)!=0){int v=System.Threading.Volatile.Read(ref level);if(v==shown&&targets.Count>0)continue;
   targets.RemoveAll(a=>!(ReadProcessMemory(h,new IntPtr(a-8),chk,8,out n)&&BitConverter.ToInt32(chk,0)==MIC_A&&BitConverter.ToInt32(chk,4)==MIC_B));
   if(targets.Count==0){if(DateTime.Now<nextScan)continue;nextScan=DateTime.Now.AddSeconds(4);try{targets=FindMicLevel(h,core,rvaObjs,rvaNames);}catch{targets=new List<long>();}
    if(targets.Count>0)Log("mic level: radio card found ("+targets.Count+")");else continue;}
   foreach(var a in targets)WriteProcessMemory(h,new IntPtr(a),BitConverter.GetBytes(v),4,out n);shown=v;}}

 static int Main(string[] args){
  if(args.Length==1&&args[0]=="--modes")return PrintModes();
  if(args.Length<1||!File.Exists(Path.Combine(args[0],"ArmyOps.exe"))){Console.Error.WriteLine("usage: aao285-run.exe <System folder> [--ffa] [--borderless] [--ptt <vk>] [--mic-level] [ArmyOps.exe arguments]  |  aao285-run.exe --modes");return 2;}
  string sys=Path.GetFullPath(args[0]);string exe=Path.Combine(sys,"ArmyOps.exe");
  // --ffa (the desktop app adds it for Deathmatch / FFA servers): every other player is an enemy on this client
  // --borderless (launcher display mode "Borderless"): the game's window without a frame over the whole screen
  // --ptt <virtual key> (team voice push-to-talk, owner 8 Nov 2026): prints "PTT 1" / "PTT 0" when that ONE key goes down /
  // up while the game window is in front; the app opens the microphone of the launcher page (voice.mjs). Polled with
  // GetAsyncKeyState every 15 ms: no keyboard hook, no other key is ever read, nothing is read while another window is active.
  var rest=new List<string>();bool ffa=false,borderless=false,micLevel=false;int pttVk=0;for(int i=1;i<args.Length;i++){if(args[i]=="--ffa"){ffa=true;continue;}if(args[i]=="--borderless"){borderless=true;continue;}if(args[i]=="--mic-level"){micLevel=true;continue;}
   if(args[i]=="--ptt"&&i+1<args.Length){int v;if(int.TryParse(args[i+1],out v)&&v>0&&v<256)pttVk=v;i++;continue;}rest.Add(args[i]);}
  uint rvaReset=ExportRva(Path.Combine(sys,"Core.dll"),"?G_AGPResetFlagsMask@@3KA"),rvaFlags=ExportRva(Path.Combine(sys,"Core.dll"),"?G_AGPFlags@@3KA"),rvaFlags4=ExportRva(Path.Combine(sys,"Core.dll"),"?G_AGPFlags4@@3KA");
  uint rvaAuto=ExportRva(Path.Combine(sys,"Core.dll"),"?G_AGP_UserHasAutoLoggedInOnce@@3KA");
  bool autoLogged=Environment.GetEnvironmentVariable("AAO285_AUTOLOGGED")=="1";
  var cmd=new StringBuilder("\""+exe+"\""+(rest.Count>0?" "+string.Join(" ",rest):""));
  var si=new STARTUPINFO();si.cb=Marshal.SizeOf(typeof(STARTUPINFO));PI pi;
  // The game opens its viewport full screen only if it can bring its window to the foreground ("Couldn't bring window to
  // foreground" -> "Enter SetRes ... Fullscreen 0": a window although StartupFullscreen=True, 6 Nov 2026). Windows gives
  // that right to a process started BY the foreground process: this helper (a child of the app the player clicked in)
  // first becomes the foreground process with a 1x1 window of its own, then starts the game, and removes the window once
  // the game's own window is up.
  // (a 1x1 tool window off screen; this thread pumps no messages, so it is simply left alone - nothing shows)
  IntPtr fg=CreateWindowEx(0x00000080,"STATIC","AAO285",0x80000000|0x10000000,-10,-10,1,1,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero);
  bool fgOk=fg!=IntPtr.Zero&&SetForegroundWindow(fg)&&GetForegroundWindow()==fg;
  if(!CreateProcess(exe,cmd,IntPtr.Zero,IntPtr.Zero,false,DEBUG_ONLY_THIS_PROCESS,IntPtr.Zero,sys,ref si,out pi)){Console.Error.WriteLine("start failed, error "+Marshal.GetLastWin32Error());return 3;}
  Log("started ArmyOps.exe pid "+pi.pid+": "+cmd);
  Log("foreground for the game: helper window "+(fgOk?"in front":"not in front")+", AllowSetForegroundWindow "+(AllowSetForegroundWindow(pi.pid)?"ok":"refused"));  DebugSetProcessKillOnExit(false);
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
    if(name=="engine.dll"){if(Off("delay"))Log("action delay patch OFF (AAO285_HELPER_OFF)");else FastActions(pi.hp,baseAddr.ToInt64());engineBase=baseAddr.ToInt64();}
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
  {IntPtr hp=pi.hp;var t=new System.Threading.Thread(()=>{if(Off("busy")){Log("busy refusals patch OFF (AAO285_HELPER_OFF)");return;}for(int i=0;i<60;i++){System.Threading.Thread.Sleep(2000);if(WaitForSingleObject(hp,0)==0)return;
    int n=GrenadeRule(hp);if(n>0){Log("busy refusals removed ("+n+" script blocks patched)");return;}}Log("busy refusals not found in 2 min");});
   t.IsBackground=true;t.Start();
   if(pttVk>0){uint pidP=(uint)pi.pid;int vk=pttVk;var tp=new System.Threading.Thread(()=>{bool was=false;
     while(WaitForSingleObject(hp,15)!=0){uint fp=0;IntPtr fw=GetForegroundWindow();if(fw!=IntPtr.Zero)GetWindowThreadProcessId(fw,out fp);
      bool on=fp==pidP&&(GetAsyncKeyState(vk)&0x8000)!=0;if(on!=was){was=on;Console.WriteLine(on?"PTT 1":"PTT 0");}}
     if(was)Console.WriteLine("PTT 0");});tp.IsBackground=true;tp.Start();Log("push-to-talk key 0x"+vk.ToString("x2"));}
   if(micLevel){long coreM=core;uint ro=ExportRva(Path.Combine(sys,"Core.dll"),"?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A"),rn=ExportRva(Path.Combine(sys,"Core.dll"),"?Names@FName@@0V?$TArray@PAUFNameEntry@@@@A");
    var tm=new System.Threading.Thread(()=>MicLevelLoop(hp,coreM,ro,rn));tm.IsBackground=true;tm.Start();}
   if(borderless){uint pidB=(uint)pi.pid;var tb=new System.Threading.Thread(()=>Borderless(hp,pidB));tb.IsBackground=true;tb.Start();}
   // Only once the server's map is up (ArmyOps.log "Bringing Level <map>.myLevel up for play", not Entry): patched 2 s
   // after the start, while the packages were still loading, the write hit code that moved -> "Critical: Bad expr token
   // 4c" on joining (5 Nov). Checked again every 5 s (a map change, a copy made later), each copy patched once.
   if(ffa){string logf=Path.Combine(sys,"ArmyOps.log");long coreB=core;uint rvaObjs=ExportRva(Path.Combine(sys,"Core.dll"),"?GObjObjects@UObject@@0V?$TArray@PAVUObject@@@@A"),rvaNames=ExportRva(Path.Combine(sys,"Core.dll"),"?Names@FName@@0V?$TArray@PAUFNameEntry@@@@A");var t3=new System.Threading.Thread(()=>{bool up=false;int total=0;
     while(WaitForSingleObject(hp,0)!=0){System.Threading.Thread.Sleep(up?5000:1000);
      if(!up){try{using(var fs=new FileStream(logf,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete))using(var r=new StreamReader(fs,Encoding.Default)){string logText=r.ReadToEnd();
        foreach(System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(logText,@"Bringing Level (\w+)\.myLevel up for play"))if(!m.Groups[1].Value.Equals("Entry",StringComparison.OrdinalIgnoreCase))up=true;}}catch{}
       if(!up)continue;System.Threading.Thread.Sleep(3000);}
      int n=FriendRuleObj(hp,coreB,rvaObjs,rvaNames);if(n>0){total+=n;Log("free-for-all: deathmatch patches applied ("+n+")");}}});
    t3.IsBackground=true;t3.Start();}
   // "You are still busy initiating the last action": Engine.dll UInput::ExecInputCommands refuses while Level.TimeSeconds
   // is below a float global (RVA 0x53f38c, next allowed time). With the delay at 0 that only happens after a map change
   // (old map's time > new map's); kept at 0 every 100 ms while the game runs.
   long eb=Off("busytime")?0:engineBase;if(Off("busytime"))Log("busy time patch OFF (AAO285_HELPER_OFF)");if(eb!=0){var t2=new System.Threading.Thread(()=>{var a=new IntPtr(eb+BUSY_TIME_RVA);var z=new byte[4];var cur=new byte[4];IntPtr n;
     while(WaitForSingleObject(hp,100)!=0){if(ReadProcessMemory(hp,a,cur,4,out n)&&BitConverter.ToSingle(cur,0)!=0)WriteProcessMemory(hp,a,z,4,out n);}});
    t2.IsBackground=true;t2.Start();Log("busy time kept at 0");}}
  WaitForSingleObject(pi.hp,0xFFFFFFFF);uint code;GetExitCodeProcess(pi.hp,out code);Log("game exited, code "+code);return (int)code;
 }
}
