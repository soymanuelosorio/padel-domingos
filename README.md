# Pádel domingos

Estadísticas del grupo de pádel de los domingos: Manu, Jero, Edw y Juancho (a veces Sebas o Xander).

Sitio estático (HTML, CSS y JS sin dependencias) pensado para el celular. Se publica en GitHub Pages y se comparte por link.

## Cómo se cuentan los puntos

- Cada jornada son partidos de dos parejas que rotan.
- Cada partido son 2 o 3 sets cortos a 4 juegos con diferencia de 2.
- Los juegos ganados son los puntos de cada jugador.
- De ahí salen puntos a favor, puntos contra, balance, promedio por partido y promedio por set.

## Vistas

- **Ranking**: promedio por partido de cada jugador, a favor, contra y balance. Los invitados van aparte.
- **Jornadas**: lista con el detalle de cada partido y sus sets.
- **Jugadores**: perfil con estadísticas, evolución jornada por jornada y todos sus partidos.
- **Anotar**: modo con PIN para cargar una jornada desde el teléfono.

## Datos

`data.json` tiene el histórico cargado desde el papel:

- 1, 2, 8, 15 y 29 de noviembre de 2026: solo totales por jugador (el papel no tiene el detalle de los partidos). El resumen del papel también trae a favor, contra, partidos y sets del bloque completo.
- 13 de diciembre de 2026: tres partidos con detalle.
- Dos jornadas sin fecha: una de cinco partidos (cuaderno) y otra de tres partidos con Sebas.

`data.js` es el mismo contenido en formato de respaldo: la app lo usa si no puede leer `data.json`.

## Modo Anotar

El botón **Anotar** pide un PIN. Con la API configurada, el PIN se valida en el servidor (Apps Script) y la jornada se guarda en la hoja de Google; sin API, la app funciona en solo lectura y lo anotado queda solo en ese teléfono.

Para conectar la API: publicar `apps-script/Code.gs` como Web App y poner la URL en `API_URL` de `config.js`.

### Publicar el Apps Script

1. Crear una hoja de Google nueva.
2. Extensiones → Apps Script y pegar `apps-script/Code.gs`.
3. Ejecutar `inicializar` una vez (crea las hojas `jugadores`, `jornadas` y `bloques`).
4. Configuración del proyecto → Propiedades del script → agregar `PIN` con el PIN del grupo.
5. Implementar → Nueva implementación → Aplicación web. Ejecutar como *yo*, acceso *cualquier persona*.
6. Copiar la URL `/exec` y pegarla en `API_URL` de `config.js`.

Las jornadas nuevas se cargan desde el teléfono, sin tocar el repositorio.
