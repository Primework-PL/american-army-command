const q=new URLSearchParams(location.search);const url=q.get('url')||'https://play.aao285.gg/';
document.getElementById('url').textContent=url;document.getElementById('error').textContent=q.get('error')||'';
document.getElementById('retry').onclick=()=>{location.href=url;};
