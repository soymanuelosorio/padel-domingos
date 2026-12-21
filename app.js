/* Padel Pitukos — app estática, sin dependencias */
const MES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const MESL = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const $ = (s, r) => (r || document).querySelector(s);
const el = (t, c, h) => { const n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; return n; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const n1 = v => (Math.round(v * 100) / 100).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
const n2 = v => (Math.round(v * 100) / 100).toFixed(2);

const S = { datos: null, stats: null, api: null, todas: [], nombres: {} };

function fechaCorta(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return { d: String(d), m: MES[m - 1] };
}
function fechaLarga(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESL[m - 1]} de ${y}`;
}
function jugador(id) {
  const j = S.datos.jugadores.find(x => x.id === id);
  if (j) return j;
  const nom = (S.nombres && S.nombres[id]) || id;
  return { id, nombre: nom, tipo: "invitado" };
}
function nombre(id) { return jugador(id).nombre; }
function nombrePareja(p) { return p.map(nombre).join(" y "); }

/* ---------- lado de juego (drive / revés) ---------- */
const LADO_TXT = { drive: "drive", reves: "revés" };
const JUGADAS = ["globo", "víbora", "por tres", "por cuatro", "chiquita", "bandeja"];
function ladoValido(v) { return v === "drive" || v === "reves" ? v : null; }
function ladoDe(p, id) { return (p && p.lados && ladoValido(p.lados[id])) || "sin"; }
function ladoDefecto(id) {
  const l = String(jugador(id).lado || "").trim().toLowerCase();
  if (l === "drive") return "drive";
  if (l === "revés" || l === "reves") return "reves";
  return null;
}
function nombresConLado(ids, lados) {
  return ids.map(id => {
    const l = lados ? ladoValido(lados[id]) : null;
    return esc(nombre(id)) + (l ? ` <i class="lado ${l === "drive" ? "d" : "r"}">${LADO_TXT[l]}</i>` : "");
  }).join(" y ");
}
function ladoNuevo() { return { pf: 0, pc: 0, partidos: 0, sets: 0, setsGan: 0, setPerD: 0, partGan: 0, minutos: 0, conDur: 0 }; }
function durDe(p) {
  const v = Number(p && p.dur);
  return isFinite(v) && v > 0 ? Math.round(v) : null;
}
function minTxt(m) {
  const t = Math.round(m);
  if (t < 60) return t + " min";
  const h = Math.floor(t / 60), r = t % 60;
  return h + " h" + (r ? " " + r + " min" : "");
}
const TROFEO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v4a5 5 0 0 1-10 0V4z"/><path d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5A3.5 3.5 0 0 1 16.5 10M12 13v4M9 20h6"/></svg>';
function tarjetaPartido(p, opts) {
  opts = opts || {};
  const setsA = p.sets.filter(x => x[0] > x[1]).length;
  const ganaA = setsA * 2 > p.sets.length;
  const d = durDe(p);
  const meta = [];
  if (opts.fecha) meta.push(opts.fecha);
  if (d) meta.push(d + "'");
  const filas = [
    { ids: p.a, idx: 0, gana: ganaA },
    { ids: p.b, idx: 1, gana: !ganaA }
  ];
  if (opts.marca) filas.sort((x, y) => (y.ids.indexOf(opts.marca) >= 0 ? 1 : 0) - (x.ids.indexOf(opts.marca) >= 0 ? 1 : 0));
  const card = el("div", "mcard" + (opts.cls ? " " + opts.cls : ""));
  card.innerHTML = `<div class="mc-head"><span class="mc-badge">${esc(opts.titulo || "Partido")}</span>
      <span class="mc-meta">${meta.map(esc).join(" · ")}</span></div>` +
    filas.map(f => `<div class="mc-row ${f.gana ? "win" : "lose"}">
      <span class="mc-tro">${f.gana ? TROFEO : ""}</span>
      <span class="mc-names">${nombresConLado(f.ids, p.lados)}</span>
      <span class="mc-sets">${p.sets.map(x => `<b class="${x[f.idx] > x[1 - f.idx] ? "w" : ""}">${x[f.idx]}</b>`).join("")}</span>
    </div>`).join("");
  return card;
}
function cerrarLado(l) {
  l.balance = l.pf - l.pc;
  l.promPartido = l.partidos ? l.pf / l.partidos : 0;
  l.pctPartidos = l.partidos ? l.partGan / l.partidos : 0;
  l.pctJuegos = (l.pf + l.pc) ? l.pf / (l.pf + l.pc) : 0;
  l.pctSets = l.sets ? l.setsGan / l.sets : 0;
  l.durMedia = l.conDur ? l.minutos / l.conDur : 0;
  return l;
}
function segLado(ids, obj, onChange) {
  const fila = el("div", "chips");
  const vacio = ids.every(id => !ladoValido(obj[id]));
  const b0 = el("button", "chip mini" + (vacio ? " on" : ""), "sin definir");
  b0.type = "button";
  b0.onclick = () => { ids.forEach(id => { delete obj[id]; }); onChange(); };
  fila.appendChild(b0);
  ids.forEach(id => {
    const esD = obj[id] === "drive";
    const b = el("button", "chip mini" + (esD ? " on" : ""), esc(nombre(id)));
    b.type = "button";
    b.title = "Marcar a " + nombre(id) + " de drive";
    b.onclick = () => { obj[id] = "drive"; ids.forEach(x => { if (x !== id) obj[x] = "reves"; }); onChange(); };
    fila.appendChild(b);
  });
  return fila;
}

/* ---------- motor de estadísticas ---------- */
function calcular(datos) {
  const porLado = { drive: ladoNuevo(), reves: ladoNuevo(), sin: ladoNuevo() };
  const st = {};
  datos.jugadores.forEach(j => { st[j.id] = { id: j.id, pf: 0, pc: 0, partidos: 0, sets: 0, setsGan: 0, setGanD: 0, setPerD: 0, partGan: 0, detalle: 0, bloque: 0, minutos: 0, conDur: 0, minGan: 0, nGan: 0, minPerd: 0, nPerd: 0, lados: { drive: ladoNuevo(), reves: ladoNuevo(), sin: ladoNuevo() } }; });
  const enBloque = new Set();
  (datos.bloques || []).forEach(b => (b.jornadas || []).forEach(id => enBloque.add(id)));

  const porJornada = {}; // jornadaId -> {id: puntos}
  datos.jornadas.forEach(j => {
    const puntos = {};
    if (j.partidos && j.partidos.length) {
      j.partidos.forEach(p => {
        const setsA = p.sets.filter(s => s[0] > s[1]).length;
        const setsB = p.sets.length - setsA;
        [["a", 0, setsA, setsB], ["b", 1, setsB, setsA]].forEach(([k, i, gano, perdio]) => {
          const propios = p[k];
          let pf = 0, pc = 0;
          p.sets.forEach(s => { pf += s[i]; pc += s[1 - i]; });
          propios.forEach(id => {
            const s = st[id]; if (!s) return;
            s.pf += pf; s.pc += pc; s.partidos += 1; s.sets += p.sets.length;
            s.setsGan += gano; s.setGanD += gano; s.setPerD += perdio; s.partGan += gano > perdio ? 1 : 0; s.detalle += 1;
            const sl = s.lados[ladoDe(p, id)];
            sl.pf += pf; sl.pc += pc; sl.partidos += 1; sl.sets += p.sets.length;
            sl.setsGan += gano; sl.setPerD += perdio; sl.partGan += gano > perdio ? 1 : 0;
            const dm = durDe(p);
            const gl = porLado[ladoDe(p, id)];
            gl.pf += pf; gl.pc += pc; gl.partidos += 1; gl.sets += p.sets.length;
            gl.setsGan += gano; gl.setPerD += perdio; gl.partGan += gano > perdio ? 1 : 0;
            if (dm) { gl.minutos += dm; gl.conDur += 1; }
            if (dm) {
              s.minutos += dm; s.conDur += 1; sl.minutos += dm; sl.conDur += 1; s.pfDur = (s.pfDur || 0) + pf;
              if (dm > (s.maxDur || 0)) s.maxDur = dm;
              if (gano > perdio) { s.minGan += dm; s.nGan += 1; } else { s.minPerd += dm; s.nPerd += 1; }
            }
            puntos[id] = (puntos[id] || 0) + pf;
          });
        });
      });
    } else if (j.totales) {
      Object.keys(j.totales).forEach(id => { puntos[id] = j.totales[id]; });
    }
    porJornada[j.id] = puntos;
  });

  (datos.bloques || []).forEach(b => {
    Object.keys(b.porJugador || {}).forEach(id => {
      const s = st[id], r = b.porJugador[id]; if (!s) return;
      s.pf += r.pf; s.pc += r.pc; s.partidos += r.partidos; s.sets += r.sets; s.bloque += 1;
    });
  });

  Object.values(st).forEach(s => {
    s.balance = s.pf - s.pc;
    s.promPartido = s.partidos ? s.pf / s.partidos : 0;
    s.promSet = s.sets ? s.pf / s.sets : 0;
    s.durMedia = s.conDur ? s.minutos / s.conDur : 0;
    s.durGan = s.nGan ? s.minGan / s.nGan : 0;
    s.durPerd = s.nPerd ? s.minPerd / s.nPerd : 0;
    Object.values(s.lados).forEach(cerrarLado);
  });
  Object.values(porLado).forEach(cerrarLado);
  return { porJugador: st, porJornada, enBloque, porLado };
}

/* ---------- estado de los datos (archivadas aparte) ---------- */
function aplicarDatos(d) {
  if (!d || !d.jornadas) return;
  S.todas = d.jornadas.slice();
  S.nombres = {};
  S.todas.forEach(j => (j.partidos || []).forEach(p => {
    if (p.nombres) Object.keys(p.nombres).forEach(k => { S.nombres[k] = p.nombres[k]; });
  }));
  S.datos = Object.assign({}, d, { jornadas: S.todas.filter(j => !j.archivada) });
  S.stats = calcular(S.datos);
}

/* ---------- orden de jornadas ---------- */
function jornadasOrden(jornadas) {
  const con = jornadas.filter(j => j.fecha).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
  const sin = jornadas.filter(j => !j.fecha);
  return con.concat(sin);
}
function etiquetaJornada(j) {
  if (j.fecha) { const f = fechaCorta(j.fecha); return { d: f.d, m: f.m }; }
  return { d: "—", m: "s/f" };
}
function tituloJornada(j) {
  if (j.fecha) return fechaLarga(j.fecha);
  return j.etiqueta || "Jornada sin fecha";
}

/* ---------- render base ---------- */
function setSub(txt) { $("#sub").textContent = txt; }
function toast(msg) {
  const t = el("div", "toast", esc(msg)); document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
function marcarTab(name) {
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("on", a.dataset.tab === name));
  window.scrollTo(0, 0);
}

/* ---------- vista: bienvenida ---------- */
function parejasJugadas() {
  const m = new Map();
  const ord = jornadasOrden(S.datos.jornadas);
  ord.forEach((j, ji) => {
    (j.partidos || []).forEach(p => {
      [p.a, p.b].forEach(ids => {
        const key = ids.slice().sort().join("|");
        const r = m.get(key) || { ids: ids.slice().sort(), veces: 0, ultima: null, ultimaJ: -1 };
        r.veces++;
        if (j.fecha && (!r.ultima || j.fecha > r.ultima)) { r.ultima = j.fecha; r.ultimaJ = ji; }
        m.set(key, r);
      });
    });
  });
  return m;
}
function sugerenciaDupla() {
  const fijos = S.datos.jugadores.filter(j => j.tipo === "fijo").map(j => j.id).sort();
  if (fijos.length < 4) return null;
  const m = parejasJugadas();
  const combos = [];
  for (let i = 0; i < fijos.length; i++) {
    for (let k = i + 1; k < fijos.length; k++) {
      const ids = [fijos[i], fijos[k]].sort();
      const r = m.get(ids.join("|")) || { ids, veces: 0, ultima: null, ultimaJ: -1 };
      combos.push({ ids, veces: r.veces, ultima: r.ultima, ultimaJ: r.ultimaJ });
    }
  }
  if (!combos.length) return null;
  combos.sort((a, b) => a.veces - b.veces || String(a.ultima || "").localeCompare(String(b.ultima || "")));
  const c = combos[0];
  const desde = c.ultima ? S.datos.jornadas.filter(j => j.fecha && j.fecha > c.ultima).length : 0;
  let porque;
  if (!c.veces) porque = "Nunca han jugado juntos en los partidos anotados.";
  else if (c.veces === 1) porque = "Solo han jugado juntos una vez" + (c.ultima ? ", el " + fechaLarga(c.ultima) : "") + ".";
  else porque = "Han jugado juntos " + c.veces + " veces" + (c.ultima ? "; la última fue el " + fechaLarga(c.ultima) : "") + (desde > 0 ? ", hace " + desde + (desde === 1 ? " jornada" : " jornadas") : "") + ".";
  return { ids: c.ids, veces: c.veces, porque };
}
function vistaInicio() {
  marcarTab("inicio");
  const app = $("#app"); app.innerHTML = "";
  const nJ = S.datos.jornadas.length;
  const nP = S.datos.jornadas.reduce((a, j) => a + (j.partidos ? j.partidos.length : 0), 0);
  const conDur = S.datos.jornadas.reduce((a, j) => a + (j.partidos || []).filter(p => p.dur).length, 0);
  const durTot = S.datos.jornadas.reduce((a, j) => a + (j.partidos || []).reduce((x, p) => x + (p.dur || 0), 0), 0);
  const activos = S.datos.jugadores.filter(j => ((S.stats.porJugador[j.id] || {}).partidos || 0) > 0).length;

  app.appendChild(el("p", "muted small inicio-intro", "Lo que dejó el grupo y con quién arrancar el próximo domingo."));
  app.appendChild(el("div", "sec", "Para arrancar hoy"));
  const sug = sugerenciaDupla();
  if (!sug) {
    const cSin = el("div", "card", `<p class="muted small" style="margin:0">Todavía no hay suficientes partidos anotados para sugerir una pareja con criterio.</p>`);
    const bSin = el("button", "btn alt", "Armar los cruces del domingo");
    bSin.type = "button";
    bSin.onclick = () => { location.hash = "#/cruces"; };
    cSin.appendChild(bSin);
    app.appendChild(cSin);
  } else {
    const c = el("div", "card sug");
    const st2 = S.stats.porJugador;
    c.innerHTML = `<div class="sug-dupla">${sug.ids.map(id => `<div class="sug-p">${avatarHTML(id, "av")}<b>${esc(nombre(id))}</b></div>`).join('<span class="sug-y">y</span>')}</div>
      <p class="sug-por">${esc(sug.porque)} Es la dupla que menos repite, así que rota sola cada domingo.</p>
      <button class="btn" id="sug-anotar" type="button">Anotar un partido</button>
      <button class="btn alt" id="sug-cruces" type="button">Armar los cruces del domingo</button>`;
    app.appendChild(c);
    $("#sug-anotar").onclick = () => { location.hash = "#/anotar"; };
    $("#sug-cruces").onclick = () => { location.hash = "#/cruces"; };
  }
  app.appendChild(el("div", "sec", "El grupo en números"));
  const g = el("div", "grid");
  g.appendChild(el("div", "stat", `<b>${nJ}</b><span>Jornadas</span>`));
  g.appendChild(el("div", "stat", `<b>${nP}</b><span>Partidos con detalle</span>`));
  g.appendChild(el("div", "stat", `<b>${activos}</b><span>Jugadores con partidos</span>`));
  g.appendChild(el("div", "stat", `<b>${conDur ? Math.round(durTot / conDur) + " min" : "—"}</b><span>Duración media</span>`));
  app.appendChild(g);

  const st = S.stats.porJugador;
  const top = S.datos.jugadores.filter(j => j.tipo === "fijo" && st[j.id] && st[j.id].partidos)
    .sort((a, b) => st[b.id].promPartido - st[a.id].promPartido).slice(0, 4);
  if (top.length) {
    app.appendChild(el("div", "sec", "Arriba en el ranking"));
    const c = el("div", "card pad0");
    top.forEach((j, i) => {
      const s = st[j.id];
      const row = el("a", "rk", `
        <div class="pos">${i + 1}</div>
        <div class="who"><div class="nom-row">${avatarHTML(j.id)}<b>${esc(j.nombre)}</b></div>
          <span>${s.pf} a favor · ${s.pc} contra · <b class="${s.balance >= 0 ? "up" : "down"}">${s.balance > 0 ? "+" : ""}${s.balance}</b></span></div>
        <div class="big">${n2(s.promPartido)}</div>
        <div class="go"><em>Ver ficha</em><span>›</span></div>`);
      row.href = "#/jugador/" + j.id;
      c.appendChild(row);
    });
    app.appendChild(c);
    app.appendChild(el("p", "muted small rk-nota", "El número son los juegos ganados por partido."));
  }

  bloqueLadosGrupo(app, "corto");


}

/* ---------- vista: ranking ---------- */
function datosJuegosSet() {
  let juegos = 0, sets = 0;
  S.datos.jornadas.forEach(j => (j.partidos || []).forEach(p => {
    (p.sets || []).forEach(st => {
      if (st[0] == null || st[1] == null) return;
      juegos += st[0] + st[1]; sets++;
    });
  }));
  return { juegos, sets, div: sets >= 10 && juegos ? juegos / sets : null };
}
function juegosPorSet() { return datosJuegosSet().div; }
function setsTxt2(v) {
  if (v <= 0.5) return "medio set";
  const ent = Math.floor(v), frac = v - ent;
  if (frac >= 0.5) return ent + " sets y medio";
  return ent + (ent === 1 ? " set" : " sets");
}
function diferenciaJuegos(s, arriba, nom) {
  const n = Math.min(s.partidos || 0, arriba.partidos || 0);
  const juegos = Math.round((arriba.promPartido - s.promPartido) * n);
  const div = juegosPorSet();
  if (!n || juegos <= 0 || !div) return "";
  const sets = Math.round((juegos / div) * 2) / 2;
  if (!(sets >= 0.5)) return "";
  return "a " + setsTxt2(sets) + " de " + esc(nom);
}
function cuerpoRanking(app) {
  const st = S.stats.porJugador;
  const fijos = S.datos.jugadores.filter(j => j.tipo === "fijo" && st[j.id] && st[j.id].partidos)
    .sort((a, b) => st[b.id].promPartido - st[a.id].promPartido);
  const invitados = S.datos.jugadores.filter(j => j.tipo !== "fijo" && st[j.id] && st[j.id].partidos)
    .sort((a, b) => st[b.id].promPartido - st[a.id].promPartido);

  app.appendChild(el("div", "sec", "Ranking general"));
  app.appendChild(el("p", "muted small rk-nota", "El número son los juegos ganados por partido."));
  const card = el("div", "card pad0");
  fijos.forEach((j, i) => {
    const s = st[j.id];
    const bal = s.balance >= 0 ? "up" : "down";
    const dif = i > 0 ? diferenciaJuegos(s, st[fijos[i - 1].id], fijos[i - 1].nombre) : "";
    card.appendChild(el("a", "rk", `
      <div class="pos">${i + 1}</div>
      <div class="who"><div class="nom-row">${avatarHTML(j.id)}<b>${esc(j.nombre)}</b></div>
        <span>${s.pf} a favor · ${s.pc} contra · <b class="${bal}">${s.balance > 0 ? "+" : ""}${s.balance}</b></span>
        ${dif ? `<span class="dif">${dif}</span>` : ""}
      </div>
      <div class="big">${n2(s.promPartido)}</div>
      <div class="go"><em>Ver ficha</em><span>›</span></div>`));
    card.lastChild.href = "#/jugador/" + j.id;
  });
  app.appendChild(card);
  const ayuda = el("details", "pliegue");
  const dj = datosJuegosSet();
  ayuda.innerHTML = `<summary>Cómo se calcula</summary>
    <p class="muted small">El número grande es el promedio por partido: juegos ganados ÷ partidos jugados. Un juego es el punto que se gana después del 40.</p>
    <p class="muted small">La distancia se dice en sets, en tres pasos. Uno: se comparan los dos jugadores con los mismos partidos, los del que menos jugó, y se multiplica la diferencia de promedio por ese número de partidos; eso da los juegos de diferencia. Dos: se divide entre los juegos que de media tiene un set, que salen de los sets realmente anotados (${dj.juegos} juegos en ${dj.sets} sets, ${n2(dj.div || 0)} por set), no de un número fijo. Tres: se redondea al medio set más cercano.</p>
    <p class="muted small">Cada partido tiene dos o tres sets según cómo salga, y eso no cambia la cuenta: lo que se mide es cuántos juegos dura un set, no cuántos sets dura un partido.</p>
    <p class="muted small">Toca un jugador para ver su perfil.</p>`;
  app.appendChild(ayuda);

  if (invitados.length) {
    const di = el("details", "pliegue");
    di.innerHTML = `<summary>Invitados (${invitados.length}) · juegos ganados por partido</summary>`;
    const c2 = el("div", "card pad0");
    invitados.forEach((j, i) => {
      const s = st[j.id];
      c2.appendChild(el("a", "rk", `
        <div class="pos">${i + 1}</div>
        <div class="who"><div class="nom-row">${avatarHTML(j.id)}<b>${esc(j.nombre)}</b></div><span class="tag">INVITADO</span>
          <span>${s.pf} a favor · ${s.pc} contra · ${s.partidos} partidos</span></div>
        <div class="big">${n2(s.promPartido)}</div>
        <div class="go"><em>Ver ficha</em><span>›</span></div>`));
      c2.lastChild.href = "#/jugador/" + j.id;
    });
    di.appendChild(c2);
    app.appendChild(di);
  }

  const nJ = S.datos.jornadas.length;
  const nP = S.datos.jornadas.reduce((a, j) => a + (j.partidos ? j.partidos.length : 0), 0);
  app.appendChild(el("div", "sec", "Resumen"));
  const g = el("div", "grid");
  g.appendChild(el("div", "stat", `<b>${nJ}</b><span>Jornadas</span>`));
  g.appendChild(el("div", "stat", `<b>${nP}</b><span>Partidos con detalle</span>`));
  app.appendChild(g);
}

/* ---------- vista: jornadas ---------- */
function vistaJornadas() {
  marcarTab("jornadas");
  const app = $("#app"); app.innerHTML = "";
  app.appendChild(el("div", "sec", "Jornadas"));
  const card = el("div", "card pad0");
  const ord = jornadasOrden(S.datos.jornadas);
  const lista = ord.filter(j => j.fecha).reverse().concat(ord.filter(j => !j.fecha));
  lista.forEach(j => {
    const e = etiquetaJornada(j);
    const pts = S.stats.porJornada[j.id] || {};
    const ids = Object.keys(pts);
    const top = ids.slice().sort((a, b) => pts[b] - pts[a])[0];
    const det = j.partidos ? `${j.partidos.length} partido${j.partidos.length > 1 ? "s" : ""}` : "solo totales";
    const row = el("a", "jr", `
      <div class="date"><b>${e.d}</b><span>${e.m}</span></div>
      <div class="who"><b>${j.fecha ? "" : esc(j.etiqueta || "Sin fecha")}</b>
        <span>${det}${top ? " · " + esc(nombre(top)) + " " + pts[top] : ""}</span></div>
      <div class="chev">›</div>`);
    row.href = "#/jornada/" + j.id;
    card.appendChild(row);
  });
  app.appendChild(card);
  app.appendChild(el("p", "muted small", "Las jornadas de noviembre vienen del resumen del papel: hay totales por jugador pero no el detalle de cada partido."));
  const arch = (S.todas || []).filter(j => j.archivada);
  if (arch.length) {
    const d = el("details", "pliegue");
    d.innerHTML = `<summary>Jornadas archivadas (${arch.length})</summary>`;
    const c = el("div", "card pad0");
    arch.slice().reverse().forEach(j => {
      const n = (j.partidos || []).length;
      const fila = el("div", "rk");
      fila.innerHTML = `<div class="who"><b>${esc(tituloJornada(j))}</b><span>${n ? n + " partido" + (n === 1 ? "" : "s") : "solo totales"} · archivada</span></div>`;
      const b = el("button", "btn alt", "Recuperar");
      b.type = "button";
      b.style.cssText = "width:auto;margin:0;padding:9px 14px;font-size:13px";
      b.onclick = async () => {
        b.disabled = true; b.textContent = "Recuperando…";
        const r = await recuperarJornadaRemota(j.id).catch(() => null);
        if (r && r.ok) {
          if (r.datos) aplicarDatos(r.datos);
          else { delete j.archivada; aplicarDatos({ jugadores: S.datos.jugadores, bloques: S.datos.bloques, jornadas: S.todas }); }
          toast("Jornada recuperada");
          vistaJornadas();
        } else {
          b.disabled = false; b.textContent = "Recuperar";
          toast((r && r.error) || "No se pudo recuperar");
        }
      };
      fila.appendChild(b);
      c.appendChild(fila);
    });
    d.appendChild(c);
    app.appendChild(d);
  }
}

/* ---------- vista: detalle de jornada ---------- */
function vistaJornada(id) {
  marcarTab("jornadas");
  const app = $("#app"); app.innerHTML = "";
  const j = S.datos.jornadas.find(x => x.id === id);
  if (!j) { app.appendChild(el("div", "empty", "No encontré esa jornada.")); return; }
  const pts = S.stats.porJornada[j.id] || {};

  app.appendChild(el("div", "sec", esc(tituloJornada(j))));
  const card = el("div", "card pad0");
  const ids = Object.keys(pts).sort((a, b) => pts[b] - pts[a]);
  ids.forEach(id => {
    card.appendChild(el("div", "rk", `
      <div class="who"><div class="nom-row">${avatarHTML(id)}<b>${esc(nombre(id))}</b></div></div>
      <div class="big">${pts[id]}<em>juegos</em></div>`));
  });
  app.appendChild(card);

  const cr = cronica(j, pts);
  if (cr) {
    app.appendChild(el("div", "sec", "Crónica del domingo"));
    const cc2 = el("div", "card cronica");
    cc2.innerHTML = `<ul class="cron">${cr.lineas.map(l => `<li>${l}</li>`).join("")}</ul>
      <button class="btn" id="imagen-cronica">Compartir imagen</button>
      <button class="btn alt" id="copiar-cronica">Copiar texto</button>`;
    app.appendChild(cc2);
    $("#imagen-cronica").onclick = () => compartirCronica(j, pts);
    $("#copiar-cronica").onclick = () => {
      const txt = cr.texto;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => toast("Crónica copiada")).catch(() => toast("No se pudo copiar"));
      } else { toast("No se pudo copiar"); }
    };
  }

  if (j.partidos && j.partidos.length) {
    app.appendChild(el("div", "sec", "Partidos"));
    j.partidos.forEach((p, i) => {
      app.appendChild(tarjetaPartido(p, { titulo: "Partido " + (i + 1) }));
    });
    const conDur = j.partidos.filter(p => durDe(p)).length;
    if (conDur) {
      const tot = j.partidos.reduce((a, p) => a + (durDe(p) || 0), 0);
      app.appendChild(el("p", "muted small", `Duración total del día: ${minTxt(tot)}${conDur < j.partidos.length ? ` (medida en ${conDur} de ${j.partidos.length} partidos)` : ""}.`));
    }
  } else {
    app.appendChild(el("div", "note", "De esta jornada solo quedaron los totales en el papel, sin el detalle de los partidos."));
  }
  if (j.partidos && j.partidos.length) {
    let mejor = null;
    j.partidos.forEach(p => {
      [["a", 0], ["b", 1]].forEach(([k, i]) => {
        const sg = p.sets.filter(st => st[i] > st[1 - i]).length;
        const sp = p.sets.length - sg;
        if (sg <= sp) return;
        const pf = p.sets.reduce((x, st) => x + st[i], 0);
        const pc = p.sets.reduce((x, st) => x + st[1 - i], 0);
        const r = { ids: p[k], dif: pf - pc, pf, pc, sets: sg + "-" + sp };
        if (!mejor || r.dif > mejor.dif) mejor = r;
      });
    });
    if (mejor) app.appendChild(el("div", "note", `Mejor pareja del día: ${esc(nombrePareja(mejor.ids))}, ${mejor.sets} en sets y ${mejor.pf}-${mejor.pc} en juegos.`));
  }
  if (j.nota) app.appendChild(el("div", "note", esc(j.nota)));

  const acc = el("div", "acciones");
  if (j.fecha) {
    const bNuevo = el("button", "btn", "Anotar otro partido");
    bNuevo.onclick = () => { location.hash = "#/anotar/" + j.fecha; };
    acc.appendChild(bNuevo);
  }
  if (j.partidos && j.partidos.length) {
    const bEdit = el("button", "btn alt", "Editar los partidos");
    bEdit.onclick = () => { location.hash = "#/editar/" + j.id; };
    acc.appendChild(bEdit);
  }
  const bDel = el("button", "btn alt peligro", "Archivar esta jornada");
  bDel.onclick = async () => {
    if (!confirm("¿Archivar la jornada " + tituloJornada(j) + "? Deja de salir en la app, pero la puedes recuperar desde Jornadas.")) return;
    bDel.disabled = true; bDel.textContent = "Archivando…";
    const r = await archivarJornadaRemota(j.id).catch(() => null);
    if (r && r.ok) {
      if (r.datos) aplicarDatos(r.datos);
      else { const jj = (S.todas || []).find(x => x.id === j.id); if (jj) jj.archivada = true; aplicarDatos({ jugadores: S.datos.jugadores, bloques: S.datos.bloques, jornadas: S.todas }); }
      toast("Jornada archivada");
      location.hash = "#/jornadas";
    } else {
      bDel.disabled = false; bDel.textContent = "Archivar esta jornada";
      toast((r && r.error) || "No se pudo archivar");
    }
  };
  acc.appendChild(bDel);
  app.appendChild(acc);
}

/* ---------- vista: jugadores ---------- */
/* ---------- vista: estadísticas ---------- */
let statsSeg = "resumen";
function vistaEstadisticas(seg) {
  if (seg === "ranking" || seg === "resumen") statsSeg = seg;
  marcarTab("estadisticas");
  const app = $("#app"); app.innerHTML = "";
  const barra = el("div", "seg2");
  [["resumen", "Resumen"], ["ranking", "Ranking"]].forEach(([k, txt]) => {
    const b = el("button", "seg2-b" + (statsSeg === k ? " on" : ""), txt);
    b.type = "button";
    b.onclick = () => vistaEstadisticas(k);
    barra.appendChild(b);
  });
  app.appendChild(barra);
  if (statsSeg === "ranking") cuerpoRanking(app);
  else cuerpoResumen(app);
}

function bloqueLadosGrupo(app, modo) {
  const PL = S.stats.porLado || {};
  const pd = cerrarLado(PL.drive || ladoNuevo()), pr = cerrarLado(PL.reves || ladoNuevo());
  if (!pd.partidos && !pr.partidos) return;
  const corto = modo === "corto";
  app.appendChild(el("div", "sec", "Drive y revés del grupo"));
  const wrap = el("div", "lados");
  [["Drive", pd], ["Revés", pr]].forEach(([txt, d]) => {
    const c = el("div", "lado-c");
    if (!d.partidos) {
      c.innerHTML = `<b class="lado-t">${txt}</b><p class="muted small" style="margin:8px 0 0">El grupo no jugó ningún partido de ${txt.toLowerCase()} con el lado anotado.</p>`;
      wrap.appendChild(c); return;
    }
    const filas = [];
    if (d.partidos >= MIN_LADO) filas.push(["Porcentaje", ladoPctTxt(d)]);
    if (!corto) {
      filas.push(["Juegos a favor", d.pf], ["Juegos contra", d.pc], ["Duración media", d.conDur ? minTxt(d.durMedia) : "sin duración anotada"]);
    }
    c.innerHTML = `<b class="lado-t">${txt}</b>
      <div class="lado-frase">El grupo jugó ${d.partidos} y ganó ${d.partGan}</div>` +
      filas.map(([t, v]) => `<div class="lado-row"><span>${t}</span><b>${v}</b></div>`).join("");
    wrap.appendChild(c);
  });
  app.appendChild(wrap);
  app.appendChild(el("p", "muted small", resumenLadosGrupo(pd, pr)));
  const sin = (PL.sin || ladoNuevo()).partidos;
  app.appendChild(el("p", "muted small", `Cada partido suma dos veces, una por cada jugador de la pareja, así que estos números son apariciones de jugador y no partidos distintos. ${sin ? `Quedan ${sin} apariciones sin lado anotado.` : "Todos los partidos tienen el lado anotado."}`));
}

function cuerpoResumen(app) {
  const jn = jornadasOrden(S.datos.jornadas);
  const conP = jn.filter(j => j.partidos && j.partidos.length);
  const nP = conP.reduce((a, j) => a + j.partidos.length, 0);
  const conDur = conP.reduce((a, j) => a + j.partidos.filter(p => durDe(p)).length, 0);
  const totalMin = conP.reduce((a, j) => a + j.partidos.reduce((b, p) => b + (durDe(p) || 0), 0), 0);

  app.appendChild(el("div", "sec", "El grupo en números"));
  const g = el("div", "grid");
  g.appendChild(el("div", "stat", `<b>${jn.length}</b><span>Jornadas</span>`));
  g.appendChild(el("div", "stat", `<b>${nP}</b><span>Partidos con detalle</span>`));
  g.appendChild(el("div", "stat", `<b>${conDur ? Math.round(totalMin / conDur) + " min" : "–"}</b><span>Duración media</span>`));
  g.appendChild(el("div", "stat", `<b>${conDur}</b><span>Partidos con duración</span>`));
  app.appendChild(g);

  if (conP.length) {
    app.appendChild(el("div", "sec", "Juegos por jornada"));
    const serie = conP.map(j => ({ j, pts: Object.keys(S.stats.porJornada[j.id] || {}).reduce((a, k) => a + S.stats.porJornada[j.id][k], 0) }));
    const max = Math.max(1, ...serie.map(x => x.pts));
    const card = el("div", "card");
    const chart = el("div", "chart");
    serie.forEach((x, i) => {
      const e = etiquetaJornada(x.j);
      const lab = x.j.fecha ? e.d + " " + e.m : (x.j.corto || "s/f");
      const h = Math.max(4, Math.round(x.pts / max * 100));
      chart.appendChild(el("div", "bar" + (i === serie.length - 1 ? " ult" : ""), `<b>${x.pts}</b><i style="height:${h}%"></i><span>${lab}</span>`));
    });
    card.appendChild(chart);
    app.appendChild(card);
    const prom = serie.reduce((a, x) => a + x.pts, 0) / serie.length;
    app.appendChild(el("p", "muted small", `Cada barra suma los juegos de todos los que jugaron ese día; por eso un partido cuenta en los dos jugadores de cada pareja. Media: ${n2(prom)} por jornada. La última va en verde claro.`));
  }

  bloqueLadosGrupo(app, "completo");

  const par = statsParejas().filter(x => x.partidos >= 2).slice(0, 6);
  if (par.length) {
    app.appendChild(el("div", "sec", "Victorias por pareja"));
    const card = el("div", "card");
    const maxP = Math.max(1, ...par.map(x => x.partidos));
    const box = el("div", "barras");
    par.forEach(x => {
      const nom = x.ids.map(nombre).join(" y ");
      const pct = x.partidos ? Math.round(x.gan / x.partidos * 100) : 0;
      box.appendChild(el("div", "barra", `<span>${esc(nom)}</span><i><b style="width:${Math.round(x.partidos / maxP * 100)}%"></b></i><em>${x.gan}-${x.per}</em>`));
      box.lastChild.title = pct + "% de victorias en " + x.partidos + " partidos";
    });
    card.appendChild(box);
    app.appendChild(card);
    app.appendChild(el("p", "muted small", "Ganados-perdidos de cada pareja, de mejor a peor. La barra es cuánto jugaron juntos."));
  }

  if (conP.length) {
    app.appendChild(el("div", "sec", "Evolución"));
    const evo = conP.map(j => {
      const pts = Object.keys(S.stats.porJornada[j.id] || {}).reduce((a, k) => a + S.stats.porJornada[j.id][k], 0);
      const jugadores = j.partidos.reduce((a, p) => a + p.a.length + p.b.length, 0) || 1;
      return { j, v: pts / jugadores };
    });
    const maxE = Math.max(1, ...evo.map(x => x.v));
    const card = el("div", "card");
    const chart = el("div", "chart");
    evo.forEach((x, i) => {
      const e = etiquetaJornada(x.j);
      const lab = x.j.fecha ? e.d + " " + e.m : (x.j.corto || "s/f");
      const h = Math.max(4, Math.round(x.v / maxE * 100));
      chart.appendChild(el("div", "bar" + (i === evo.length - 1 ? " ult" : ""), `<b>${n1(x.v)}</b><i style="height:${h}%"></i><span>${lab}</span>`));
    });
    card.appendChild(chart);
    app.appendChild(card);
    app.appendChild(el("p", "muted small", "Juegos a favor por jugador y por partido en cada jornada. Sirve para ver si el nivel sube, sin que importe cuántos partidos se jugaron ni cuántos fueron."));
  }

  const rachas = S.datos.jugadores.filter(j => j.tipo === "fijo")
    .map(j => ({ j, r: rachaJugador(j.id) }))
    .filter(x => (x.r.mejor || 0) > 0)
    .sort((a, b) => (b.r.enCurso - a.r.enCurso) || (b.r.mejor - a.r.mejor))
    .slice(0, 4);
  if (rachas.length) {
    app.appendChild(el("div", "sec", "Rachas"));
    const card = el("div", "card pad0");
    rachas.forEach(x => {
      card.appendChild(el("div", "rk", `
        <div class="who"><div class="nom-row">${avatarHTML(x.j.id)}<b>${esc(x.j.nombre)}</b></div>
          <span>${x.r.enCurso > 0 ? "racha viva: " + x.r.enCurso + (x.r.enCurso === 1 ? " domingo" : " domingos") + " ganando" : "sin racha viva"}</span></div>
        <div class="big">${x.r.mejor}<em>${x.r.mejor === 1 ? "domingo invicto" : "domingos invictos"}</em></div>`));
    });
    app.appendChild(card);
  }

  const recs = recordsGrupo();
  if (recs.length) {
    app.appendChild(el("div", "sec", "Récords del grupo"));
    const cr = el("div", "card pad0");
    recs.forEach(r => {
      cr.appendChild(el("div", "rk", `
        <div class="who"><b>${esc(r.titulo)}</b><span>${esc(r.detalle)}</span></div>
        <div class="pbig">${esc(r.valor)}<em>${esc(r.unidad)}</em></div>`));
    });
    app.appendChild(cr);
  }
}

function vistaJugadores() {
  marcarTab("jugadores");
  const app = $("#app"); app.innerHTML = "";
  app.appendChild(el("div", "sec", "Jugadores"));
  const cj2 = el("div", "card pad0");
  S.datos.jugadores.filter(j => (S.stats.porJugador[j.id] || {}).partidos).forEach(j => {
    const s = S.stats.porJugador[j.id] || {};
    const row = el("a", "rk", `
      <div class="who"><b>${esc(j.nombre)}</b>${j.tipo !== "fijo" ? '<span class="tag">INVITADO</span>' : ""}
        <span>${s.partidos || 0} partidos · ${s.pf || 0} juegos a favor</span>
        ${lineaLados(s)}</div>
      <div class="big">${n2(s.promPartido || 0)}<em>juegos/partido</em></div>
      <div class="go"><em>Ver ficha</em><span>›</span></div>`);
    row.href = "#/jugador/" + j.id;
    cj2.appendChild(row);
  });
  app.appendChild(cj2);
  const bCruces = el("button", "btn alt", "Armar los cruces del domingo");
  bCruces.type = "button";
  bCruces.onclick = () => { location.hash = "#/cruces"; };
  app.appendChild(bCruces);

  const card = el("div", "card pad0");
  const parejas = statsParejas();
  if (parejas.length) {
    app.appendChild(el("div", "sec", "Parejas"));
    const cp = el("div", "card pad0");
    parejas.slice(0, 8).forEach(r => {
      const dif = r.pf - r.pc;
      cp.appendChild(el("div", "rk par", `
        <div class="who"><div class="nom-row"><b>${esc(nombrePareja(r.ids))}</b></div>
          <span>${r.pf}-${r.pc} en juegos · ${r.gan}-${r.per} en partidos</span></div>
        <div class="pbig">${dif > 0 ? "+" + dif : dif}<em>juegos de balance</em></div>`));
    });
    app.appendChild(cp);
    app.appendChild(el("p", "muted small", "Solo cuenta los partidos con detalle. Una fila por dupla, ordenadas por balance."));
  }

  const cc = caraACara();
  if (cc.jugadores.length > 1) {
    app.appendChild(el("div", "sec", "Cara a cara"));
    const tabla = el("div", "card pad0");
    let html = `<div class="cc-row cc-head"><span></span>${cc.jugadores.map(j => `<span>${esc(j.nombre)}</span>`).join("")}</div>`;
    cc.jugadores.forEach(a => {
      html += `<div class="cc-row"><b>${esc(a.nombre)}</b>`;
      cc.jugadores.forEach(b => {
        if (a.id === b.id) { html += `<span class="cc-self">·</span>`; return; }
        const v = cc.m[a.id][b.id];
        const cls = v.g > v.p ? "up" : (v.g < v.p ? "down" : "");
        html += `<span class="${cls}">${v.g}-${v.p}</span>`;
      });
      html += `</div>`;
    });
    tabla.innerHTML = html;
    app.appendChild(tabla);
    app.appendChild(el("p", "muted small", "Ganados-perdidos de cada uno contra cada uno, en los partidos con detalle."));

  }

  const recs = recordsGrupo();
  if (recs.length) {
    app.appendChild(el("div", "sec", "Récords del grupo"));
    const cr2 = el("div", "card pad0");
    recs.forEach(r => {
      cr2.appendChild(el("div", "rk", `
        <div class="who"><b>${esc(r.titulo)}</b><span>${esc(r.detalle)}</span></div>
        <div class="pbig">${esc(r.valor)}<em>${esc(r.unidad)}</em></div>`));
    });
    app.appendChild(cr2);
  }

  bloqueLadosGrupo(app, "completo");

}

const MIN_LADO = 3;
function ladoFrase(t, d) {
  if (!d.partidos) return "De " + t + " no ha jugado ningún partido anotado";
  return "De " + t + " jugó " + d.partidos + (d.partidos === 1 ? " partido" : " partidos") + " y ganó " + d.partGan;
}
function ladoPctTxt(d) {
  if (!d.partidos) return "sin partidos";
  if (d.partidos < MIN_LADO) return "aún son pocos partidos";
  return Math.round(d.pctPartidos * 100) + "% de victorias";
}
function resumenLados(dd, rr) {
  if (!dd.partidos && !rr.partidos) return "";
  if (!rr.partidos) return "Solo hay partidos anotados de drive; de revés todavía ninguno.";
  if (!dd.partidos) return "Solo hay partidos anotados de revés; de drive todavía ninguno.";
  if (dd.partidos > rr.partidos) return "Juega más de drive (" + dd.partidos + " partidos) que de revés (" + rr.partidos + ").";
  if (rr.partidos > dd.partidos) return "Juega más de revés (" + rr.partidos + " partidos) que de drive (" + dd.partidos + ").";
  return "Ha jugado los dos lados por igual: " + dd.partidos + " partidos de drive y " + rr.partidos + " de revés.";
}
function resumenLadosGrupo(dd, rr) {
  if (!dd.partidos && !rr.partidos) return "";
  if (!rr.partidos) return "El grupo solo tiene partidos anotados de drive; de revés todavía ninguno.";
  if (!dd.partidos) return "El grupo solo tiene partidos anotados de revés; de drive todavía ninguno.";
  if (dd.partidos > rr.partidos) return "El grupo ha jugado más de drive (" + dd.partidos + ") que de revés (" + rr.partidos + ").";
  if (rr.partidos > dd.partidos) return "El grupo ha jugado más de revés (" + rr.partidos + ") que de drive (" + dd.partidos + ").";
  return "El grupo ha jugado los dos lados por igual: " + dd.partidos + " de drive y " + rr.partidos + " de revés.";
}
function lineaLados(s) {
  const L = s && s.lados;
  if (!L) return "";
  const dd = cerrarLado(L.drive), rr = cerrarLado(L.reves);
  if (!dd.partidos && !rr.partidos) return "";
  const uno = (t, d) => d.partidos ? `${t}: jugó ${d.partidos} y ganó ${d.partGan}` : `${t}: no ha jugado`;
  return `<span class="lados-mini">${uno("Drive", dd)} · ${uno("Revés", rr)}</span>`;
}

/* ---------- ficha estilo FIFA ---------- */
const ATTRS = [
  ["victorias", "Victorias"],
  ["juegos", "Juegos"],
  ["dif", "Diferencia"],
  ["regularidad", "Regularidad"],
  ["resistencia", "Resistencia"],
  ["versat", "Versatilidad"]
];
function attrsJugador(id) {
  const s = S.stats.porJugador[id];
  if (!s) return null;
  const partidos = s.detalle || 0;
  const sets = (s.setGanD || 0) + (s.setPerD || 0);
  const L = s.lados || {};
  const dd = cerrarLado(L.drive || ladoNuevo()), rr = cerrarLado(L.reves || ladoNuevo());
  let versat = 0, versatDato = false;
  if (dd.partidos && rr.partidos) { versat = Math.min(dd.pctPartidos, rr.pctPartidos); versatDato = true; }
  else if (dd.partidos) { versat = dd.pctPartidos * 0.6; versatDato = true; }
  else if (rr.partidos) { versat = rr.pctPartidos * 0.6; versatDato = true; }
  return {
    partidos,
    victorias: partidos ? s.partGan / partidos : 0,
    juegos: s.partidos ? s.pf / s.partidos : 0,
    dif: s.partidos ? (s.pf - s.pc) / s.partidos : 0,
    regularidad: sets ? s.setGanD / sets : 0,
    resistencia: s.conDur ? s.minutos / s.conDur : 0,
    versat, dd, rr,
    hay: {
      victorias: !!partidos, juegos: !!s.partidos, dif: !!s.partidos,
      regularidad: !!sets, resistencia: !!s.conDur, versat: versatDato
    }
  };
}
function escalaGrupo() {
  const acc = {};
  ATTRS.forEach(([k]) => { acc[k] = []; });
  S.datos.jugadores.forEach(j => {
    const a = attrsJugador(j.id);
    if (!a) return;
    ATTRS.forEach(([k]) => { if (a.hay[k]) acc[k].push(a[k]); });
  });
  const out = {};
  ATTRS.forEach(([k]) => {
    const arr = acc[k].filter(v => isFinite(v));
    out[k] = arr.length ? { min: Math.min(...arr), max: Math.max(...arr) } : { min: 0, max: 0 };
  });
  return out;
}
function normAttr(esc2, k, v) {
  const e = esc2[k] || { min: 0, max: 0 };
  if (!isFinite(v)) return 0;
  if (e.max === e.min) return 0.5;
  return Math.max(0, Math.min(1, (v - e.min) / (e.max - e.min)));
}
const COLORES = { manu: "#0f3d2e", jero: "#2f6f8f", edw: "#b5651d", juancho: "#6b4a8f", sebas: "#7a8b83", xander: "#4a6b7a" };
function colorJugador(id) { return COLORES[id] || "#0f3d2e"; }
function rgba(hex, a) {
  const h = hex.replace("#", "");
  return "rgba(" + parseInt(h.slice(0, 2), 16) + "," + parseInt(h.slice(2, 4), 16) + "," + parseInt(h.slice(4, 6), 16) + "," + a + ")";
}
function radarSVG(vals, tenue, color, otro) {
  const cx = 118, cy = 112, r = 82, n = vals.length;
  const punto = (i, f) => {
    const ang = -Math.PI / 2 + i * 2 * Math.PI / n;
    return [cx + Math.cos(ang) * r * f, cy + Math.sin(ang) * r * f];
  };
  let red = "";
  [0.25, 0.5, 0.75, 1].forEach(f => {
    const pts = vals.map((_, i) => punto(i, f).map(x => x.toFixed(1)).join(",")).join(" ");
    red += `<polygon points="${pts}" fill="none" stroke="#dbe4df" stroke-width="1"/>`;
  });
  vals.forEach((_, i) => {
    const [x, y] = punto(i, 1);
    red += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e4ebe7" stroke-width="1"/>`;
  });
  const serie = (v, t, col, radio) => {
    const pol = v.map((x, i) => punto(i, Math.max(0.04, x)).map(y => y.toFixed(1)).join(",")).join(" ");
    let o = `<polygon points="${pol}" fill="${rgba(col, t ? 0.07 : 0.15)}" stroke="${col}" stroke-width="2" ${t ? 'stroke-dasharray="5 4"' : ""}/>`;
    v.forEach((x, i) => {
      const [px, py] = punto(i, Math.max(0.04, x));
      o += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${radio}" fill="${col}"/>`;
    });
    return o;
  };
  if (otro) red += serie(otro.vals, otro.tenue, otro.color, 2.5);
  red += serie(vals, tenue, color, 3);
  let rot = "";
  if (otro && otro.etiquetas) {
    otro.etiquetas.forEach((txt, i) => {
      const ang = -Math.PI / 2 + i * 2 * Math.PI / n;
      const x = cx + Math.cos(ang) * (r + 10), y = cy + Math.sin(ang) * (r + 10);
      const cos = Math.cos(ang);
      const anchor = Math.abs(cos) < 0.25 ? "middle" : (cos > 0 ? "start" : "end");
      rot += `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="${anchor}" font-size="9" font-weight="700" fill="#7a8b83">${txt}</text>`;
    });
  }
  const vb = otro ? "-18 -4 272 224" : "0 0 236 224";
  return `<svg class="radar" viewBox="${vb}" role="img" aria-label="Gráfico de atributos">${red}${rot}</svg>`;
}
function textoVersat(a) {
  if (a.dd.partidos && a.rr.partidos) {
    return "de drive jugó " + a.dd.partidos + " y ganó " + a.dd.partGan + "; de revés jugó " + a.rr.partidos + " y ganó " + a.rr.partGan;
  }
  if (a.dd.partidos) return "solo hay partidos de drive: jugó " + a.dd.partidos + " y ganó " + a.dd.partGan;
  if (a.rr.partidos) return "solo hay partidos de revés: jugó " + a.rr.partidos + " y ganó " + a.rr.partGan;
  return "no hay partidos con el lado anotado";
}
function mejorPareja(id) {
  const filas = statsParejas().filter(r => r.ids.indexOf(id) >= 0);
  if (!filas.length) return null;
  filas.sort((a, b) => (b.gan / b.partidos) - (a.gan / a.partidos) || b.partidos - a.partidos || b.gan - a.gan);
  const r = filas[0];
  const otro = r.ids.find(x => x !== id);
  return { nom: otro ? nombre(otro) : "sin compañero", gan: r.gan, per: r.per, partidos: r.partidos, pct: r.partidos ? r.gan / r.partidos : 0 };
}
function tarjetaFifa(id) {
  const j = jugador(id), s = S.stats.porJugador[id];
  const a = attrsJugador(id);
  if (!a) return null;
  const esc2 = escalaGrupo();
  const vals = ATTRS.map(([k]) => normAttr(esc2, k, a[k]));
  const tenue = a.partidos < 5;
  const colA = colorJugador(id);
  const cmpId = (S.cmp && S.cmp[id] && S.cmp[id] !== id) ? S.cmp[id] : null;
  const b = cmpId ? attrsJugador(cmpId) : null;
  const valsB = b ? ATTRS.map(([k]) => normAttr(esc2, k, b[k])) : null;
  const colB = cmpId ? colorJugador(cmpId) : null;
  const otros = S.datos.jugadores
    .filter(x => x.tipo === "fijo" && x.id !== id && S.stats.porJugador[x.id] && (S.stats.porJugador[x.id].detalle || 0) > 0)
    .sort((x, y) => (S.stats.porJugador[y.id].promPartido || 0) - (S.stats.porJugador[x.id].promPartido || 0));
  const card = el("div", "card fifa");
  const filas = [
    ["Victorias", Math.round(a.victorias * 100) + "% de partidos ganados"],
    ["Juegos", n2(a.juegos) + " a favor por partido"],
    ["Diferencia", (a.dif >= 0 ? "+" : "") + n2(a.dif) + " por partido"],
    ["Regularidad", Math.round(a.regularidad * 100) + "% de sets ganados"],
    ["Resistencia", a.resistencia ? Math.round(a.resistencia) + " min de media" : "sin duración anotada"],
    ["Versatilidad", textoVersat(a)]
  ];
  const leyenda = b ? `<div class="fifa-leyenda">
      <span><i style="background:${colA}"></i>${esc(j.nombre)}</span>
      <span><i style="background:${colB}"></i>${esc(nombre(cmpId))}</span>
    </div>` : "";
  let resumen = "";
  if (b) {
    const filasCmp = ATTRS.map(([k], i) => {
      const va = a.hay[k] ? Math.round(vals[i] * 100) : null;
      const vb = b.hay[k] ? Math.round(valsB[i] * 100) : null;
      return (va === null || vb === null) ? null : vb - va;
    }).filter(x => x !== null);
    const arriba = filasCmp.filter(x => x > 0).length;
    const abajo = filasCmp.filter(x => x < 0).length;
    const empate = filasCmp.filter(x => x === 0).length;
    const tot = filasCmp.length;
    if (arriba === 0 && abajo === 0) resumen = "Van iguales en los " + tot + " ejes con datos.";
    else if (arriba === abajo) resumen = "Van parejos: cada uno arriba en " + arriba + " de " + tot + " ejes.";
    else {
      const quien = arriba > abajo ? nombre(cmpId) : j.nombre;
      const n = Math.max(arriba, abajo);
      resumen = quien + " va arriba en " + n + " de " + tot + " ejes" + (empate ? "; empatan en " + empate : "") + ".";
    }
  }
  const tabla = b ? `<div class="fifa-tabla">
      <span class="h">Eje</span><span class="h">${esc(j.nombre)}</span><span class="h">${esc(nombre(cmpId))}</span><span class="h">Dif</span>
      ${ATTRS.map(([k, txt], i) => {
        const va = a.hay[k] ? Math.round(vals[i] * 100) : null;
        const vb = b.hay[k] ? Math.round(valsB[i] * 100) : null;
        const d = (va !== null && vb !== null) ? vb - va : null;
        const col = d === null ? "#7a8b83" : (d > 0 ? colB : d < 0 ? colA : "#7a8b83");
        const dtxt = d === null ? "—" : (d > 0 ? "+" + d : String(d));
        return `<span class="l">${txt}</span><span class="v">${va === null ? "—" : va}</span><span class="v">${vb === null ? "—" : vb}</span><span class="v d" style="color:${col}">${dtxt}</span>`;
      }).join("")}
    </div>` : "";
  card.innerHTML = `<div class="fifa-top">
      <div>${avatarHTML(j.id, "av av-lg")}</div>
      <div class="fifa-nom"><b>${esc(j.nombre)}</b>
        <span>${s.partidos} partidos · ${s.pf} juegos a favor</span></div>
    </div>
    <div class="fifa-radar${b ? " cmp" : ""}">${radarSVG(vals, tenue, colA, b ? { vals: valsB, tenue: b.partidos < 5, color: colB, etiquetas: ATTRS.map(([, t]) => t) } : null)}${b ? "" : `
      <div class="fifa-ejes">${ATTRS.map(([k, txt], i) => `<span>${txt}<b>${a.hay[k] ? Math.round(vals[i] * 100) : "—"}</b></span>`).join("")}</div>`}
    </div>
    ${leyenda}
    <div class="fifa-cmp">
      <span class="fifa-cmp-t">Comparar con</span>
      <div class="chips">${otros.map(o => `<button type="button" class="chip${o.id === cmpId ? " cmp-on" : ""}" data-cmp="${o.id}" style="border-color:${colorJugador(o.id)};color:${colorJugador(o.id)}"><i class="cd" style="background:${colorJugador(o.id)}"></i>${esc(o.nombre)}</button>`).join("")}</div>
    </div>
    ${tabla}
    ${resumen ? `<p class="fifa-resumen">${esc(resumen)}</p>` : ""}
    <p class="muted small fifa-nota">Cada eje va de 0 a 100 comparado con el grupo: 100 es el mejor del grupo en ese atributo, 0 el peor. No hay máximos inventados. Un eje sin datos se dibuja al centro y se marca con un guion.</p>
    <p class="muted small fifa-nota"><b>${a.partidos}</b> ${a.partidos === 1 ? "partido entra" : "partidos entran"} en el cálculo${tenue ? " · con menos de cinco el dibujo es una referencia, no una conclusión" : ""}.</p>
    <div class="fifa-lista">${filas.map(([t, v]) => `<div class="lado-row"><span>${t}</span><b>${esc(v)}</b></div>`).join("")}</div>`;
  card.querySelectorAll("[data-cmp]").forEach(btn => {
    btn.onclick = () => {
      const o = btn.getAttribute("data-cmp");
      S.cmp = S.cmp || {};
      S.cmp[id] = S.cmp[id] === o ? null : o;
      const nuevo = tarjetaFifa(id);
      card.replaceWith(nuevo);
      animar(nuevo);
    };
  });
  return card;
}

/* ---------- vista: perfil ---------- */
function vistaJugador(id) {
  marcarTab("jugadores");
  const app = $("#app"); app.innerHTML = "";
  const j = jugador(id), s = S.stats.porJugador[id];
  if (!s) { app.appendChild(el("div", "empty", "Sin datos de ese jugador.")); return; }

  const volver = el("a", "volver", "‹ Jugadores");
  volver.href = "#/jugadores";
  app.appendChild(volver);
  app.appendChild(el("div", "sec", esc(j.nombre) + (j.tipo !== "fijo" ? ' <span class="tag">INVITADO</span>' : "")));
  const ficha = el("div", "card ficha");
  const datosFicha = [];
  if (j.altura) datosFicha.push(j.altura + " cm");
  if (j.peso) datosFicha.push(j.peso + " kg");
  if (j.lado) datosFicha.push("lado " + j.lado);
  if (j.categoria) datosFicha.push("categoría " + j.categoria);
  if (j.nivel) datosFicha.push(j.nivel);
  ficha.innerHTML = `<div class="ficha-top">${avatarHTML(j.id, "av av-lg")}
    <div><b class="ficha-nom">${esc(j.nombre)}</b>
      <span class="muted small">${datosFicha.length ? esc(datosFicha.join(" · ")) : "Sin ficha todavía"}</span></div></div>
    <button class="btn alt" id="editar-ficha" style="margin-top:12px">Editar ficha</button>`;
  app.appendChild(ficha);
  $("#editar-ficha").onclick = () => { location.hash = "#/mi-perfil/" + j.id; };
  const fifa = tarjetaFifa(id);
  if (fifa) app.appendChild(fifa);
  if (j.jugadas && j.jugadas.length) {
    app.appendChild(el("div", "sec", "Jugadas cómodas"));
    const cj = el("div", "card");
    cj.innerHTML = `<div class="chips">${j.jugadas.map(v => `<span class="chip on">${esc(v)}</span>`).join("")}</div>`;
    app.appendChild(cj);
  }
  const mp = mejorPareja(id);
  if (mp) {
    const cMp = el("div", "card");
    cMp.innerHTML = `<div class="lado-row"><span>Mejor pareja</span><b>${esc(mp.nom)} · ${mp.gan}-${mp.per} (${Math.round(mp.pct * 100)}%)</b></div>
      <p class="muted small" style="margin:6px 0 0">${mp.partidos} ${mp.partidos === 1 ? "partido juntos" : "partidos juntos"}; se cuentan los que tienen el detalle anotado.</p>`;
    app.appendChild(cMp);
  }
  const r = rachaJugador(id);
  const ganD = s.partGan || 0, perD = Math.max(0, (s.detalle || 0) - ganD);
  const sgD = s.setGanD || 0, spD = s.setPerD || 0;
  const cardR = el("div", "card rec");
  cardR.innerHTML = `<div class="rec-row"><div><b>${ganD}-${perD}</b><span>partidos ganados-perdidos</span></div>
    <div><b>${sgD}-${spD}</b><span>sets ganados-perdidos</span></div>
    <div><b>${r.mejor}</b><span>${r.mejor === 1 ? "domingo invicto seguido" : "domingos invictos seguidos"}</span></div></div>
    <p class="muted small" style="margin:8px 0 0">${r.enCurso > 0 ? "Racha viva: " + r.enCurso + (r.enCurso === 1 ? " domingo" : " domingos") + " seguidos ganando." : (r.corte ? "Racha cortada el " + fechaLarga(r.corte.fecha) + "." : "Todavía sin racha de domingos ganando.")}</p>
    <p class="muted small" style="margin:4px 0 0">Cuenta los partidos anotados con detalle; los domingos que solo tienen totales del papel no entran aquí.</p>`;
  app.appendChild(cardR);
  const g = el("div", "grid");
  g.appendChild(el("div", "stat", `<b>${n2(s.promPartido)}</b><span>Juegos por partido</span>`));
  g.appendChild(el("div", "stat", `<b>${n2(s.promSet)}</b><span>Juegos por set</span>`));
  g.appendChild(el("div", "stat", `<b>${s.pf}</b><span>A favor</span>`));
  g.appendChild(el("div", "stat", `<b>${s.pc}</b><span>Contra</span>`));
  g.appendChild(el("div", "stat", `<b class="${s.balance >= 0 ? "up" : "down"}">${s.balance > 0 ? "+" : ""}${s.balance}</b><span>Balance</span>`));
  g.appendChild(el("div", "stat", `<b>${s.partidos}</b><span>Partidos</span>`));
  app.appendChild(g);

  // drive y revés
  const L = s.lados || { drive: ladoNuevo(), reves: ladoNuevo(), sin: ladoNuevo() };
  const dd = cerrarLado(L.drive), rr = cerrarLado(L.reves);
  const conLado = dd.partidos + rr.partidos;
  app.appendChild(el("div", "sec", "Drive y revés"));
  if (!conLado) {
    const cardL = el("div", "card");
    cardL.innerHTML = `<p class="muted small" style="margin:0 0 4px">Todavía no hay partidos con el lado anotado. El lado se marca partido por partido al editar una jornada.</p>`;
    const b = el("button", "btn alt", "Anotar el lado de los partidos");
    b.onclick = () => {
      const ult = jornadasOrden(S.datos.jornadas).filter(x => x.partidos && x.partidos.length).slice(-1)[0];
      location.hash = ult ? "#/editar/" + ult.id : "#/jornadas";
    };
    cardL.appendChild(b);
    app.appendChild(cardL);
  } else {
    const wrap = el("div", "lados");
    [["Drive", dd], ["Revés", rr]].forEach(([txt, d]) => {
      const c = el("div", "lado-c");
      if (!d.partidos) {
        c.innerHTML = `<b class="lado-t">${txt}</b><p class="muted small" style="margin:8px 0 0">De ${txt.toLowerCase()} no ha jugado ningún partido con el lado anotado.</p>`;
        wrap.appendChild(c);
        return;
      }
      c.innerHTML = `<b class="lado-t">${txt}</b>
        <div class="lado-frase">Jugó ${d.partidos} y ganó ${d.partGan}</div>
        <div class="lado-row"><span>Porcentaje</span><b>${ladoPctTxt(d)}</b></div>
        <div class="lado-row"><span>Juegos a favor</span><b>${d.pf}</b></div>
        <div class="lado-row"><span>Juegos contra</span><b>${d.pc}</b></div>
        <div class="lado-row"><span>Juegos por partido</span><b>${n2(d.promPartido)}</b></div>
        ${d.conDur ? `<div class="lado-row"><span>Duración media</span><b>${minTxt(d.durMedia)}</b></div>` : ""}`;
      wrap.appendChild(c);
    });
    app.appendChild(wrap);
    const txt = resumenLados(dd, rr);
    const sinLado = L.sin.partidos;
    app.appendChild(el("p", "muted small", txt + (sinLado ? ` Quedan ${sinLado} partido${sinLado === 1 ? "" : "s"} sin lado anotado, que no entran en esta comparación.` : "")));
    app.appendChild(el("p", "muted small", "Cuenta solo los partidos con detalle y con el lado marcado. Los totales del papel y los partidos sin lado no entran."));
  }

  if (s.conDur) {
    app.appendChild(el("div", "sec", "Duración"));
    const gd = el("div", "grid");
    gd.appendChild(el("div", "stat", `<b>${Math.round(s.durMedia)} min</b><span>Duración media</span>`));
    gd.appendChild(el("div", "stat", `<b>${minTxt(s.minutos)}</b><span>Tiempo jugado</span>`));
    app.appendChild(gd);
    const cd = el("div", "card");
    let html = `<div class="lado-row"><span>Partido más largo</span><b>${minTxt(s.maxDur)}</b></div>
      ${s.pfDur ? `<div class="lado-row"><span>Minutos por juego</span><b>${n2(s.minutos / s.pfDur)}</b></div>` : ""}`;
    if (s.nGan) html += `<div class="lado-row"><span>Media en los que ganó</span><b>${minTxt(s.durGan)}</b></div>`;
    if (s.nPerd) html += `<div class="lado-row"><span>Media en los que perdió</span><b>${minTxt(s.durPerd)}</b></div>`;
    cd.innerHTML = html;
    app.appendChild(cd);
    app.appendChild(el("p", "muted small", `Cuenta los ${s.conDur} partidos con la duración anotada. La duración se carga al editar la jornada.`));
  }

  app.appendChild(el("div", "sec", "Insignias"));
  app.appendChild(vistaInsignias(id));

  // evolución
  const serie = [];
  jornadasOrden(S.datos.jornadas).forEach(jn => {
    const pts = (S.stats.porJornada[jn.id] || {})[id];
    if (pts != null) serie.push({ j: jn, pts });
  });
  if (serie.length) {
    app.appendChild(el("div", "sec", "Evolución"));
    const card = el("div", "card");
    const max = Math.max(...serie.map(x => x.pts), 1);
    const chart = el("div", "chart");
    serie.forEach(x => {
      const e = etiquetaJornada(x.j);
      const lab = x.j.fecha ? e.d + " " + e.m : (x.j.corto || "s/f");
      const h = Math.max(4, Math.round(x.pts / max * 100));
      chart.appendChild(el("div", "bar", `<b>${x.pts}</b><i style="height:${h}%"></i><span>${lab}</span>`));
    });
    card.appendChild(chart);
    app.appendChild(card);
    const prom = serie.reduce((a, x) => a + x.pts, 0) / serie.length;
    app.appendChild(el("p", "muted small", `Juegos ganados en cada jornada. Media: ${n2(prom)} por jornada. Las jornadas con más partidos suben solas, así que compara sobre todo el promedio por partido.`));
  }

  // partidos
  const partidos = [];
  S.datos.jornadas.forEach(jn => (jn.partidos || []).forEach(p => {
    const enA = p.a.includes(id), enB = p.b.includes(id);
    if (!enA && !enB) return;
    const i = enA ? 0 : 1;
    const rival = enA ? p.b : p.a;
    const compa = (enA ? p.a : p.b).filter(x => x !== id)[0];
    const pf = p.sets.reduce((a, x) => a + x[i], 0);
    const pc = p.sets.reduce((a, x) => a + x[1 - i], 0);
    const setsG = p.sets.filter(x => x[i] > x[1 - i]).length;
    const setsVista = p.sets.map(x => i === 0 ? [x[0], x[1]] : [x[1], x[0]]);
    partidos.push({ jn, p, compa, rival, pf, pc, gano: setsG * 2 > p.sets.length, sets: setsVista, i, lado: ladoDe(p, id) });
  }));
  if (partidos.length) {
    app.appendChild(el("div", "sec", "Partidos"));
    partidos.slice().reverse().forEach(x => {
      const e = etiquetaJornada(x.jn);
      const et = x.jn.fecha ? e.d + " " + e.m : (x.jn.corto || "s/f");
      app.appendChild(tarjetaPartido(x.p, { titulo: et, marca: id, cls: "chica" }));
    });
    app.appendChild(el("p", "muted small", "El trofeo marca la pareja que ganó el partido y el verde los juegos de cada set. Tu pareja va arriba."));
  }
}

/* ---------- API ---------- */
async function cargarDatos() {
  const api = (window.CONFIG && window.CONFIG.API_URL) || "";
  if (api) {
    try {
      const r = await fetch(api + "?action=datos&t=" + Date.now(), { cache: "no-store" });
      const j = await r.json();
      if (j && j.ok && j.datos) return { datos: j.datos, origen: "hoja" };
    } catch (e) { /* cae al archivo del repo */ }
  }
  try {
    const r = await fetch("data.json?x=" + Date.now(), { cache: "no-store" });
    const datos = await r.json();
    return { datos, origen: "repo" };
  } catch (e) {
    return { datos: window.DATOS_SEED, origen: "repo" };
  }
}

async function guardarJornada(jornada) {
  const api = (window.CONFIG && window.CONFIG.API_URL) || "";
  if (!api) {
    const local = JSON.parse(localStorage.getItem("padel_local") || "[]");
    local.push(jornada);
    localStorage.setItem("padel_local", JSON.stringify(local));
    return { ok: true, local: true };
  }
  const r = await fetch(api, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "guardar", jornada })
  });
  return await r.json();
}

/* ---------- modo Anotar ---------- */
function abrirModal(html) {
  const m = $("#modal");
  m.innerHTML = `<div class="sheet">${html}</div>`;
  m.hidden = false;
  return m;
}
function cerrarModal() { const m = $("#modal"); m.hidden = true; m.innerHTML = ""; }

function anotar() {
  location.hash = "#/anotar";
}

/* ---------- modo Anotar: ganador primero, tres pasos ---------- */
function anotarPartido(fechaPre) {
  marcarTab("");
  const app = $("#app"); app.innerHTML = "";
  const hoy = new Date();
  const isoHoy = hoy.getFullYear() + "-" + String(hoy.getMonth() + 1).padStart(2, "0") + "-" + String(hoy.getDate()).padStart(2, "0");
  const fecha = (fechaPre && /^\d{4}-\d{2}-\d{2}$/.test(fechaPre)) ? fechaPre : isoHoy;
  const conDetalle = (S.datos.jornadas || []).filter(j => j.partidos && j.partidos.length);
  const conFecha = conDetalle.filter(j => j.fecha).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
  const ultima = conFecha.slice(-1)[0] || conDetalle.slice(-1)[0];
  const ultimo = ultima ? ultima.partidos[ultima.partidos.length - 1] : null;
  const base = ultimo ? ultimo.a.concat(ultimo.b) : ["manu", "jero", "edw", "juancho"];
  const sel = new Set(base);
  let parejas = { a: ultimo ? ultimo.a.slice() : [], b: ultimo ? ultimo.b.slice() : [] };
  let ganador = null;
  let sets = [[null, null], [null, null]];
  let lados = {};
  const sembradasF = new Set();
  function claveParF(arr) { return arr.slice().sort().join("|"); }
  function sembrarLadosF(arr) {
    if (!arr || arr.length !== 2) return;
    const k = claveParF(arr);
    if (sembradasF.has(k)) return;
    sembradasF.add(k);
    if (arr.some(id => ladoValido(lados[id]))) return;
    const d0 = ladoDefecto(arr[0]), d1 = ladoDefecto(arr[1]);
    if (d0 && d1 && d0 !== d1) { lados[arr[0]] = d0; lados[arr[1]] = d1; }
  }
  let dur = null;
  let paso = 1;
  let abierto = false;

  function nombrePar(k) { return parejas[k].length === 2 ? nombrePareja(parejas[k]) : "Sin pareja"; }
  function cerrarParejas() {
    if (parejas.a.length === 2 && parejas.b.length === 2) return true;
    const ids = [...sel];
    if (ids.length !== 4) return false;
    parejas = { a: [ids[0], ids[1]], b: [ids[2], ids[3]] };
    return true;
  }
  function ganaA() {
    const a = sets.filter(x => x[0] != null && x[1] != null && x[0] > x[1]).length;
    const b = sets.filter(x => x[0] != null && x[1] != null && x[1] > x[0]).length;
    return a === b ? null : a > b;
  }
  function estadoMarcador() {
    const us = sets.filter(x => x[0] != null && x[1] != null);
    if (us.length < 2) return { ok: false, msg: "Faltan los juegos de al menos dos sets." };
    const iEmp = sets.findIndex(x => x[0] != null && x[1] != null && x[0] === x[1]);
    if (iEmp >= 0) return { ok: false, msg: "El set " + (iEmp + 1) + " va empatado: revisa los juegos." };
    const a = us.filter(x => x[0] > x[1]).length, b = us.filter(x => x[1] > x[0]).length;
    if (a === b) return { ok: false, msg: "El marcador va empatado: revisa los juegos." };
    const ganaA = a > b;
    if ((ganaA && ganador !== "a") || (!ganaA && ganador !== "b")) return { ok: false, msg: "Con estos juegos gana la otra pareja: revisa el marcador o vuelve atrás." };
    return { ok: true, msg: "El marcador cuadra con el ganador." };
  }

  function barra() {
    const nombres = ["¿Quién ganó?", "¿Cómo quedó?", "Así queda"];
    const b = el("div", "paso-barra");
    b.innerHTML = `<span class="paso-n">Paso ${paso} de 3 · ${nombres[paso - 1]}</span>
      <a class="paso-x" href="#/jornadas">Salir</a>`;
    return b;
  }

  function pintar() {
    app.innerHTML = "";
    app.appendChild(barra());
    if (paso === 1) return pintar1();
    if (paso === 2) return pintar2();
    return pintar3();
  }

  function pintar1() {
    cerrarParejas();
    app.appendChild(el("div", "pv-tit", "¿Quién ganó?"));
    app.appendChild(el("p", "muted small", "Toca la pareja que ganó. El marcador viene después."));
    const card = el("div", "card");
    [["a", "Pareja A"], ["b", "Pareja B"]].forEach(([k]) => {
      const listo = parejas[k].length === 2;
      const b = el("button", "pv-btn" + (ganador === k ? " on" : ""), `${esc(nombrePar(k))}<small>${listo ? (ganador === k ? "ganó ✓" : "") : "faltan jugadores"}</small>`);
      b.disabled = !listo;
      b.onclick = () => { ganador = k; paso = 2; pintar(); };
      card.appendChild(b);
    });
    app.appendChild(card);
    const cambiar = el("button", "btn alt", abierto ? "Ocultar jugadores y parejas" : "Cambiar jugadores y parejas");
    cambiar.onclick = () => { abierto = !abierto; pintar(); };
    app.appendChild(cambiar);
    if (abierto) {
      const c2 = el("div", "card");
      c2.innerHTML = `<label>¿Quiénes jugaron?</label><div class="chips" id="chips"></div>
        <div class="muted small" style="margin-top:10px">Las parejas se arman con los cuatro elegidos; si no, van los dos primeros contra los dos últimos.</div>`;
      app.appendChild(c2);
      const chips = c2.querySelector("#chips");
      S.datos.jugadores.forEach(j => {
        const b = el("button", "chip" + (sel.has(j.id) ? " on" : ""), esc(j.nombre));
        b.type = "button";
        b.onclick = () => {
          if (sel.has(j.id)) sel.delete(j.id); else sel.add(j.id);
          parejas = { a: parejas.a.filter(x => sel.has(x)), b: parejas.b.filter(x => sel.has(x)) };
          cerrarParejas();
          pintar();
        };
        chips.appendChild(b);
      });
      if (parejas.a.length === 2) {
        const c3 = el("div", "card");
        c3.innerHTML = `<label>Parejas</label>
          <div class="lp-row"><span class="lp-k">Pareja A</span><span class="muted small">${esc(nombrePar("a"))}</span></div>
          <div class="lp-row"><span class="lp-k">Pareja B</span><span class="muted small">${esc(nombrePar("b"))}</span></div>`;
        const inv = el("button", "btn alt", "Invertir parejas");
        inv.onclick = () => { const t = parejas.a; parejas.a = parejas.b; parejas.b = t; pintar(); };
        c3.appendChild(inv);
        app.appendChild(c3);
      }
    }
    const nota = el("div", "note", "El partido se suma a la jornada del " + fechaLarga(fecha) + ".");
    app.appendChild(nota);
  }

  function pintar2() {
    app.appendChild(el("div", "pv-tit", "¿Cómo quedó?"));
    app.appendChild(el("p", "muted small", "Anota los juegos de cada set. El que gana el partido va arriba."));
    const orden = ganador === "a" ? ["a", "b"] : ["b", "a"];
    const c = el("div", "card");
    c.innerHTML = `<div class="chips" style="margin:0 0 12px">
        <button class="chip" data-n="2">2 sets a 0</button>
        <button class="chip" data-n="3">2 sets a 1</button>
      </div>`;
    app.appendChild(c);
    const cardS = el("div", "card");
    orden.forEach(k => {
      const fila = el("div", "pv-srow");
      fila.appendChild(el("div", "pv-names", esc(nombrePar(k)) + (k === ganador ? ' <span class="win">GANA</span>' : "")));
      const box = el("div", "pv-step");
      sets.forEach((s2, i) => {
        const idx = k === "a" ? 0 : 1;
        const inp = el("input");
        inp.type = "tel"; inp.inputMode = "numeric"; inp.maxLength = 2;
        inp.value = s2[idx] == null ? "" : s2[idx];
        inp.setAttribute("aria-label", "juegos " + k + " set " + (i + 1));
        inp.oninput = () => {
          const v = parseInt(inp.value, 10);
          sets[i][idx] = isNaN(v) ? null : v;
          refrescarAviso();
        };
        box.appendChild(inp);
      });
      fila.appendChild(box);
      cardS.appendChild(fila);
    });
    const lbl = el("div", "pv-setlbl", sets.map((_, i) => "set " + (i + 1)).join(" · "));
    cardS.appendChild(lbl);
    app.appendChild(cardS);
    const av = el("div", "note");
    av.id = "aviso";
    app.appendChild(av);
    const seg2 = el("button", "btn", "Seguir");
    seg2.onclick = () => {
      const est = estadoMarcador();
      if (!est.ok) return toast(est.msg);
      paso = 3; pintar();
    };
    app.appendChild(seg2);
    function refrescarAviso() {
      const est = estadoMarcador();
      av.textContent = est.msg;
      av.className = "note" + (est.ok ? " ok" : "");
      seg2.disabled = !est.ok;
    }
    refrescarAviso();
    const atras = el("button", "btn alt", "Atrás");
    atras.onclick = () => { paso = 1; pintar(); };
    app.appendChild(atras);
    c.querySelectorAll(".chip").forEach(ch => {
      const n = Number(ch.dataset.n);
      ch.classList.toggle("on", sets.length === n);
      ch.onclick = () => {
        const prev = sets;
        sets = n === 3 ? [prev[0] || [null, null], prev[1] || [null, null], prev[2] || [null, null]] : [prev[0] || [null, null], prev[1] || [null, null]];
        pintar();
      };
    });
  }

  function partidoActual() {
    const us = sets.filter(x => x[0] != null && x[1] != null);
    const p = { a: parejas.a.slice(), b: parejas.b.slice(), sets: us.map(x => [x[0], x[1]]) };
    const l = {};
    parejas.a.concat(parejas.b).forEach(id => { if (ladoValido(lados[id])) l[id] = lados[id]; });
    if (Object.keys(l).length) p.lados = l;
    if (dur) p.dur = dur;
    return p;
  }

  function pintar3() {
    sembrarLadosF(parejas.a); sembrarLadosF(parejas.b);
    app.appendChild(el("div", "pv-tit", "Así queda"));
    app.appendChild(el("p", "muted small", "Última mirada antes de guardar."));
    app.appendChild(tarjetaPartido(partidoActual(), { titulo: fechaCorta(fecha).d + " " + fechaCorta(fecha).m }));
    const cardD = el("div", "card");
    cardD.innerHTML = `<label for="dur">Duración (minutos)</label>
      <input id="dur" type="tel" inputmode="numeric" maxlength="3" placeholder="min" value="${dur || ""}">
      <p class="muted small" style="margin:8px 0 0">Como la marca el reloj. Si no la sabes, déjala vacía.</p>`;
    app.appendChild(cardD);
    cardD.querySelector("#dur").oninput = (e) => {
      const v = parseInt(e.target.value, 10);
      dur = isFinite(v) && v > 0 ? v : null;
    };
    cardD.querySelector("#dur").onchange = () => pintar();
    const cardL = el("div", "card");
    cardL.innerHTML = `<b style="font-size:14px">Drive o revés, por jugador</b>
      <p class="muted small" style="margin:4px 0 8px">Toca quién jugó de drive en cada pareja; el otro queda de revés.</p>`;
    [["a", "Pareja A"], ["b", "Pareja B"]].forEach(([k, txt]) => {
      const fila = el("div", "lp-row");
      fila.appendChild(el("span", "lp-k", txt));
      fila.appendChild(segLado(parejas[k], lados, pintar));
      cardL.appendChild(fila);
    });
    app.appendChild(cardL);
    const bGuardar = el("button", "btn", "Guardar partido");
    bGuardar.onclick = async () => {
      bGuardar.disabled = true; bGuardar.textContent = "Guardando…";
      const existente = (S.datos.jornadas || []).find(j => j.fecha === fecha);
      const previos = existente && existente.partidos ? existente.partidos.map(p => Object.assign({}, p)) : [];
      const payload = { fecha, partidos: previos.concat([partidoActual()]) };
      if (existente && existente.id) payload.id = existente.id;
      const r = await guardarJornada(payload).catch(() => null);
      if (r && r.ok) {
        if (r.datos) aplicarDatos(r.datos);
        confeti();
        toast("Partido guardado");
        setTimeout(() => { location.hash = "#/jornada/" + (r.id || fecha); }, 700);
        return;
      }
      bGuardar.disabled = false; bGuardar.textContent = "Guardar partido";
      toast((r && r.error) || "No se pudo guardar");
    };
    app.appendChild(bGuardar);
    const atras = el("button", "btn alt", "Atrás");
    atras.onclick = () => { paso = 2; pintar(); };
    app.appendChild(atras);
  }

  pintar();
}

async function archivarJornadaRemota(id) {
  const api = (window.CONFIG && window.CONFIG.API_URL) || "";
  if (!api) {
    const j = (S.todas || []).find(x => x.id === id);
    if (j) j.archivada = true;
    return { ok: true, local: true };
  }
  const r = await fetch(api, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "archivar", id })
  });
  return await r.json();
}

async function recuperarJornadaRemota(id) {
  const api = (window.CONFIG && window.CONFIG.API_URL) || "";
  if (!api) {
    const j = (S.todas || []).find(x => x.id === id);
    if (j) delete j.archivada;
    return { ok: true, local: true };
  }
  const r = await fetch(api, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "recuperar", id })
  });
  return await r.json();
}

async function crearJugadorRemoto(j) {
  const api = (window.CONFIG && window.CONFIG.API_URL) || "";
  if (!api) {
    S.nombres[j.id] = j.nombre;
    S.datos.jugadores.push(Object.assign({ completo: j.nombre }, j));
    return { ok: true, local: true };
  }
  const r = await fetch(api, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "jugador", jugador: j })
  });
  return await r.json();
}

function editorJornada(pre) {
  marcarTab("");
  const app = $("#app"); app.innerHTML = "";
  const hoy = new Date();
  const iso = hoy.getFullYear() + "-" + String(hoy.getMonth() + 1).padStart(2, "0") + "-" + String(hoy.getDate()).padStart(2, "0");
  const editando = !!(pre && pre.id);
  const ids0 = pre && pre.partidos && pre.partidos.length
    ? [...new Set(pre.partidos.reduce((acc, p) => acc.concat(p.a, p.b), []))]
    : (pre && pre.ids ? pre.ids.slice() : ["manu", "jero", "edw", "juancho"]);
  const sel = new Set(ids0);
  const draft = pre && pre.partidos ? pre.partidos.map(p => {
    const o = {
      a: p.a.slice(), b: p.b.slice(),
      sets: (p.sets || []).map(x => [x[0], x[1]]),
      lados: Object.assign({}, p.lados || {})
    };
    if (durDe(p)) o.dur = durDe(p);
    return o;
  }) : [];
  let actual = { a: [], b: [] };
  let sets = [[null, null], [null, null]];
  let lados = {};
  const sembradas = new Set();
  function clavePar(arr) { return arr.slice().sort().join("|"); }
  function sembrarLados(arr) {
    if (arr.length !== 2) return;
    const k = clavePar(arr);
    if (sembradas.has(k)) return;
    sembradas.add(k);
    if (arr.some(id => ladoValido(lados[id]))) return;
    const d0 = ladoDefecto(arr[0]), d1 = ladoDefecto(arr[1]);
    if (d0 && d1 && d0 !== d1) { lados[arr[0]] = d0; lados[arr[1]] = d1; }
  }

  app.appendChild(el("div", "sec", editando ? "Editar jornada" : "Anotar jornada"));
  app.appendChild(el("p", "muted small", editando
    ? "1. Revisa parejas y juegos · 2. Marca de qué lado jugó cada uno · 3. Guardar."
    : "1. Elige quiénes jugaron · 2. Arma las parejas · 3. Anota los juegos · 4. Agrega el partido."));
  const card = el("div", "card");
  card.innerHTML = `
    <label for="fecha">Fecha</label>
    <input id="fecha" type="date" value="${(pre && pre.fecha) || iso}">
    <label>¿Quiénes jugaron?</label>
    <div class="chips" id="chips"></div>
    <div style="display:flex;gap:8px;margin-top:10px">
      <input id="nuevo" placeholder="Agregar invitado" style="flex:1">
      <button class="btn" id="add-inv" style="width:auto;margin:0;padding:11px 16px">+</button>
    </div>`;
  app.appendChild(card);

  const cardSug = el("div", "card");
  cardSug.id = "sug";
  app.appendChild(cardSug);

  const cardP = el("div", "card");
  cardP.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <b style="font-size:14px" id="num-p">Partido 1</b>
      <span class="muted small">Toca los nombres de abajo</span>
    </div>
    <div class="pairs" style="margin-top:12px">
      <div class="pair par-a"><h4><span class="dot a"></span>Pareja A <small id="na" class="cnt">0/2</small></h4><div class="who2" id="pa">Sin jugadores</div></div>
      <div class="pair par-b"><h4><span class="dot b"></span>Pareja B <small id="nb" class="cnt">0/2</small></h4><div class="who2" id="pb">Sin jugadores</div></div>
    </div>
    <div class="sets-ed" id="sets-ed"></div>
    <div class="lados-pick" id="lados-pick"></div>
    <div class="chips" id="pool" style="margin-top:10px"></div>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn alt" id="mas-set">+ Set</button>
      <button class="btn" id="add-p">Agregar partido</button>
    </div>`;
  app.appendChild(cardP);

  const cardL = el("div", "card pad0");
  cardL.id = "lista";
  app.appendChild(cardL);

  const cardS = el("div", "card");
  cardS.innerHTML = `<div id="estado" class="estado" hidden></div>
    <button class="btn" id="guardar">${editando ? "Guardar cambios" : "Guardar jornada"}</button>
    <p class="muted small" id="hint-guardar" style="margin:8px 0 0;text-align:center">Agrega al menos un partido para poder guardar.</p>
    <button class="btn alt" id="salir">${editando ? "Volver a la jornada" : "Salir de Anotar"}</button>`;
  app.appendChild(cardS);

  function pintarChips() {
    const c = $("#chips"); c.innerHTML = "";
    S.datos.jugadores.forEach(j => {
      const b = el("button", "chip" + (sel.has(j.id) ? " on" : ""), esc(j.nombre));
      b.onclick = () => {
        if (sel.has(j.id)) { sel.delete(j.id); actual.a = actual.a.filter(x => x !== j.id); actual.b = actual.b.filter(x => x !== j.id); }
        else sel.add(j.id);
        pintarChips(); pintarParejas();
      };
      c.appendChild(b);
    });
    pintarSugerencia();
  }

  function pintarSugerencia() {
    const box = $("#sug"); if (!box) return;
    const ids = [...sel];
    if (ids.length !== 4) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    const splits = [[[ids[0], ids[1]], [ids[2], ids[3]]], [[ids[0], ids[2]], [ids[1], ids[3]]], [[ids[0], ids[3]], [ids[1], ids[2]]]];
    const fuerza = par => (prom(par[0]) + prom(par[1])) / 2;
    let mejor = null;
    splits.forEach(sp => {
      const dif = Math.abs(fuerza(sp[0]) - fuerza(sp[1]));
      if (!mejor || dif < mejor.dif) mejor = { sp, dif };
    });
    const [A, B] = mejor.sp;
    box.innerHTML = `<b style="font-size:14px">Parejas sugeridas</b>
      <p class="muted small" style="margin:4px 0 10px">La más pareja según el promedio de cada uno. Puedes armarlas a mano si prefieres.</p>
      <div class="sug-par"><span>${esc(nombrePareja(A))}</span><b>${n1(fuerza(A))}</b></div>
      <div class="sug-par"><span>${esc(nombrePareja(B))}</span><b>${n1(fuerza(B))}</b></div>
      <button class="btn alt" id="usar-sug" style="margin-top:10px">Usar estas parejas</button>`;
    $("#usar-sug").onclick = () => {
      actual.a = A.slice(); actual.b = B.slice();
      pintarParejas();
      toast("Parejas puestas");
    };
  }

  function pintarJuegos() {
    const box = $("#sets-ed"); if (!box) return;
    box.innerHTML = "";
    box.appendChild(el("small", "seg-lbl", "Marcador por set"));
    const cab = el("div", "sed-hrow", `<span class="sed-set"></span><span class="sed-lab a">Pareja A</span><span class="sed-lab b">Pareja B</span><span></span>`);
    box.appendChild(cab);
    sets.forEach((s, i) => {
      const row = el("div", "sed-row");
      row.appendChild(el("span", "sed-set", "Set " + (i + 1)));
      [0, 1].forEach(idx => {
        const quien = idx === 0 ? "pareja A" : "pareja B";
        const w = el("div", "sed-step " + (idx === 0 ? "a" : "b"));
        const menos = el("button", "stp", "−");
        menos.type = "button";
        menos.setAttribute("aria-label", "quitar un juego a la " + quien + " en el set " + (i + 1));
        const num = el("button", "sed-n" + (s[idx] == null ? " vacio" : ""), s[idx] == null ? "–" : String(s[idx]));
        num.type = "button";
        num.title = "Toca para borrar";
        num.setAttribute("aria-label", "juegos de la " + quien + " en el set " + (i + 1) + ": " + (s[idx] == null ? "sin anotar" : s[idx]));
        const mas = el("button", "stp", "+");
        mas.type = "button";
        mas.setAttribute("aria-label", "sumar un juego a la " + quien + " en el set " + (i + 1));
        menos.onclick = () => { const v = s[idx]; sets[i][idx] = v == null ? null : Math.max(0, v - 1); pintarJuegos(); };
        mas.onclick = () => { const v = s[idx]; sets[i][idx] = v == null ? 1 : Math.min(9, v + 1); pintarJuegos(); };
        num.onclick = () => { sets[i][idx] = null; pintarJuegos(); };
        w.appendChild(menos); w.appendChild(num); w.appendChild(mas);
        row.appendChild(w);
      });
      if (i > 0) {
        const q = el("button", "qx", "×");
        q.type = "button";
        q.setAttribute("aria-label", "Quitar set " + (i + 1));
        q.title = "Quitar este set";
        q.onclick = () => { sets.splice(i, 1); pintarJuegos(); };
        row.appendChild(q);
      } else {
        row.appendChild(el("span", "qx-hueco", ""));
      }
      box.appendChild(row);
    });
    const us = sets.filter(x => x[0] != null && x[1] != null);
    const gA = us.filter(x => x[0] > x[1]).length, gB = us.filter(x => x[1] > x[0]).length;
    const res = el("div", "sed-res");
    if (!us.length) {
      res.innerHTML = `<span class="muted small">Toca + para armar el marcador de cada set.</span>`;
    } else {
      const marcador = sets.map(s => (s[0] == null && s[1] == null) ? null : `${s[0] == null ? "–" : s[0]}–${s[1] == null ? "–" : s[1]}`).filter(Boolean).join("   ");
      const quien = gA === gB ? "Marcador parejo" : (gA > gB ? "Va ganando Pareja A" : "Va ganando Pareja B");
      res.innerHTML = `<b>${marcador}</b><span class="muted small">${us.length} set${us.length === 1 ? "" : "s"} anotado${us.length === 1 ? "" : "s"} · ${quien}</span>`;
    }
    box.appendChild(res);
  }

  function pintarParejas() {
    const rot = (arr) => arr.length ? arr.map(nombre).join(" y ") : "Sin jugadores";
    $("#pa").textContent = rot(actual.a);
    $("#pb").textContent = rot(actual.b);
    const na = $("#na"), nb = $("#nb");
    if (na) na.textContent = actual.a.length + "/2";
    if (nb) nb.textContent = actual.b.length + "/2";
    pintarJuegos();
    const pool = $("#pool"); pool.innerHTML = "";
    const lleno = actual.a.length === 2 && actual.b.length === 2;
    [...sel].forEach(id => {
      const dentro = actual.a.includes(id) || actual.b.includes(id);
      const b = el("button", "chip" + (dentro ? " on" : "") + (lleno && !dentro ? " off" : ""), esc(nombre(id)));
      if (lleno && !dentro) { b.disabled = true; b.title = "Las dos parejas ya están completas"; }
      b.onclick = () => {
        const pasar = (desde, hacia) => {
          desde = desde.filter(x => x !== id);
          if (hacia.length < 2) hacia.push(id);
          else { const sale = hacia.pop(); hacia.push(id); desde.push(sale); }
          return [desde, hacia];
        };
        if (actual.a.includes(id)) [actual.a, actual.b] = pasar(actual.a, actual.b);
        else if (actual.b.includes(id)) [actual.b, actual.a] = pasar(actual.b, actual.a);
        else if (actual.a.length < 2) actual.a.push(id);
        else if (actual.b.length < 2) actual.b.push(id);
        else toast("Ya hay dos parejas; quita a alguien primero");
        pintarParejas();
      };
      pool.appendChild(b);
    });
    const enJuego = new Set(actual.a.concat(actual.b));
    Object.keys(lados).forEach(k => { if (!enJuego.has(k)) delete lados[k]; });
    pintarLados();
  }

  function pintarLados() {
    const box = $("#lados-pick"); if (!box) return;
    box.innerHTML = `<small class="seg-lbl">Quién juega de drive en cada pareja</small>`;
    [["a", "Pareja A"], ["b", "Pareja B"]].forEach(([k, txt]) => {
      const fila = el("div", "lp-row");
      fila.appendChild(el("span", "lp-k", txt));
      const arr = actual[k];
      if (arr.length) { sembrarLados(arr); fila.appendChild(segLado(arr, lados, pintarLados)); }
      else fila.appendChild(el("span", "muted small", "sin jugadores"));
      box.appendChild(fila);
    });
  }

  function pintarDraft() {
    const c = $("#lista"); c.innerHTML = "";
    const hg = $("#hint-guardar"); if (hg) hg.hidden = draft.length > 0;
    if (!draft.length) { c.appendChild(el("div", "empty", "Todavía no hay partidos. Arma las parejas, anota los juegos y toca Agregar partido.")); return; }
    draft.forEach((p, i) => {
      const setsA = p.sets.filter(s => s[0] > s[1]).length;
      const ganaA = setsA * 2 > p.sets.length;
      const conJuegos = p.sets.some(s => s[0] != null || s[1] != null);
      const vSet = (v) => (v == null ? "–" : v);
      if (!p.lados) p.lados = {};
      const row = el("div", "partido", `
        <div class="dp-num">Partido ${i + 1}</div>
        <div class="prow"><div class="names ${ganaA ? "" : "lose"}">${nombresConLado(p.a, p.lados)}</div>
          <div class="sets">${conJuegos ? p.sets.map(s => `<span class="set ${s[0] > s[1] ? "w" : ""}">${vSet(s[0])}</span>`).join("") : '<span class="muted small">sin juegos</span>'}</div></div>
        <div class="prow" style="margin-top:4px"><div class="names ${ganaA ? "lose" : ""}">${nombresConLado(p.b, p.lados)}</div>
          <div class="sets">${conJuegos ? p.sets.map(s => `<span class="set ${s[1] > s[0] ? "w" : ""}">${vSet(s[1])}</span>`).join("") : ""}</div></div>
        <div class="lados-pick">
          <div class="lp-row"><span class="lp-k">Pareja A</span></div>
          <div class="lp-row"><span class="lp-k">Pareja B</span></div>
        </div>
        <div class="mc-dur"><span class="lp-k">Duración</span><input class="dur" type="tel" inputmode="numeric" maxlength="3" placeholder="min" value="${p.dur ? p.dur : ""}"><small>minutos</small></div>
        <button class="btn alt quitar" style="margin-top:8px;padding:8px;font-size:12px">Quitar</button>`);
      const lp = row.querySelectorAll(".lp-row");
      lp[0].appendChild(segLado(p.a, p.lados, pintarDraft));
      lp[1].appendChild(segLado(p.b, p.lados, pintarDraft));
      row.querySelector(".dur").oninput = (ev) => {
        const v = parseInt(ev.target.value, 10);
        if (!isFinite(v) || v <= 0) delete p.dur; else p.dur = v;
      };
      row.querySelector(".quitar").onclick = () => { draft.splice(i, 1); pintarDraft(); $("#num-p").textContent = "Partido " + (draft.length + 1); };
      c.appendChild(row);
    });
  }

  $("#add-inv").onclick = async () => {
    const v = $("#nuevo").value.trim();
    if (!v) return;
    const id = v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
    if (!id) return toast("Escribe un nombre");
    if (S.datos.jugadores.find(j => j.id === id)) {
      sel.add(id); $("#nuevo").value = ""; pintarChips(); pintarParejas(); return;
    }
    const btn = $("#add-inv");
    btn.disabled = true; btn.textContent = "…";
    const r = await crearJugadorRemoto({ id, nombre: v, tipo: "invitado" }).catch(() => null);
    btn.disabled = false; btn.textContent = "+";
    if (r && r.ok && r.datos) {
      aplicarDatos(r.datos);
      toast("Invitado agregado");
    } else {
      S.datos.jugadores.push({ id, nombre: v, completo: v, tipo: "invitado" });
      S.nombres[id] = v;
      toast("Se anota, pero el nombre no quedó guardado en la hoja");
    }
    sel.add(id); $("#nuevo").value = ""; pintarChips(); pintarParejas();
  };
  $("#mas-set").onclick = () => { if (sets.length < 3) { sets.push([null, null]); pintarJuegos(); } };
  $("#hint-guardar").hidden = true;
  $("#add-p").onclick = () => {
    if (actual.a.length !== 2 || actual.b.length !== 2) return toast("Faltan jugadores en alguna pareja");
    const usados = sets.filter(s => s[0] != null && s[1] != null);
    if (usados.length < 2) return toast("Faltan los juegos de al menos dos sets");
    const ladoP = {};
    actual.a.concat(actual.b).forEach(id => { if (ladoValido(lados[id])) ladoP[id] = lados[id]; });
    draft.push({ a: actual.a.slice(), b: actual.b.slice(), sets: usados.map(s => [s[0], s[1]]), lados: ladoP });
    sets = [[null, null], [null, null]];
    lados = {};
    sembradas.clear();
    pintarDraft(); pintarParejas();
    $("#num-p").textContent = "Partido " + (draft.length + 1);
    toast("Partido agregado");
  };
  $("#guardar").onclick = async () => {
    if (!draft.length) return toast("Agrega al menos un partido");
    const limpios = draft.map(p => {
      const o = { a: p.a.slice(), b: p.b.slice(), sets: p.sets.map(x => [x[0], x[1]]) };
      if (p.dur) o.dur = p.dur;
      const l = {};
      p.a.concat(p.b).forEach(id => { if (ladoValido(p.lados && p.lados[id])) l[id] = p.lados[id]; });
      if (Object.keys(l).length) o.lados = l;
      const nom = {};
      p.a.concat(p.b).forEach(id => { if (!S.datos.jugadores.find(j => j.id === id) && S.nombres[id]) nom[id] = S.nombres[id]; });
      if (Object.keys(nom).length) o.nombres = nom;
      return o;
    });
    const jornada = { fecha: $("#fecha").value || null, partidos: limpios };
    if (pre && pre.id) jornada.id = pre.id;
    const yaHabia = !!jornada.fecha && (S.datos.jornadas || []).some(j => j.fecha === jornada.fecha);
    const est = $("#estado");
    if (est) { est.className = "estado"; est.textContent = "Guardando…"; }
    $("#guardar").disabled = true; $("#guardar").textContent = "Guardando…";
    const antesInsig = insigniasLogradas();
    const r = await guardarJornada(jornada).catch(() => null);
    $("#guardar").disabled = false; $("#guardar").textContent = "Guardar jornada";
    if (r && r.ok) {
      if (r.local) {
        toast("Guardado en este teléfono");
        draft.length = 0; pintarDraft(); $("#num-p").textContent = "Partido 1";
      } else {
        if (est) { est.className = "estado ok"; est.textContent = yaHabia ? "Actualizado ✓" : "Guardado ✓"; }
        confeti();
        toast(yaHabia ? "Actualicé la jornada de esa fecha" : "Jornada guardada");
        if (r.datos) {
          aplicarDatos(r.datos);
          const clave = x => x.id + "|" + x.fam + "|" + x.niv;
          const yaEstaban = new Set(antesInsig.map(clave));
          S.nuevas = insigniasLogradas().filter(x => !yaEstaban.has(clave(x)))
            .map(x => ({ nombre: x.nombre, jugador: nombre(x.id) }));
          draft.length = 0;
          const jid = r.id || (pre && pre.id) || ((r.datos.jornadas || []).slice(-1)[0] || {}).id;
          setTimeout(() => { location.hash = jid ? "#/jornada/" + jid : "#/jornadas"; }, 900);
          return;
        }
        setTimeout(() => { location.hash = "#/jornadas"; }, 900); return;
      }
    } else {
      const msg = (r && r.error) || "No se pudo guardar. Revisa la conexión e intenta otra vez.";
      if (est) { est.className = "estado error"; est.textContent = msg; }
      toast(msg);
    }
  };
  $("#salir").onclick = () => { location.hash = (pre && pre.id) ? "#/jornada/" + pre.id : "#/ranking"; };

  pintarChips(); pintarDraft(); pintarParejas();
  $("#num-p").textContent = "Partido " + (draft.length + 1);
}



/* ---------- avatares ---------- */
const AV_COL = ["#0f3d2e", "#b8791f", "#2f6f8f", "#7a4b8f", "#8a4b3f", "#3f6f4b"];
function colorDe(id) {
  const lista = (S.datos && S.datos.jugadores) || [];
  const i = lista.findIndex(j => j.id === id);
  if (i >= 0) return AV_COL[i % AV_COL.length];
  let h = 0;
  for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) % 997;
  return AV_COL[h % AV_COL.length];
}
function comprimirFoto(file, lado) {
  return new Promise((ok, mal) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const min = Math.min(img.width, img.height);
        const sx = (img.width - min) / 2, sy = (img.height - min) / 2;
        const c = document.createElement("canvas");
        c.width = lado; c.height = lado;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, sx, sy, min, min, 0, 0, lado, lado);
        ok(c.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = () => mal(new Error("No pude leer la imagen"));
      img.src = fr.result;
    };
    fr.onerror = () => mal(new Error("No pude leer el archivo"));
    fr.readAsDataURL(file);
  });
}

function esFotoValida(v) {
  return typeof v === "string" && (/^data:image\/[a-z+]+;base64,/i.test(v) || /^https?:\/\//i.test(v));
}

function avatarHTML(id, cls) {
  const j = jugador(id);
  const c = cls || "av";
  const ini = (j && j.nombre ? j.nombre : "?").trim().charAt(0).toUpperCase();
  const color = colorDe(id);
  const base = `<span class="${c} av-t" style="background:${color}">${esc(ini)}</span>`;
  if (!j || !esFotoValida(j.foto)) return base;
  return `<span class="avwrap">${base}<img class="${c} av-img" src="${esc(j.foto)}" alt="${esc(j.nombre)}" onerror="this.remove()"></span>`;
}

/* ---------- microinteracciones ---------- */
function sinMovimiento() {
  return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

function esqueleto() {
  $("#app").innerHTML = `<div class="skel">
    <div class="sk w60"></div><div class="sk card-sk"></div><div class="sk card-sk"></div><div class="sk card-sk"></div></div>`;
}

function confeti() {
  if (sinMovimiento()) return;
  const box = el("div", "confeti");
  const col = ["#0f3d2e", "#c9a25a", "#7ac943", "#f2f7f4"];
  for (let i = 0; i < 26; i++) {
    const s = el("span");
    s.style.left = (Math.random() * 100) + "%";
    s.style.background = col[i % col.length];
    s.style.animationDelay = (Math.random() * 0.3) + "s";
    s.style.transform = "rotate(" + Math.round(Math.random() * 360) + "deg)";
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 1700);
}

function animar(root) {
  if (sinMovimiento()) return;
  root.querySelectorAll(".big").forEach(n => {
    const em = n.querySelector("em");
    const txt = (em ? n.textContent.replace(em.textContent, "") : n.textContent).trim();
    const val = parseFloat(txt.replace(",", "."));
    if (isNaN(val)) return;
    const conDec = /[.,]\d/.test(txt);
    const signo = txt.startsWith("+") ? "+" : "";
    const suf = em ? em.outerHTML : "";
    const t0 = performance.now(), dur = 520;
    const paso = (t) => {
      const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
      const v = val * e;
      n.innerHTML = signo + (conDec ? n2(v) : String(Math.round(v))) + suf;
      if (k < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  });
  root.querySelectorAll(".stat b").forEach(n => {
    const raw = n.textContent.trim();
    const mm = raw.match(/^([+-]?)(\d+)(?:[.,](\d+))?$/);
    if (!mm || raw.length > 7) return;
    const pre = mm[1], dec = (mm[3] || "").length;
    const val = parseFloat(mm[2] + (dec ? "." + mm[3] : ""));
    if (isNaN(val)) return;
    const t0 = performance.now(), dur = 480;
    const paso = (t) => {
      const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
      const v = val * e;
      n.textContent = pre + (dec ? v.toFixed(dec) : String(Math.round(v)));
      if (k < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  });
  root.querySelectorAll(".bar i").forEach(i => {
    const h = i.style.height || "0%";
    i.style.height = "0%";
    requestAnimationFrame(() => { i.style.height = h; });
  });
}




/* ---------- vista: cruces sugeridos ---------- */
function prom(id) {
  const s = S.stats.porJugador[id];
  return s && s.partidos ? s.promPartido : 0;
}
function fuerzaPareja(p) { return (prom(p[0]) + prom(p[1])) / 2; }

function todosLosCruces(ids) {
  const out = [];
  if (ids.length === 4) {
    const [a, b, c, d] = ids;
    out.push({ a: [a, b], b: [c, d] });
    out.push({ a: [a, c], b: [b, d] });
    out.push({ a: [a, d], b: [b, c] });
  } else if (ids.length === 5) {
    for (let r = 0; r < 3; r++) {
      const descansa = ids[r];
      const o = ids.filter(x => x !== descansa);
      out.push({ a: [o[0], o[1]], b: [o[2], o[3]], descansa });
    }
  } else {
    for (let r = 0; r < 3; r++) {
      const g = [0, 1, 2, 3].map(k => ids[(r * 2 + k) % ids.length]);
      const descansan = ids.filter(x => g.indexOf(x) < 0);
      out.push({ a: [g[0], g[1]], b: [g[2], g[3]], descansan });
    }
  }
  return out;
}

function conDiferencia(c) {
  const fa = fuerzaPareja(c.a), fb = fuerzaPareja(c.b);
  return Object.assign({}, c, { fa, fb, dif: Math.abs(fa - fb) });
}

function textoDiferencia(c) {
  if (c.dif < 0.75) return "parejo";
  const fav = c.fa > c.fb ? c.a : c.b;
  return "favorito " + nombrePareja(fav) + " por " + n2(c.dif) + " juegos";
}

function vistaCruces() {
  marcarTab("jugadores");
  const app = $("#app"); app.innerHTML = "";
  const sel = new Set(S.datos.jugadores.filter(j => j.tipo === "fijo").map(j => j.id));
  let orden = [];

  app.appendChild(el("div", "sec", "Cruces del domingo"));
  const card = el("div", "card");
  card.innerHTML = `<label>¿Quiénes vinieron?</label><div class="chips" id="cc"></div>
    <p class="muted small" style="margin:10px 0 0">Con 4 salen los tres cruces de la rotación completa. Con 5, uno descansa en cada partido.</p>`;
  app.appendChild(card);

  const cont = el("div", "card pad0");
  app.appendChild(cont);
  const pie = el("div", "card");
  pie.innerHTML = `<button class="btn" id="usar">Usar este orden al anotar</button>
    <details class="crit"><summary>Cómo se ordenan</summary>
      <p>Se calcula la fuerza de cada pareja con el promedio de juegos por partido de sus dos jugadores. Arranca el cruce más desigual y cierra el más parejo. Con cuatro jugadores son siempre los mismos tres cruces: lo que cambia es el orden.</p>
    </details>`;
  app.appendChild(pie);

  function pintarChips() {
    const c = $("#cc"); c.innerHTML = "";
    S.datos.jugadores.forEach(j => {
      const b = el("button", "chip" + (sel.has(j.id) ? " on" : ""), esc(j.nombre));
      b.onclick = () => {
        if (sel.has(j.id)) sel.delete(j.id); else sel.add(j.id);
        pintarChips(); recomputar();
      };
      c.appendChild(b);
    });
  }

  function idsSel() { return S.datos.jugadores.map(j => j.id).filter(id => sel.has(id)); }

  function pintar() {
    cont.innerHTML = "";
    if (!orden.length) return;
    orden.forEach((c, i) => {
      const tot = (c.fa + c.fb) || 1;
      const pa = Math.round((c.fa / tot) * 100);
      const tag = c.dif < 0.75 ? '<span class="cru-tag par">parejo</span>'
        : '<span class="cru-tag fav">favorito ' + esc(nombrePareja(c.fa > c.fb ? c.a : c.b)) + ' por ' + n1(c.dif) + (c.dif === 1 ? " juego" : " juegos") + '</span>';
      const row = el("div", "cruce");
      row.innerHTML = `
        <div class="cru-head"><span class="cru-num">Partido ${i + 1}</span>${tag}</div>
        <div class="cru-p"><b>${esc(nombrePareja(c.a))}</b></div>
        <div class="cru-vs">vs</div>
        <div class="cru-p"><b>${esc(nombrePareja(c.b))}</b></div>
        <div class="cru-bar"><span class="ba" style="width:${pa}%"></span><span class="bb" style="width:${100 - pa}%"></span></div>
        <div class="cru-foot">
          <span class="cru-rest">${c.descansa ? "Descansa " + esc(nombre(c.descansa)) : (c.descansan ? "Descansan " + esc(c.descansan.map(nombre).join(" y ")) : "")}</span>
          <span class="cru-acc">
            <button class="ord" data-d="-1" ${i === 0 ? "disabled" : ""}>↑ Subir</button>
            <button class="ord" data-d="1" ${i === orden.length - 1 ? "disabled" : ""}>↓ Bajar</button>
          </span>
        </div>`;
      row.querySelectorAll(".ord").forEach(b => {
        b.onclick = () => {
          const d = parseInt(b.dataset.d, 10), j = i + d;
          if (j < 0 || j >= orden.length) return;
          const t = orden[j]; orden[j] = orden[i]; orden[i] = t;
          pintar();
        };
      });
      cont.appendChild(row);
    });
  }

  function recomputar() {
    const ids = idsSel();
    if (ids.length < 4 || ids.length > 6) {
      orden = [];
      cont.innerHTML = "";
      cont.appendChild(el("div", "empty", ids.length < 4 ? "Elige al menos 4 jugadores." : "Con más de 6 no armo cruces."));
      return;
    }
    orden = todosLosCruces(ids).map(conDiferencia).sort((x, y) => y.dif - x.dif);
    pintar();
  }

  $("#usar").onclick = () => {
    const ids = idsSel();
    if (!orden.length) return toast("Elige 4 o 5 jugadores");
    editorJornada({ ids, partidos: orden.map(c => ({ a: c.a, b: c.b })) });
  };

  pintarChips();
  recomputar();
}




/* ---------- parejas, cara a cara y rachas ---------- */
function statsParejas() {
  const map = new Map();
  S.datos.jornadas.forEach(j => (j.partidos || []).forEach(p => {
    [["a", 0], ["b", 1]].forEach(([k, i]) => {
      const ids = p[k].slice().sort();
      const key = ids.join("|");
      const r = map.get(key) || { ids, gan: 0, per: 0, pf: 0, pc: 0, partidos: 0 };
      const sg = p.sets.filter(st => st[i] > st[1 - i]).length;
      const sp = p.sets.length - sg;
      if (sg > sp) r.gan++; else r.per++;
      p.sets.forEach(st => { r.pf += st[i]; r.pc += st[1 - i]; });
      r.partidos++;
      map.set(key, r);
    });
  }));
  return [...map.values()].sort((a, b) => (b.pf - b.pc) - (a.pf - a.pc) || (b.gan - b.per) - (a.gan - a.per) || b.pf - a.pf);
}

function caraACara() {
  const jugadores = S.datos.jugadores.filter(j => S.stats.porJugador[j.id] && S.stats.porJugador[j.id].partidos);
  const m = {};
  jugadores.forEach(a => { m[a.id] = {}; jugadores.forEach(b => { if (a.id !== b.id) m[a.id][b.id] = { g: 0, p: 0 }; }); });
  S.datos.jornadas.forEach(j => (j.partidos || []).forEach(p => {
    const aWon = p.sets.filter(st => st[0] > st[1]).length > p.sets.filter(st => st[1] > st[0]).length;
    p.a.forEach(ia => p.b.forEach(ib => {
      if (!m[ia] || !m[ia][ib]) return;
      if (aWon) { m[ia][ib].g++; m[ib][ia].p++; } else { m[ia][ib].p++; m[ib][ia].g++; }
    }));
  }));
  return { jugadores, m };
}

function rachaJugador(id) {
  const doms = jornadasOrden(S.datos.jornadas).map(j => {
    let g = 0, p = 0;
    (j.partidos || []).forEach(m => {
      const enA = m.a.indexOf(id) >= 0, enB = m.b.indexOf(id) >= 0;
      if (!enA && !enB) return;
      const i = enA ? 0 : 1;
      const sg = m.sets.filter(st => st[i] > st[1 - i]).length;
      const sp = m.sets.length - sg;
      if (sg > sp) g++; else p++;
    });
    return { j, g, p };
  }).filter(x => x.g + x.p > 0);
  let mejor = 0, actual = 0, corte = null;
  doms.forEach(x => {
    if (x.g > 0 && x.p === 0) { actual++; if (actual > mejor) mejor = actual; }
    else { if (actual > 0 && !corte) corte = x.j; actual = 0; }
  });
  const enCurso = actual;
  return { mejor, enCurso, corte };
}

/* ---------- crónica como imagen ---------- */
function lienzoCronica(j, pts) {
  const cv = document.createElement("canvas");
  const ALTO = 1360, BANDA = 1226;
  cv.width = 1080; cv.height = ALTO;
  const g = cv.getContext("2d");
  const VERDE = "#0f3d2e", LIMA = "#c8f169", BLANCO = "#f4f7f5", GRIS = "#9fb6ad";
  g.fillStyle = VERDE; g.fillRect(0, 0, 1080, ALTO);
  g.fillStyle = LIMA; g.fillRect(0, 0, 1080, 14);
  const F = (w, sz) => w + " " + sz + "px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
  const txt = (t, x, y, w, sz, col, align) => { g.font = F(w, sz); g.fillStyle = col; g.textAlign = align || "left"; g.fillText(t, x, y); };
  const linea = (y) => { g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = 2; g.beginPath(); g.moveTo(80, y); g.lineTo(1000, y); g.stroke(); };

  txt("PÁDEL PITUKOS", 80, 120, "800", 38, LIMA);
  txt(tituloJornada(j), 80, 196, "800", 58, BLANCO);
  linea(232);

  const ids = Object.keys(pts || {}).sort((a, b) => pts[b] - pts[a]);
  let y = 300;
  if (ids.length) {
    txt("GANADOR DEL DOMINGO", 80, y, "700", 28, GRIS);
    txt(nombre(ids[0]), 80, y + 82, "800", 78, BLANCO);
    txt(pts[ids[0]] + " juegos", 1000, y + 82, "800", 52, LIMA, "right");
    y += 160;
  }

  const ps = j.partidos || [];
  if (ps.length) {
    const parejas = {};
    ps.forEach(p => [["a", 0], ["b", 1]].forEach(([k, i]) => {
      const key = p[k].slice().sort().join("|");
      const r = parejas[key] || (parejas[key] = { ids: p[k], g: 0, p: 0, dif: 0 });
      const sg = p.sets.filter(st => st[i] > st[1 - i]).length;
      const sp = p.sets.length - sg;
      if (sg > sp) r.g++; else r.p++;
      p.sets.forEach(st => { r.dif += st[i] - st[1 - i]; });
    }));
    const mejor = Object.values(parejas).sort((a, b) => (b.g - b.p) - (a.g - a.p) || b.dif - a.dif)[0];
    if (mejor) {
      linea(y); y += 52;
      txt("MEJOR PAREJA", 80, y, "700", 28, GRIS);
      txt(nombrePareja(mejor.ids), 80, y + 74, "800", 60, BLANCO);
      txt(mejor.g + "-" + mejor.p + " en partidos · " + (mejor.dif > 0 ? "+" + mejor.dif : mejor.dif) + " en juegos", 80, y + 128, "600", 32, LIMA);
      y += 190;
    }
    let apr = null;
    ps.forEach(p => {
      const dif = Math.abs(p.sets.reduce((a, st) => a + st[0] - st[1], 0));
      if (!apr || dif < apr.dif) apr = { p, dif };
    });
    if (apr) {
      const p = apr.p;
      linea(y); y += 52;
      txt("PARTIDO MÁS APRETADO", 80, y, "700", 28, GRIS);
      y += 62;
      [[p.a, 0], [p.b, 1]].forEach(([ids2, i]) => {
        const sg = p.sets.filter(st => st[i] > st[1 - i]).length;
        const gana = sg * 2 > p.sets.length;
        txt(nombrePareja(ids2), 80, y, "800", 40, gana ? BLANCO : "#c9d6d0");
        txt(p.sets.map(st => st[i]).join("  "), 1000, y, "800", 44, gana ? LIMA : GRIS, "right");
        y += 56;
      });
      y += 6;
    }
  }

  if (ids.length) {
    linea(y + 10); y += 66;
    txt("JUEGOS DEL DÍA", 80, y, "700", 28, GRIS);
    y += 56;
    const paso = Math.min(46, Math.max(26, Math.floor((BANDA - 46 - y) / Math.max(1, ids.length - 1))));
    ids.forEach(id => {
      txt(nombre(id), 80, y, "700", 34, BLANCO);
      txt(String(pts[id]), 1000, y, "800", 34, LIMA, "right");
      y += paso;
    });
  }

  // banda inferior: llamado a registrarse
  g.fillStyle = LIMA; g.fillRect(0, BANDA, 1080, ALTO - BANDA);
  g.fillStyle = "rgba(15,61,46,.22)"; g.fillRect(0, BANDA, 1080, 3);
  const cta = "Registra los partidos con tus amigos en Pádel Free";
  let tam = 44;
  g.font = F("800", tam);
  while (g.measureText(cta).width > 920 && tam > 22) { tam -= 2; g.font = F("800", tam); }
  g.fillStyle = VERDE; g.textAlign = "center";
  g.fillText(cta, 540, BANDA + Math.round((ALTO - BANDA) / 2) + 16);
  g.textAlign = "left";
  return cv;
}

function compartirCronica(j, pts) {
  const cv = lienzoCronica(j, pts);
  cv.toBlob(async (blob) => {
    if (!blob) { toast("No se pudo crear la imagen"); return; }
    const file = new File([blob], "cronica-" + (j.fecha || j.id) + ".png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "Crónica del domingo" }); return; } catch (e) { /* el usuario canceló */ }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast("Imagen descargada");
  }, "image/png");
}

/* ---------- crónica del domingo ---------- */
function cronica(j, pts) {
  const ids = Object.keys(pts || {}).sort((a, b) => pts[b] - pts[a]);
  if (!ids.length) return null;
  const lineas = [], texto = [];
  const g = ids[0];
  lineas.push(`<b>Ganador del domingo:</b> ${esc(nombre(g))}, ${pts[g]} juegos.`);
  texto.push("Ganador del domingo: " + nombre(g) + ", " + pts[g] + " juegos.");
  const ps = j.partidos || [];
  if (ps.length) {
    const parejas = {};
    ps.forEach(p => [["a", 0], ["b", 1]].forEach(([k, i]) => {
      const key = p[k].slice().sort().join("|");
      const r = parejas[key] || (parejas[key] = { ids: p[k], g: 0, p: 0, dif: 0 });
      const sg = p.sets.filter(st => st[i] > st[1 - i]).length;
      const sp = p.sets.length - sg;
      if (sg > sp) r.g++; else r.p++;
      p.sets.forEach(st => { r.dif += st[i] - st[1 - i]; });
    }));
    const mejor = Object.values(parejas).sort((a, b) => (b.g - b.p) - (a.g - a.p) || b.dif - a.dif)[0];
    if (mejor) {
      lineas.push(`<b>Mejor pareja:</b> ${esc(nombrePareja(mejor.ids))}, ${mejor.g}-${mejor.p} en partidos y ${mejor.dif > 0 ? "+" + mejor.dif : mejor.dif} en juegos.`);
      texto.push("Mejor pareja: " + nombrePareja(mejor.ids) + ", " + mejor.g + "-" + mejor.p + " en partidos.");
    }
    let apretado = null;
    ps.forEach(p => {
      const dif = Math.abs(p.sets.reduce((a, st) => a + st[0] - st[1], 0));
      if (!apretado || dif < apretado.dif) apretado = { p, dif };
    });
    if (apretado) {
      const p = apretado.p;
      const marc = p.sets.map(st => st[0] + "-" + st[1]).join(" ");
      lineas.push(`<b>Partido más apretado:</b> ${esc(nombrePareja(p.a))} vs ${esc(nombrePareja(p.b))}, ${marc}.`);
      texto.push("Partido más apretado: " + nombrePareja(p.a) + " vs " + nombrePareja(p.b) + ", " + marc + ".");
    }
  }
  const nuevas = S.nuevas || [];
  if (nuevas.length) {
    lineas.push(`<b>Insignias nuevas:</b> ${nuevas.map(n => esc(n.nombre) + " de " + esc(n.jugador)).join(" · ")}.`);
    texto.push("Insignias nuevas: " + nuevas.map(n => n.nombre + " de " + n.jugador).join(", ") + ".");
  }
  return { lineas, texto: texto.join("\n") };
}

function insigniasLogradas() {
  const out = [];
  Object.keys(INSIG).forEach(fam => {
    const def = INSIG[fam];
    Object.keys(S.stats.porJugador || {}).forEach(id => {
      const v = metricasInsignias(id)[fam] || 0;
      def.niveles.forEach(niv => { if (v >= niv) out.push({ id, fam, niv, nombre: def.nombre + " " + niv }); });
    });
  });
  return out;
}

/* ---------- récords del grupo ---------- */
function recordsGrupo() {
  const out = [];
  let largo = null, remontada = null;
  jornadasOrden(S.datos.jornadas).forEach(j => (j.partidos || []).forEach(p => {
    const juegos = p.sets.reduce((a, st) => a + st[0] + st[1], 0);
    if (!largo || juegos > largo.juegos) largo = { juegos, p, j };
    const sgA = p.sets.filter(st => st[0] > st[1]).length;
    const ganaA = sgA * 2 > p.sets.length;
    const ganoPrimerSet = p.sets[0][0] > p.sets[0][1] ? "a" : "b";
    const gana = ganaA ? "a" : "b";
    if (ganoPrimerSet !== gana) {
      const setsAbajo = p.sets.filter(st => (gana === "a" ? st[0] > st[1] : st[1] > st[0])).length;
      if (!remontada || setsAbajo > remontada.setsAbajo) remontada = { setsAbajo, p, j, gana };
    }
  }));
  if (largo) out.push({
    titulo: "Partido más largo",
    detalle: nombrePareja(largo.p.a) + " vs " + nombrePareja(largo.p.b) + " · " + fechaLarga(largo.j.fecha),
    valor: String(largo.juegos), unidad: "juegos"
  });
  if (remontada) {
    const ids = remontada.gana === "a" ? remontada.p.a : remontada.p.b;
    out.push({
      titulo: "Mayor remontada",
      detalle: nombrePareja(ids) + " perdían el primer set · " + fechaLarga(remontada.j.fecha),
      valor: remontada.p.sets.map(st => st[0] + "-" + st[1]).join(" "), unidad: "marcador"
    });
  }
  let racha = null;
  Object.keys(S.stats.porJugador || {}).forEach(id => {
    const r = rachaJugador(id);
    if (!racha || r.mejor > racha.mejor) racha = { id, mejor: r.mejor };
  });
  if (racha && racha.mejor > 0) out.push({
    titulo: "Racha más larga",
    detalle: nombre(racha.id) + " ganando todos sus partidos",
    valor: String(racha.mejor), unidad: racha.mejor === 1 ? "domingo" : "domingos"
  });
  return out;
}

/* ---------- insignias ---------- */
const INSIG = {
  domingos: { nombre: "Domingos jugados", col: "#0f3d2e", col2: "#7ac943", niveles: [1, 5, 10, 25], unidad: "domingos jugados", glyph: "M12 3l2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8z" },
  juegos:   { nombre: "Juegos ganados", col: "#1f5f8f", col2: "#63b3e8", niveles: [50, 100, 250], unidad: "juegos ganados", glyph: "M4 20V9M10 20V4M16 20v-7M22 20H2" },
  partidos: { nombre: "Partidos ganados", col: "#8a5a12", col2: "#e0a83c", niveles: [1, 10, 25], unidad: "partidos ganados", glyph: "M7 4h10v3a5 5 0 0 1-10 0zM12 12v5M8 21h8" },
  parejas:  { nombre: "Parejas distintas", col: "#5b3f8f", col2: "#a98be0", niveles: [1, 3, 5], unidad: "parejas distintas", glyph: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 2.7-5 6-5s6 2 6 5M17 11a3 3 0 1 0 0-6M21 20c0-2.4-1.5-4.2-3.6-4.8" },
  remontadas:{ nombre: "Remontadas", col: "#8a2b20", col2: "#e07a5f", niveles: [1, 3], unidad: "remontadas", glyph: "M4 17l5-6 3 3 6-8M14 6h6v6" },
  palizas:  { nombre: "Palizas (sets 4-0)", col: "#2f6f4b", col2: "#8fd6a8", niveles: [1, 5], unidad: "sets 4-0 ganados", glyph: "M5 5l6 6M19 5l-6 6M12 11v8M8 21h8" },
  invicto:  { nombre: "Invicto del domingo", col: "#6b4b0f", col2: "#f0c65a", niveles: [1], unidad: "domingos", glyph: "M12 2l2.9 6.3 6.9.9-5 4.8 1.2 6.8L12 17.5 6 20.8l1.2-6.8-5-4.8 6.9-.9z" }
};

function metricasInsignias(id) {
  const m = { domingos: 0, juegos: 0, partidos: 0, parejas: 0, remontadas: 0, palizas: 0, invicto: 0 };
  const parejas = new Set();
  const s = (S.stats.porJugador || {})[id];
  m.juegos = s ? s.pf : 0;
  S.datos.jornadas.forEach(j => {
    let jugo = false, gano = 0, perdio = 0;
    (j.partidos || []).forEach(p => {
      const enA = p.a.indexOf(id) >= 0, enB = p.b.indexOf(id) >= 0;
      if (!enA && !enB) return;
      jugo = true;
      const i = enA ? 0 : 1;
      const compa = (enA ? p.a : p.b).filter(x => x !== id)[0];
      if (compa) parejas.add(compa);
      const setsGan = p.sets.filter(st => st[i] > st[1 - i]).length;
      const setsPer = p.sets.length - setsGan;
      const ganoPartido = setsGan > setsPer;
      if (ganoPartido) { m.partidos++; gano++; } else perdio++;
      const primero = p.sets[0];
      if (primero && primero[i] < primero[1 - i] && ganoPartido) m.remontadas++;
      p.sets.forEach(st => { if (st[i] === 4 && st[1 - i] === 0) m.palizas++; });
    });
    if (j.totales && j.totales[id] != null) jugo = true;
    if (jugo) m.domingos++;
    if (gano > 0 && perdio === 0) m.invicto++;
  });
  m.parejas = parejas.size;
  return m;
}

function svgInsignia(fam, nivel, activo) {
  const f = INSIG[fam];
  const id = "g-" + fam + "-" + nivel;
  const c1 = activo ? f.col2 : "#dfe6e2";
  const c2 = activo ? f.col : "#b9c6c0";
  const glifo = activo ? "#ffffff" : "#8fa39b";
  const estrellas = nivel > 1 ? `<text x="24" y="41" text-anchor="middle" font-size="7" fill="${glifo}" font-family="system-ui">${"•".repeat(Math.min(nivel, 4))}</text>` : "";
  return `<svg viewBox="0 0 48 48" class="badge-svg" aria-hidden="true">
    <defs><radialGradient id="${id}" cx="35%" cy="28%" r="80%">
      <stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>
    </radialGradient></defs>
    <circle cx="24" cy="23" r="18" fill="url(#${id})"/>
    <circle cx="24" cy="23" r="18" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>
    <circle cx="24" cy="23" r="13.5" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1"/>
    <g transform="translate(12,11) scale(1)"><path d="${f.glyph}" fill="none" stroke="${glifo}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>
    ${estrellas}
  </svg>`;
}

function calcularInsignias(id) {
  const m = metricasInsignias(id);
  const lista = [];
  Object.keys(INSIG).forEach(fam => {
    const f = INSIG[fam];
    f.niveles.forEach(n => {
      const tiene = (m[fam] || 0) >= n;
      lista.push({ fam, nivel: n, tiene, valor: m[fam] || 0, meta: n, nombre: f.nombre, unidad: f.unidad, col: f.col });
    });
  });
  return lista;
}

function vistaInsignias(id) {
  const lista = calcularInsignias(id);
  const ganadas = lista.filter(x => x.tiene);
  const faltan = lista.filter(x => !x.tiene);
  const cont = el("div", "card insigs");
  cont.innerHTML = `<div class="insig-head"><b>${ganadas.length} de ${lista.length}</b>
    <span class="muted small">se calculan solas desde el historial</span></div>
    <div class="insig-grid"></div>`;
  const grid = cont.querySelector(".insig-grid");
  const orden = ganadas.concat(faltan);
  orden.forEach(x => {
    const f = INSIG[x.fam];
    const d = el("div", "insig" + (x.tiene ? " on" : " off"));
    const falta = Math.max(0, x.meta - x.valor);
    d.innerHTML = `${svgInsignia(x.fam, x.nivel, x.tiene)}
      <b>${esc(f.nombre)} ${x.nivel}</b>
      <span>${x.tiene ? "conseguida" : x.valor + " de " + x.meta + " " + esc(f.unidad)}</span>`;
    d.title = f.nombre + " " + x.nivel + ": " + (x.tiene ? "conseguida" : "llevas " + x.valor + " de " + x.meta);
    grid.appendChild(d);
  });
  return cont;
}

/* ---------- vista: mi perfil ---------- */
function vistaMiPerfil(id) {
  marcarTab("mi-perfil");
  const app = $("#app"); app.innerHTML = "";
  const fijos = S.datos.jugadores;
  const quien = id || (fijos[0] && fijos[0].id);

  app.appendChild(el("div", "sec", "Mi perfil"));
  const cardQ = el("div", "card");
  cardQ.innerHTML = `<label>¿Quién eres?</label><div class="chips" id="quien"></div>`;
  app.appendChild(cardQ);
  const card = el("div", "card");
  app.appendChild(card);

  function pintarQuien() {
    const c = $("#quien"); c.innerHTML = "";
    fijos.forEach(j => {
      const b = el("button", "chip" + (j.id === quien ? " on" : ""), esc(j.nombre));
      b.onclick = () => { location.hash = "#/mi-perfil/" + j.id; };
      c.appendChild(b);
    });
  }

  function pintarForm() {
    const j = jugador(quien);
    card.innerHTML = `<div class="ficha-top">${avatarHTML(j.id, "av av-lg")}
      <div><b class="ficha-nom">${esc(j.nombre)}</b>
        <span class="muted small">Estás editando la ficha de ${esc(j.nombre)}</span></div></div>
      <label for="altura">Altura (cm)</label><input id="altura" type="tel" inputmode="numeric" value="${j.altura || ""}" placeholder="178">
      <label for="peso">Peso (kg)</label><input id="peso" type="tel" inputmode="numeric" value="${j.peso || ""}" placeholder="78">
      <label for="lado">Lado de juego</label>
      <select id="lado">
        <option value="">Sin definir</option>
        <option value="revés"${j.lado === "revés" ? " selected" : ""}>Revés</option>
        <option value="drive"${j.lado === "drive" ? " selected" : ""}>Drive</option>
        <option value="ambos"${j.lado === "ambos" ? " selected" : ""}>Ambos</option>
      </select>
      <label for="categoria">Categoría</label>
      <select id="categoria">
        <option value="">Sin definir</option>
        ${(() => {
          const cats = ["7ma", "6ta", "5ta", "4ta", "3ra", "2da", "1ra"];
          const actual = (j.categoria || "").trim();
          const extra = actual && !cats.includes(actual.toLowerCase()) ? [actual] : [];
          return extra.concat(cats).map(c => `<option value="${esc(c)}"${actual.toLowerCase() === c.toLowerCase() ? " selected" : ""}>${esc(c)}</option>`).join("");
        })()}
      </select>
      <label for="nivel">Nivel</label>
      <select id="nivel">
        <option value="">Sin definir</option>
        ${["Principiante", "Intermedio", "Avanzado"].map(n => `<option value="${n}"${(j.nivel || "") === n ? " selected" : ""}>${n}</option>`).join("")}
      </select>
      <label>Jugadas cómodas</label>
      <div class="chips" id="jugadas"></div>
      <p class="muted small" style="margin:8px 0 0">Marca las que te salen bien. Se pueden cambiar cuando quieras.</p>
      <label>Foto</label>
      <div class="foto-row">
        <span id="foto-prev">${avatarHTML(j.id, "av av-lg")}</span>
        <div class="foto-btns">
          <input id="foto-file" type="file" accept="image/*" hidden>
          <button class="btn alt" id="foto-btn" type="button">Elegir foto</button>
          <button class="btn alt" id="foto-quitar" type="button" ${j.foto ? "" : "hidden"}>Quitar foto</button>
        </div>
      </div>
      <div id="estado" class="estado" hidden></div>
      <button class="btn" id="guardar-ficha">Guardar ficha</button>`;
    let fotoNueva = null;
    const jugadasSel = new Set((j.jugadas || []).map(x => String(x).toLowerCase()));
    function pintarJugadas() {
      const box = $("#jugadas"); if (!box) return;
      box.innerHTML = "";
      JUGADAS.forEach(v => {
        const b = el("button", "chip" + (jugadasSel.has(v) ? " on" : ""), v);
        b.type = "button";
        b.onclick = () => { if (jugadasSel.has(v)) jugadasSel.delete(v); else jugadasSel.add(v); pintarJugadas(); };
        box.appendChild(b);
      });
    }
    pintarJugadas();
    $("#foto-btn").onclick = () => $("#foto-file").click();
    $("#foto-file").onchange = async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        fotoNueva = await comprimirFoto(f, 96);
        $("#foto-prev").innerHTML = `<img class="av av-lg" src="${fotoNueva}" alt="Vista previa">`;
        $("#foto-quitar").hidden = false;
      } catch (err) { toast("No pude leer esa imagen"); }
    };
    $("#foto-quitar").onclick = () => {
      fotoNueva = "";
      $("#foto-prev").innerHTML = avatarHTML(quien, "av av-lg");
      $("#foto-quitar").hidden = true;
    };
    $("#guardar-ficha").onclick = async () => {
      const est = $("#estado");
      const perfil = {
        altura: $("#altura").value.trim(), peso: $("#peso").value.trim(),
        lado: $("#lado").value, categoria: $("#categoria").value.trim(), nivel: $("#nivel").value,
        jugadas: JUGADAS.filter(v => jugadasSel.has(v))
      };
      if (fotoNueva !== null) perfil.foto = fotoNueva;
      est.hidden = false; est.className = "estado"; est.textContent = "Guardando…";
      const r = await guardarPerfilRemoto(quien, perfil).catch(() => null);
      if (r && r.ok) {
        if (r.datos) aplicarDatos(r.datos);
        else Object.assign(jugador(quien), perfil);
        est.className = "estado ok"; est.textContent = "Ficha guardada ✓";
        confeti();
        pintarForm();
      } else {
        est.className = "estado error";
        est.textContent = (r && r.error) || "No se pudo guardar. Revisa la conexión e intenta otra vez.";
      }
    };
  }

  async function guardarPerfilRemoto(pid, perfil) {
    const api = (window.CONFIG && window.CONFIG.API_URL) || "";
    if (!api) {
      const j = jugador(pid);
      Object.assign(j, perfil);
      localStorage.setItem("padel_fichas", JSON.stringify(S.datos.jugadores));
      return { ok: true, local: true };
    }
    const r = await fetch(api, {
      method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "perfil", id: pid, perfil })
    });
    return await r.json();
  }

  pintarQuien();
  pintarForm();
}

/* ---------- router ---------- */
function ruta() {
  const h = location.hash || "#/inicio";
  const [, v, id] = h.split("/");
  const app = $("#app");
  if (app) { app.classList.remove("in"); void app.offsetWidth; app.classList.add("in"); }
  if (v === "inicio") vistaInicio();
  else if (v === "jornadas") vistaJornadas();
  else if (v === "estadisticas") vistaEstadisticas(id);
  else if (v === "ranking") vistaEstadisticas("ranking");
  else if (v === "jornada") vistaJornada(id);
  else if (v === "jugadores") vistaJugadores();
  else if (v === "jugador") vistaJugador(id);
  else if (v === "cruces") vistaCruces();
  else if (v === "anotar") anotarPartido(id);
  else if (v === "editar") { const jj = S.datos.jornadas.find(x => x.id === id); if (jj) editorJornada(jj); else vistaJornadas(); }
  else if (v === "mi-perfil") vistaMiPerfil(id);
  else vistaInicio();
  animar($("#app"));
}
async function init() {
  $("#btn-anotar").onclick = anotar;
  window.addEventListener("hashchange", ruta);
  esqueleto();
  const { datos, origen } = await cargarDatos();
  aplicarDatos(datos);
  const nJ = S.datos.jornadas.length;
  setSub(`${nJ} jornadas · ${origen === "hoja" ? "en línea" : "histórico del papel"}`);
  ruta();
}
init();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
}
