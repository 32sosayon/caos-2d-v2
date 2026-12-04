/* Recorrido táctico original. Lógica independiente del DOM para pruebas. */
(function (root, factory) {
  const logic = factory();
  if (typeof module === 'object' && module.exports) module.exports = logic;
  else root.RescateCenital = logic;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const GRID = [
    '#############',
    '#S.W..~...M.#',
    '#.##..~.#...#',
    '#...WB~.#...#',
    '#.##..~.##..#',
    '#.....~...E.#',
    '#############',
  ];
  const DIR = {up:[0,-1], down:[0,1],left:[-1,0],right:[1,0]};
  const DRONE = [[8,1],[9,1],[10,1],[11,1],[11,2],[11,3],[11,4],[11,5],[10,5],[9,5],[8,5],[7,5],[7,4],[7,3],[7,2],[7,1]];
  const at = (x,y) => GRID[y]?.[x] || '#';
  const coord = (x,y) => x+','+y;
  const droneAt = turn => DRONE[(turn+6)%DRONE.length];
  const create = () => ({x:1,y:1,wood:0,metal:0,bridge:false,turn:0,energy:42,taken:[],status:'active',message:'Reúne 2 maderas, craftea el puente y rescata el repuesto.'});
  function act(s, move) {
    if (s.status !== 'active' || (!DIR[move] && move !== 'craft' && move !== 'wait')) return s;
    let p = {...s, turn:s.turn+1, energy:s.energy-1, message:''};
    if (move==='craft') {
      if (at(s.x,s.y)!=='B') return {...s,message:'Sólo puedes construir en el banco (B).'};
      if (s.bridge || s.wood<2) return {...s,message:s.bridge?'El puente ya está listo.':'Te faltan dos maderas para craftear.'};
      p.bridge=true; p.wood-=2; p.message='Puente instalado junto al banco. Cruza al este.';
    } else if (move!=='wait') {
      const [dx,dy]=DIR[move], nx=s.x+dx,ny=s.y+dy, tile=at(nx,ny);
      if (tile==='#' || (tile==='~' && !(s.bridge&&nx===6&&ny===3))) return {...s,message:tile==='~'?'Canal: construye el puente en el banco.':'Paso bloqueado.'};
      p.x=nx;p.y=ny;
      const key=coord(nx,ny);
      if (!s.taken.includes(key) && tile==='W') {p.taken=[...s.taken,key];p.wood++;p.message='Madera recogida.';}
      if (!s.taken.includes(key) && tile==='M') {p.taken=[...s.taken,key];p.metal++;p.message='Repuesto rescatado. Llévalo a la salida.';}
      if (tile==='E' && p.metal) {p.status='win'; p.message='¡Rescate completo con '+Math.max(0,p.energy)+' de batería!';return p;}
      if (tile==='E') p.message='Falta el repuesto de cobre.';
    }
    const [rx,ry]=droneAt(p.turn);
    if (p.x===rx && p.y===ry) {p.energy-=4;p.message='Te detectó el dron: −4 de batería. Puedes esperar un turno.';}
    if (p.energy<=0) {p.energy=0;p.status='lost';p.message='Sin batería. Reinicia para buscar una ruta mejor.';}
    if (!p.message) p.message=move==='wait'?'Esperaste un turno.':'Ruta en curso.';
    return p;
  }
  return {GRID,DIR,droneAt,create,act};
});

(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const board=document.getElementById('mapa'), ui=document.getElementById('marcador'), text=document.getElementById('aviso');
  if(!board||!ui||!text)return;
  const L=globalThis.RescateCenital, c=board.getContext('2d');
  const tile=42, ox=13,oy=13;
  let s=L.create(), best=null;
  try {const value=localStorage.getItem('rescate-cenital-record'); best=value===null?null:Number(value);}catch(_){}
  function render() {
    const [dx,dy]=L.droneAt(s.turn);
    c.fillStyle='#171f2a';c.fillRect(0,0,board.width,board.height);
    L.GRID.forEach((row,y)=>[...row].forEach((key,x)=>{
      const px=ox+x*tile,py=oy+y*tile;
      const water=key==='~' && !(s.bridge && x===6 && y===3);
      c.fillStyle=key==='#'?'#344355':water?'#224b6a':(key==='~')?'#8f674b':'#222c37';
      c.fillRect(px+1,py+1,tile-2,tile-2);
      if(water){c.strokeStyle='#508198';c.beginPath();c.moveTo(px+4,py+19);c.lineTo(px+36,py+12);c.moveTo(px+6,py+30);c.lineTo(px+37,py+23);c.stroke();}
      if(!s.taken.includes(x+','+y)&&'WMBE'.includes(key)){
        c.fillStyle={W:'#f0ad5c',M:'#f07867',B:'#a6d28b',E:'#83ccff'}[key];
        c.fillRect(px+10,py+10,22,22);
        c.textAlign='center';c.font='bold 14px system-ui';c.fillStyle='#111821';c.fillText(key,px+21,py+26);
      }
      if(x===dx&&y===dy){c.fillStyle='rgba(241,103,95,.3)';c.fillRect(px+4,py+4,34,34);c.fillStyle='#f07867';c.beginPath();c.moveTo(px+21,py+7);c.lineTo(px+34,py+26);c.lineTo(px+8,py+26);c.fill();}
      if(x===s.x&&y===s.y){c.fillStyle='#fff2d6';c.fillRect(px+13,py+13,16,16);c.fillStyle='#77ddca';c.fillRect(px+16,py+16,10,10);}
    }));
    ui.textContent='Batería '+s.energy+' · Madera '+s.wood+'/2 · Repuesto '+s.metal+'/1 · Turno '+s.turn+(Number.isFinite(best)?' · Récord '+best:'');
    text.textContent=s.message;
    board.setAttribute('aria-label','Vista cenital. Casilla '+s.x+','+s.y+'. '+s.message);
  }
  function command(move){
    if(move==='reset') s=L.create();
    else s=L.act(s,move);
    if(s.status==='win'&&(!Number.isFinite(best)||s.energy>best)){best=s.energy;try{localStorage.setItem('rescate-cenital-record',String(best));}catch(_){}}
    render();
  }
  const key={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyC:'craft',Space:'wait',KeyR:'reset'};
  window.addEventListener('keydown',e=>{const cmd=key[e.code];if(cmd&&!e.repeat){ e.preventDefault(); command(cmd);}});
  document.querySelectorAll('button[data-move]').forEach(el=>el.addEventListener('click',()=>command(el.dataset.move)));
  render();
})();
