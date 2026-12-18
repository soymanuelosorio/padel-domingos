/* Cuánto le falta a cada jugador para alcanzar al de arriba (ranking general). */
(function () {
  function pintar() {
    const card = document.querySelector("#app .card.pad0");
    if (!card) return;
    const filas = [...card.querySelectorAll(".rk")].map(r => {
      const nb = r.querySelector(".who b");
      const big = r.querySelector(".big");
      const m = big ? (big.textContent.match(/[0-9]+\.[0-9]+/) || [])[0] : null;
      return { big, nombre: nb ? nb.textContent.trim() : "", val: m ? parseFloat(m) : NaN };
    }).filter(x => x.big && !isNaN(x.val));
    filas.forEach((x, i) => {
      if (i === 0 || x.big.querySelector(".falta")) return;
      const prev = filas[i - 1];
      const d = prev.val - x.val;
      if (!(d > 0)) return;
      const el = document.createElement("i");
      el.className = "falta";
      el.textContent = "a " + d.toFixed(2) + " de " + prev.nombre;
      x.big.appendChild(el);
    });
  }
  window.__faltaOK = true;
  window.pintarFalta = pintar;
  function pintarDosVeces() { pintar(); setTimeout(pintar, 700); }
  let vueltas = 0;
  const reloj = setInterval(() => { pintar(); if (++vueltas > 24) clearInterval(reloj); }, 500);
  window.addEventListener("hashchange", () => setTimeout(pintarDosVeces, 90));
  const obs = new MutationObserver(() => setTimeout(pintar, 60));
  document.addEventListener("DOMContentLoaded", () => {
    const app = document.getElementById("app");
    if (app) obs.observe(app, { childList: true });
    pintarDosVeces();
  });
  if (document.readyState !== "loading") pintarDosVeces();
})();
