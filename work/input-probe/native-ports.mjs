// Public UDP ports for native PC players (the original ArmyOps.exe), one set per game server on this machine.
// The engine always listens on its own 1716/1717/8777 inside the virtual network; the relay opens the public ports
// named in the publish "portMap" and forwards them (udp_relay.py). Two servers must never share a public port (Linux
// delivers a port's datagrams to the last socket bound: pl1 and pl2 both on 1716 sent Official #1's players to Coop #2,
// PC 4 Nov), so every server gets its own base inside the firewall's 1716-1730 / 8777-8790:
//   base = AAC_PUBLIC_PORT_BASE (even game port, 1716..1730), else ranked match server mmN -> 1718+2N, else 1716
//   game port = base, query port = base+1, 8777 -> 8777+(base-1716)/2 (or AAC_PUBLIC_EXTRA_PORT)
//   pl1 1716/1717/8777, mm1 1720/1721/8779 ... mm4 1726/1727/8782.
// 5 Nov 2026: UDP 1718/1719 (the H.323 ports) do not reach the VDS from players' networks (0 of 20 test datagrams,
// 1716 / 1728 20 of 20): no server uses them. pl2 (Coop) is on AAC_PUBLIC_PORT_BASE=1728, the Deathmatch test server
// on 1724; mm5 (1728) has no native ports (browser players only).
// 14 Nov 2026: the ES2 server (pl3) is on 1730 (1730/1731, query 8784); ufw opens 1716-1731 for it.
export const SERVER_PORTS=[1716,1717,8777];
export function nativePorts(env=process.env){
 const mm=Number((/^mm(\d{1,2})$/.exec(env.AAC_SERVER_ID||'')||[])[1]);
 if(!env.AAC_PUBLIC_PORT_BASE&&mm&&!(mm>=1&&mm<=4))return {ports:[]};  // mm5+ has no ports left (1728 = Coop): browser players only
 const base=Number(env.AAC_PUBLIC_PORT_BASE)||(mm?1718+2*mm:1716);
 if(!Number.isInteger(base)||base<1716||base>1730||base%2)return {ports:[],error:`AAC_PUBLIC_PORT_BASE ${base} is not an even port in 1716-1730`};
 if(base===1718)return {ports:[],error:'AAC_PUBLIC_PORT_BASE 1718: UDP 1718/1719 (H.323) are filtered on the way to the VDS'};
 const extra=Number(env.AAC_PUBLIC_EXTRA_PORT)||8777+(base-1716)/2;
 return {ports:SERVER_PORTS,portMap:{1716:base,1717:base+1,8777:extra}};
}
