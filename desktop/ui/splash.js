const q=new URLSearchParams(location.search);const status=document.getElementById('status');
status.textContent='Connecting to '+(q.get('host')||'play.aao285.gg')+'…';
document.getElementById('ver').textContent='v'+(q.get('version')||'');
window.aao&&aao.on('status',t=>{status.textContent=t;});
