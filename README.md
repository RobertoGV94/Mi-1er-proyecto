# Crestabruma

Juego de rol 3D para el navegador, en español. Exploras un valle inmenso, peleas por turnos, vinculas criaturas salvajes y juntas los tres emblemas que abren las ruinas del Cervastro.

## Cómo abrirlo en tu computadora

Necesitas Chrome o Edge actualizado, conexión a internet (el juego descarga la biblioteca 3D three.js y las fuentes) y Python o Node.js.

El juego no funciona al abrir `index.html` con doble clic, porque el navegador bloquea los módulos. Hay que servir la carpeta:

1. Descarga el proyecto (botón **Code > Download ZIP**, y descomprímelo) o clónalo:

   ```
   git clone https://github.com/RobertoGV94/mi-1er-proyecto.git
   ```

2. Abre una terminal dentro de la carpeta y ejecuta uno de estos comandos:

   ```
   python -m http.server 8000
   ```

   ```
   npx http-server -p 8000
   ```

   En Mac o Linux, el comando de Python puede ser `python3`.

3. Entra a <http://localhost:8000> y pulsa **Empezar**.

Para cerrarlo, pulsa `Ctrl + C` en la terminal.

## Controles

### Exploración

| Acción | Control |
| --- | --- |
| Moverse | `W` `A` `S` `D` o flechas |
| Correr | `Mayús` mientras te mueves |
| Mirar alrededor | Arrastrar el ratón |
| Acercar o alejar la cámara | Rueda del ratón |
| Hablar, recoger, descansar | `E` o `Enter` |
| Abrir el menú | `M`, `Tab` o `Esc` |
| Cerrar el menú | `M` o `Esc` |

### Diálogos y combate

| Acción | Control |
| --- | --- |
| Avanzar un diálogo | Clic, `Espacio`, `Enter` o `E` |
| Adelantar un mensaje de combate | Clic, `Espacio` o `Enter` |
| Elegir una opción de combate | Clic, `1` a `9`, o flechas y `Enter` |
| Volver a las opciones anteriores | `Esc` |

En pantallas táctiles aparecen una palanca para moverse y un botón de menú.

## Partida guardada

La partida se guarda sola en el navegador después de cada combate, al descansar junto al fuego y al cerrar el menú. Si borras los datos del navegador, se pierde. La partida de otra dirección, como la versión publicada en claude.ai, no aparece aquí.

## Gráficos y velocidad

En **Menú > Opciones > Gráficos**:

- **Automática** (así empieza): mide cuánto tarda cada imagen y baja o sube la calidad sola.
- **Baja**, **Media** o **Alta**: la calidad queda fija en la que elijas.

**Mostrar FPS** enseña arriba cuántas imágenes por segundo logra tu computadora. 60 es muy fluido; menos de 30 se siente lento.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html` | Página, estilos y paneles |
| `game.js` | Exploración, combate, menús y guardado |
| `data.js` | Criaturas, movimientos, objetos y rivales |
| `creatures.js` | Escultura, pieles y animación; aves, mamíferos y personas |
| `fauna.js` | Reptiles, peces, rayas, insectos y demás criaturas |
| `world.js` | Terreno, cielo, agua y vegetación |
| `quality.js` | Niveles de gráficos y ajuste automático |
| `quality.test.mjs` | Pruebas del ajuste automático (`node --test`) |
| `sound.js` | Música y efectos de sonido |
