// Configuración de la app. Solo hay que tocar API_URL cuando el Apps Script esté publicado.
window.CONFIG = {
  // URL del Apps Script (Web App) que lee y escribe la hoja de Google.
  // Vacío = la app funciona en modo solo lectura con data.json del repositorio.
  API_URL: "https://script.google.com/macros/s/AKfycbxEqAz8Iwef5nsuWc7qs67lAJ9-ZEcbhQr4HrezZxXljwnhUjP_9mVlUGmCzcIEIbs2Iw/exec",
  // Llave compartida con el Apps Script (va en el código del script, no aquí).
  // El PIN del modo Anotar se valida en el Apps Script.
  PIN_LARGO: 4
};
