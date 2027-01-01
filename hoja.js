/* Carga los canales desde Google Sheets (GVIz).
   Incluir DESPUÉS del script principal. Si la hoja falla, queda la lista de la página. */
(() => {
const SHEET_ID = '1ALzaPbLNv3yU38K1LcsfwErOuh3ZJi-vC8u24z6KIAI';
const CACHE = 'tvcl:sheet';

const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

function toSource(v){
  if (/^UC[\w-]{22}$/.test(v)) return yt(v);
  if (!/^https?:\/\//i.test(v)) return null;
  const id = v.match(/youtube\.com\/(?:channel\/|embed\/live_stream\?channel=)(UC[\w-]{22})/);
  if (id) return yt(id[1]);
  const vid = v.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|live\/))([\w-]{11})/);
  if (vid) return emb('https://www.youtube.com/embed/' + vid[1]);
  return /\.m3u8(\?|#|$)/i.test(v) ? hls(v) : emb(v);
}

function parseTable(table){
  const text = c => c ? String(c.v ?? c.f ?? '').trim() : '';
  let heads = table.cols.map(c => norm(c.label));
  const rows = table.rows.map(r => r.c.map(text));
  if (heads.every(h => !h) && rows.length) heads = rows.shift().map(norm);
  const find = re => heads.findIndex(h => re.test(h));
  const iName = find(/^(canal|nombre|name|titulo|channel)/);
  const iSec = find(/^(seccion|categoria|grupo|group)/);
  const iSub = find(/^(descripcion|subtitulo|sub|detalle)/);
  if (iName < 0) throw new Error('falta la columna "Canal" o "Nombre"');
  const secs = new Map();
  for (const r of rows){
    const name = r[iName];
    if (!name) continue;
    const sources = r.map((v,i) =>
      (i === iName || i === iSec || i === iSub || /logo|imagen|icon/.test(heads[i])) ? null : toSource(v)
    ).filter(Boolean);
    if (!sources.length) continue;
    const title = (iSec >= 0 && r[iSec]) || 'Canales';
    if (!secs.has(title)) secs.set(title, new Map());
    const items = secs.get(title);
    // filas repetidas del mismo canal se suman como fuentes extra
    if (items.has(name)) items.get(name)[2].push(...sources);
    else items.set(name, [name, iSub >= 0 ? r[iSub] : '', sources]);
  }
  return [...secs].map(([title, items]) => ({ title, items:[...items.values()] }));
}

function render(sections){
  main.textContent = '';
  channels.length = 0; tiles.length = 0;
  let n = 0;
  for (const sec of sections){
    const s = document.createElement('section');
    const h = document.createElement('h2'); h.textContent = sec.title;
    const g = document.createElement('div'); g.className = 'grid';
    for (const [name, sub, sources] of sec.items){
      n++;
      const ch = { n, name, sub, sources };
      const b = document.createElement('button');
      b.className = 'tile'; b.type = 'button'; b.tabIndex = -1;
      b.style.setProperty('--accent', `var(${A[(n-1) % A.length]})`);
      b.innerHTML = '<span class="num"></span><span class="name"><span class="sub"></span></span>';
      b.querySelector('.num').textContent = n;
      b.querySelector('.name').prepend(name);
      b.querySelector('.sub').textContent = sub;
      b.addEventListener('click', () => open(ch));
      b.addEventListener('focus', () => setCurrent(b));
      ch.el = b; channels.push(ch); tiles.push(b); g.append(b);
    }
    s.append(h, g); main.append(s);
  }
  let last = 0;
  try { last = parseInt(localStorage.getItem('tvcl:last'), 10); } catch(e){}
  current = (channels[last-1] || channels[0]).el;
  current.classList.add('on'); current.tabIndex = 0;
  if (!player.classList.contains('open')) current.focus({preventScroll:true});
}

// última copia buena, para mostrar algo mientras responde Google
try {
  const saved = JSON.parse(localStorage.getItem(CACHE));
  if (saved && saved.length) render(saved);
} catch(e){}

function fail(msg){
  const p = document.createElement('p');
  p.textContent = 'No se pudo leer la hoja (' + msg + '). Se muestra la lista guardada.';
  main.prepend(p);
}

window.gvizCanales = r => {
  clearTimeout(timer);
  try {
    if (r.status === 'error') throw new Error('Google rechazó la consulta');
    const data = parseTable(r.table);
    if (!data.length) throw new Error('no hay canales con fuentes válidas');
    try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch(e){}
    render(data);
  } catch(e){ fail(e.message); }
};

const script = document.createElement('script');
const timer = setTimeout(() => fail('sin respuesta; revisa que esté compartida por enlace'), 12000);
script.src = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json;responseHandler:gvizCanales&headers=1&_=${Date.now()}`;
document.head.append(script);
})();
