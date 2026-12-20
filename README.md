# Licenciatura 8° Básico (2026) · Escuela Roberto Ojeda Torres

Experiencia audiovisual web (*Cápsula del Tiempo*) pensada para proyectarse a pantalla completa en el gimnasio **sin conexión a internet** y luego compartirse por **GitHub + Netlify** con las familias y estudiantes.

---

## 1. Probar la película ahora mismo

Haz doble clic en **`iniciar-en-gimnasio.bat`**.
Se abrirá automáticamente tu navegador en http://localhost:4173. Presiona **Espacio** o haz clic en **Comenzar Ceremonia**.

---

## 2. Cómo cargar tus fotos, videos y música (orden automático por año)

1. Cuando estés listo para usar tu material real, haz doble clic en **`limpiar-demo.bat`** (borra solo los ejemplos `demo-*` sin tocar tus archivos).
2. Guarda tu material así dentro de `contenido/`:
   - **`contenido/00-intro/`** → Tu video de introducción (ej. `intro.mp4`).
   - **`contenido/01-guaguitas/`** → Fotos de los 20 bebés nombradas ej. `01-Agustin_Morales.jpg`, `02-Antonia_Vargas.jpg`, etc.
   - **`contenido/07-retratos-2026/`** → Fotos actuales de 8° Básico de los 20 estudiantes (con el mismo N° de lista `01-` al `20-`) para los créditos "Antes y Ahora".
   - **`contenido/08-cierre-epico/`** → Tus 2 videos finales (ej. `01-palmas-tapan.mp4` y `02-palmas-destapan.mp4`) encadenados con corte exacto sin pausa negra antes de *¡Felicidades, Licenciados!*.
   - **`contenido/fotos-por-ordenar/`** → **¡Tira aquí todas tus fotos y videos escolares mezclados!**
   - **`contenido/musica/`** → Tus canciones en `.mp3` (ej. `01-guaguitas.mp3`, `02-infancia.mp3`, `03-crecimiento.mp3`, `04-despedida.mp3`).
   - **`contenido/escudo.png`** *(opcional)* → Escudo de la escuela para la portada.
3. Haz doble clic en **`ordenar-fotos.bat`** (o en **`actualizar-pelicula.bat`**).

### ¿Qué hace el clasificador automáticamente?
- Lee la fecha real de cada foto/video (**EXIF de cámara**, **fecha interna MP4/MOV**, **nombres de WhatsApp/celular/Facebook** y **fecha del archivo**).
- **Mueve** cada archivo directamente a su carpeta de año y curso, ordenándolo por fecha (`AAAA-MM-DD_...`) de marzo a diciembre:
  - `2017-2018-prekinder-y-kinder/` · `2019-2020-1-y-2-basico/` · `2021-2022-3-y-4-basico/` · `2023-5-basico/` · `2024-6-basico/` · `2025-7-basico/` · `2026-8-basico/`
- **Protección contra fotos reenviadas por WhatsApp:** si una foto no tiene EXIF y fue reenviada o descargada recientemente (últimos 21 días), la separa en **`contenido/por-revisar/`** (con un archivo `_REPORTE_REVISION.txt`) para que nunca se mezcle una foto antigua dentro de 8° Básico. Solo la arrastras a su año y vuelves a ejecutar `actualizar-pelicula.bat`.
- **Ritmo automático bajo 10 minutos:** los años sin fotos se omiten solos, las fotos verticales consecutivas se agrupan en dípticos y el tiempo por foto se ajusta automáticamente para acercarse a la duración objetivo (~9,5 min).

---

## 3. Controles del Profesor Jefe en vivo (Modo Gimnasio)

| Tecla | Acción |
| :--- | :--- |
| **`Espacio`** | Pausar o reanudar suavemente (también pausa la música) |
| **`←` / `→`** | Retroceder o avanzar una escena |
| **`↑` / `↓`** | Subir o bajar el volumen general |
| **`M`** | Silenciar / activar la música (útil si vas a hablar por micrófono) |
| **`F`** | Activar o salir de pantalla completa |
| **`G`** | Abrir el **Panel del Director** (saltar a cualquier año/capítulo, reloj, volumen) |

---

## 4. Publicar en GitHub + Netlify y preparar el modo sin internet

1. Ejecuta `actualizar-pelicula.bat` antes de subir los cambios a GitHub.
2. En **Netlify**, importa el repositorio (no requiere comando de compilación gracias a `netlify.toml`).
3. **Antes de irte al gimnasio (con Wi-Fi):** abre el enlace de Netlify en Chrome/Edge, haz clic en **"Preparar sin internet"** → **"Descargar y verificar todo"** hasta ver el indicador verde al 100%.
4. **Respaldo extra en vivo:** también puedes abrir `iniciar-en-gimnasio.bat` desde tu computador sin depender de internet.
