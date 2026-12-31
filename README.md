# Crestabruma

Juego de rol 3D para el navegador, en español. Exploras un valle inmenso, peleas por turnos, vinculas criaturas salvajes y juntas los tres emblemas que abren las ruinas del Cervastro.

## En el celular

El mismo juego funciona en el navegador del teléfono, en vertical o acostado. Se juega con los dedos:

- **Círculo de la izquierda**: caminar; hasta el borde, correr.
- **Arrastrar en el paisaje**: mirar alrededor, también mientras caminas.
- **Dos dedos**: acercar o alejar la cámara.
- **Saltar**, **Menú** y el botón rojo que aparece cerca de personas y objetos.

Un teléfono con 8 GB de memoria o más empieza en calidad media; los demás empiezan en baja y con texturas más ligeras. La partida se guarda en cada aparato por separado.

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
| Saltar | `Espacio` |
| Planear (con Capa de halcón) | Mantener `Espacio` en el aire |
| Mirar alrededor | Arrastrar el ratón |
| Acercar o alejar la cámara | Rueda del ratón |
| Hablar, recoger, descansar | `E` o `Enter` |
| Montar o bajar (con una criatura grande al frente) | `R` |
| Abrir el menú | `M`, `Tab` o `Esc` |
| Cerrar el menú | `M` o `Esc` |

### Diálogos y combate

| Acción | Control |
| --- | --- |
| Avanzar un diálogo | Clic, `Espacio`, `Enter` o `E` |
| Adelantar un mensaje de combate | Clic, `Espacio` o `Enter` |
| Golpear, bloquear o trazar un sello a tiempo | Clic, `Espacio` o `Enter` cuando el aro se cierra |
| Elegir una opción de combate | Clic, `1` a `9`, o flechas y `Enter` |
| Volver a las opciones anteriores | `Esc` |

En pantallas táctiles aparecen una palanca para moverse y un botón de menú.

## Qué hacer en el valle

- **Golpes a tiempo:** un aro se cierra en cada ataque. Si tocas en el momento justo pegas más, recibes menos daño o el sello sale más firme. Se apaga en **Menú > Opciones**.
- **Carácter:** unas criaturas huyen al verte y otras se lanzan contra ti. Si llegas caminando por la espalda, empiezas con ventaja.
- **Raras:** a veces aparece una de otro color que brilla.
- **Alfas:** hay uno enorme en cada pasto dorado, marcado en el mapa.
- **Monturas:** Fraguardo, Selvatauro, Glaciarco, Tempestro, Noctalar, Lobrumo y Cervastro se pueden montar. Glaciarco y Tempestro cruzan el agua; Tempestro y Noctalar planean.
- **Encargos:** siempre hay tres activos, con premio.
- **Prueba de los Ecos:** rondas sin fin en el Círculo de los Susurros, desde el primer emblema.
- **Revanchas:** con los tres emblemas, los guardianes vuelven a pelear a tu nivel.

Las reglas están en `aventura.js`.

## Niveles y habilidades del viajero

El viajero gana experiencia al pelear, vincular especies nuevas, descubrir lugares y recoger objetos. Cada nivel (hasta el 20) da un punto para el árbol de habilidades, en **Menú > Viajero**:

- **Vínculo:** mejores sellos, menos sorpresas en el pasto y más experiencia para tus criaturas.
- **Mando:** órdenes tuyas durante el combate (grito, escudo, flecha y golpe a dúo). No gastan el turno.
- **Camino:** correr más, trepar, planear, ver más en el mapa y viajar entre lugares descubiertos.

Las partidas guardadas antes de este cambio siguen funcionando y reciben niveles por lo que ya habías logrado. Las reglas están en `viajero.js`.

## Modelos

Las criaturas, las personas y el paisaje se esculpen con código en Blender (carpeta `arte/`) y se guardan ya listos en `modelos/`. El juego no necesita Blender. Para rehacer un modelo: instala `bpy`, `numpy` y `pillow` en Python y ejecuta `PYTHON=tu-python arte/todo.sh ascuin`. Para actualizar las medidas hay que hornear todos los modelos y ejecutar `arte/indice.py`.

## Partida guardada

La partida se guarda sola en el navegador después de cada combate, al descansar junto al fuego y al cerrar el menú. Si borras los datos del navegador, se pierde. La partida de otra dirección, como la versión publicada en claude.ai, no aparece aquí.

## Gráficos y velocidad

En **Menú > Opciones > Gráficos**:

- **Automática** (así empieza): mide cuánto tarda cada imagen y baja o sube la calidad sola.
- **Ligera**, **Baja**, **Media** o **Alta**: la calidad queda fija en la que elijas.

**Mostrar FPS** enseña arriba cuántas imágenes por segundo logra tu computadora o teléfono. 60 es muy fluido; menos de 30 se siente lento.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `index.html` | Página, estilos y paneles |
| `game.js` | Exploración, combate, menús y guardado |
| `data.js` | Criaturas, movimientos, objetos y rivales |
| `viajero.js` | Niveles y árbol de habilidades del viajero |
| `aventura.js` | Golpes a tiempo, carácter, raras, alfas, monturas, encargos y ecos |
| `creatures.js` | Criaturas y personas: carga, pieles y ojos |
| `poses.js` | Cómo se mueve cada tipo de animal |
| `modelos.js`, `modelos/` | Modelos y texturas ya listos |
| `arte/` | Esculturas en Blender (Python) de donde salen los modelos |
| `herramientas/` | Simulador de dificultad |
| `world.js` | Terreno, cielo, agua y vegetación |
| `quality.js` | Niveles de gráficos y ajuste automático |
| `quality.test.mjs` | Pruebas del ajuste automático (`node --test`) |
| `viajero.test.mjs`, `aventura.test.mjs` | Pruebas de las reglas |
| `sound.js` | Música y efectos de sonido |
