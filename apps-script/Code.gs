/**
 * Padel Pitukos — API sobre Google Sheets.
 * Hojas: "jugadores", "jornadas", "bloques".
 * Sin PIN: cualquiera con el enlace puede escribir (y borrar) jornadas.
 */

function doGet(e) {
  var accion = (e && e.parameter && e.parameter.action) || "datos";
  if (accion === "datos") return json({ ok: true, datos: leerDatos() });
  return json({ ok: false, error: "accion desconocida" });
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: "cuerpo inválido" }); }
  if (body.action === "perfil") {
    var errP = guardarPerfil(body.id, body.perfil || {});
    if (errP) return json({ ok: false, error: errP });
    return json({ ok: true, datos: leerDatos() });
  }
  if (body.action === "borrar") {
    if (!borrarJornada(body.id)) return json({ ok: false, error: "No encontré esa jornada" });
    return json({ ok: true, datos: leerDatos() });
  }
  if (!body.jornada) return json({ ok: false, error: "Falta la jornada" });
  var err = validar(body.jornada);
  if (err) return json({ ok: false, error: err });
  var idGuardado = guardarJornada(body.jornada);
  return json({ ok: true, id: idGuardado, datos: leerDatos() });
}

function colNivel() {
  var sh = hoja("jugadores");
  var cab = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  for (var c = 0; c < cab.length; c++) if (String(cab[c]).trim() === "nivel") return c + 1;
  var nueva = cab.length + 1;
  sh.getRange(1, nueva).setValue("nivel");
  return nueva;
}

function guardarPerfil(id, perfil) {
  if (!id) return "Falta el jugador";
  var sh = hoja("jugadores");
  var v = sh.getDataRange().getValues();
  var cab = v[0];
  var col = function (nombre) { for (var c = 0; c < cab.length; c++) if (String(cab[c]) === nombre) return c + 1; return 0; };
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim() !== String(id).trim()) continue;
    var fila = i + 1;
    if (perfil.altura != null) sh.getRange(fila, col("altura")).setValue(Number(perfil.altura) || "");
    if (perfil.peso != null) sh.getRange(fila, col("peso")).setValue(Number(perfil.peso) || "");
    if (perfil.lado != null) sh.getRange(fila, col("lado")).setValue(String(perfil.lado));
    if (perfil.categoria != null) sh.getRange(fila, col("categoria")).setValue(String(perfil.categoria));
    if (perfil.nivel != null) sh.getRange(fila, colNivel()).setValue(String(perfil.nivel));
    if (perfil.foto != null) {
      var f = String(perfil.foto);
      if (f.length > 45000) return "La foto es demasiado grande";
      sh.getRange(fila, col("foto")).setValue(f);
    }
    return null;
  }
  return "No encontré a ese jugador";
}

function normId(v) {
  if (v instanceof Date) return Utilities.formatDate(v, tz(), "yyyy-MM-dd");
  return String(v).trim();
}

function borrarJornada(id) {
  var sh = hoja("jornadas");
  var v = sh.getDataRange().getValues();
  var want = String(id).trim();
  for (var i = 1; i < v.length; i++) {
    if (normId(v[i][0]) === want || normId(v[i][1]) === want) { sh.deleteRow(i + 1); return true; }
  }
  return false;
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

function buscarFilaJornada(sh, id, fecha) {
  var v = sh.getDataRange().getValues();
  var wantId = String(id).trim();
  var wantFecha = fecha ? String(fecha).trim() : "";
  for (var i = 1; i < v.length; i++) {
    if (normId(v[i][0]) === wantId) return i + 1;
    if (wantFecha && normId(v[i][1]) === wantFecha) return i + 1;
  }
  return 0;
}

/** Guarda o actualiza: si la jornada ya existe (mismo id o misma fecha), sobrescribe esa fila. */
function guardarJornada(j) {
  var sh = hoja("jornadas");
  var id = j.id ? String(j.id) : (j.fecha ? String(j.fecha) : "sf-" + Utilities.formatDate(new Date(), "America/Bogota", "yyyyMMdd-HHmmss"));
  var fila = buscarFilaJornada(sh, id, j.fecha);
  var etiqueta = j.etiqueta, corto = j.corto, nota = j.nota, totales = j.totales, partidos = j.partidos;
  if (fila) {
    var prev = sh.getRange(fila, 1, 1, 7).getValues()[0];
    if (etiqueta == null) etiqueta = prev[2];
    if (corto == null) corto = prev[3];
    if (nota == null) nota = prev[4];
    if (totales == null) totales = parse(prev[5]);
  } else {
    fila = sh.getLastRow() + 1;
  }
  sh.getRange(fila, 1, 1, 7).setValues([[id, j.fecha || "", etiqueta || "", corto || "", nota || "",
    JSON.stringify(totales || {}), JSON.stringify(partidos || [])]]);
  sh.getRange(fila, 1).setNumberFormat("@").setValue(id);
  sh.getRange(fila, 2).setNumberFormat("@").setValue(j.fecha || "");
  return id;
}

function tz() {
  try { return libro().getSpreadsheetTimeZone() || "America/Bogota"; } catch (e) { return "America/Bogota"; }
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
      jugadores: ["id", "nombre", "completo", "tipo", "altura", "peso", "lado", "categoria", "nivel", "foto"],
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
    var j = { id: String(r.id), nombre: String(r.nombre), completo: String(r.completo || r.nombre), tipo: String(r.tipo || "fijo") };
    if (r.altura) j.altura = Number(r.altura);
    if (r.peso) j.peso = Number(r.peso);
    if (r.lado) j.lado = String(r.lado);
    if (r.categoria) j.categoria = String(r.categoria);
    if (r.nivel) j.nivel = String(r.nivel);
    if (r.foto) j.foto = String(r.foto);
    return j;
  });
  var jornadas = filas("jornadas").map(function (r) {
    var j = { id: String(r.id) };
    if (!r.fecha) j.fecha = null;
    else if (typeof r.fecha === "string") j.fecha = r.fecha.slice(0, 10);
    else j.fecha = Utilities.formatDate(new Date(r.fecha), tz(), "yyyy-MM-dd");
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
