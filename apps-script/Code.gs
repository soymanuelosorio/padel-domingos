/**
 * Pádel domingos — API sobre Google Sheets.
 * Hojas: "jugadores", "jornadas", "bloques".
 * El PIN vive en Propiedades del script (PIN), nunca en el código ni en el repo.
 */

function doGet(e) {
  var accion = (e && e.parameter && e.parameter.action) || "datos";
  if (accion === "datos") return json({ ok: true, datos: leerDatos() });
  return json({ ok: false, error: "accion desconocida" });
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: "cuerpo inválido" }); }
  var pinGuardado = PropertiesService.getScriptProperties().getProperty("PIN");
  if (!pinGuardado || String(body.pin) !== String(pinGuardado)) return json({ ok: false, error: "PIN incorrecto" });
  if (body.action === "check" || !body.jornada) return json({ ok: true, pin: true });
  if (body.action === "guardar") {
    var err = validar(body.jornada);
    if (err) return json({ ok: false, error: err });
    guardarJornada(body.jornada);
    return json({ ok: true, datos: leerDatos() });
  }
  return json({ ok: false, error: "accion desconocida" });
}

function validar(j) {
  if (!j || !j.partidos || !j.partidos.length) return "La jornada no tiene partidos";
  for (var i = 0; i < j.partidos.length; i++) {
    var p = j.partidos[i];
    if (!p.a || !p.b || p.a.length !== 2 || p.b.length !== 2) return "Partido " + (i + 1) + ": faltan jugadores";
    if (!p.sets || p.sets.length < 1) return "Partido " + (i + 1) + ": faltan sets";
    for (var s = 0; s < p.sets.length; s++) {
      var st = p.sets[s];
      if (st[0] === st[1]) return "Partido " + (i + 1) + ", set " + (s + 1) + ": no puede haber empate";
    }
  }
  return null;
}

function guardarJornada(j) {
  var sh = hoja("jornadas");
  var id = j.fecha ? String(j.fecha) : "sf-" + Utilities.formatDate(new Date(), "America/Bogota", "yyyyMMdd-HHmmss");
  sh.appendRow([id, j.fecha || "", j.etiqueta || "", j.corto || "", j.nota || "",
    JSON.stringify(j.totales || {}), JSON.stringify(j.partidos || [])]);
  return id;
}

function libro() {
  var activo = null;
  try { activo = SpreadsheetApp.getActive(); } catch (e) { activo = null; }
  if (activo) return activo;
  var id = PropertiesService.getScriptProperties().getProperty("SHEET_ID");
  if (!id) throw new Error("Falta la propiedad SHEET_ID");
  return SpreadsheetApp.openById(id);
}

function hoja(nombre) {
  var ss = libro();
  var sh = ss.getSheetByName(nombre);
  if (!sh) {
    sh = ss.insertSheet(nombre);
    var cab = {
      jugadores: ["id", "nombre", "completo", "tipo"],
      jornadas: ["id", "fecha", "etiqueta", "corto", "nota", "totales", "partidos"],
      bloques: ["id", "nombre", "fuente", "jornadas", "porJugador"]
    }[nombre];
    sh.appendRow(cab);
    sh.setFrozenRows(1);
  }
  return sh;
}

function filas(nombre) {
  var sh = hoja(nombre);
  var v = sh.getDataRange().getValues();
  var cab = v.shift();
  return v.filter(function (r) { return String(r[0]).trim() !== ""; }).map(function (r) {
    var o = {};
    cab.forEach(function (c, i) { o[String(c)] = r[i]; });
    return o;
  });
}

function leerDatos() {
  var jugadores = filas("jugadores").map(function (r) {
    return { id: String(r.id), nombre: String(r.nombre), completo: String(r.completo || r.nombre), tipo: String(r.tipo || "fijo") };
  });
  var jornadas = filas("jornadas").map(function (r) {
    var j = { id: String(r.id) };
    if (!r.fecha) j.fecha = null;
    else if (typeof r.fecha === "string") j.fecha = r.fecha.slice(0, 10);
    else j.fecha = Utilities.formatDate(new Date(r.fecha), "America/Bogota", "yyyy-MM-dd");
    if (r.etiqueta) j.etiqueta = String(r.etiqueta);
    if (r.corto) j.corto = String(r.corto);
    if (r.nota) j.nota = String(r.nota);
    var partidos = parse(r.partidos);
    var totales = parse(r.totales);
    if (partidos && partidos.length) j.partidos = partidos;
    else if (totales && Object.keys(totales).length) j.totales = totales;
    return j;
  });
  var bloques = filas("bloques").map(function (r) {
    return {
      id: String(r.id), nombre: String(r.nombre), fuente: String(r.fuente || ""),
      jornadas: String(r.jornadas || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean),
      porJugador: parse(r.porJugador) || {}
    };
  });
  return { version: 1, jugadores: jugadores, jornadas: jornadas, bloques: bloques };
}

function parse(txt) {
  if (!txt) return null;
  try { return JSON.parse(txt); } catch (e) { return null; }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Ejecutar una vez desde el editor para dejar las hojas listas. */
function inicializar() {
  hoja("jugadores"); hoja("jornadas"); hoja("bloques");
  var sh = hoja("jugadores");
  if (sh.getLastRow() < 2) {
    [["manu", "Manu", "Manuel", "fijo"], ["jero", "Jero", "Jero", "fijo"],
     ["edw", "Edw", "Edward", "fijo"], ["juancho", "Juancho", "Juancho", "fijo"],
     ["sebas", "Sebas", "Sebas", "invitado"], ["xander", "Xander", "Xander", "invitado"]]
      .forEach(function (r) { sh.appendRow(r); });
  }
}
