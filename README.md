# Estudio Estrella

Editor local para los pósteres del Club Deportivo Estrella. El catálogo local incluye 39 plantillas con capas separadas y una biblioteca con escudos, fotos y la copa. El filtro **Colección Pinterest** reúne ocho diseños editables de Match Day, resultado, alineación y campeonas.

Consulta el [plan de ejecución y control de los 39 diseños](PLAN.md).

## Recursos privados

El repositorio contiene el editor y el modelo local de segmentación. Para abrir la galería completa, extrae Estrella-recursos-39.zip en public antes de iniciar Next.js. Debe existir public/estrella/plantillas. Los guardados del servidor se restauran por separado en .estrella-data, solo en una instalación vacía. Los borradores del navegador se conservan en el dispositivo de origen. Sin el paquete, usa Nuevo póster y sube tus propias imágenes. Mantén el servidor local hasta implementar permisos.

## Arrancar en Windows

Abre PowerShell en la carpeta del proyecto y ejecuta:

```powershell
npm ci
npm run dev -- --port 3011
```

Abre [http://127.0.0.1:3011](http://127.0.0.1:3011). Con las dependencias instaladas, basta volver a ejecutar `npm run dev -- --port 3011`. Para un arranque de producción local, ejecuta `npm run build` seguido de `npm start -- --port 3011`.

## Editar un póster

1. Abre una plantilla y selecciona sus textos, imágenes o escudos en **Capas**.
2. Selecciona un texto desde **Capas**, usa la barra superior para cambiar el contenido, la tipografía, el tamaño o el color y pulsa **Aplicar**. **Enter** añade una línea y los botones de alineación ajustan el texto a la izquierda, al centro o a la derecha. Puedes arrastrar, escalar y rotar los elementos desde el lienzo. Para cambiar una foto existente, selecciona su capa y usa **Reemplazar imagen**.
3. Usa **Recursos** para agregar un escudo, el trofeo o una foto. La barra también permite subir fotos y agregar texto y pincel. **Formas** abre un catálogo de 50 vectores editables de fútbol y formas básicas. En la barra superior puedes reemplazar la forma seleccionada, añadir otra y cambiar su color o tamaño.
4. Las ediciones de un póster de la galería se guardan automáticamente y actualizan su tarjeta. El botón **Guardar póster** también aplica el texto y las medidas pendientes. **Descargar** exporta PNG o JPG de 1080 × 1350 px.

Pulsa **Nueva capa** en el panel **Capas** para crear una capa transparente encima de las demás. Con esa capa seleccionada puedes dibujar con **Lápiz**, aplicar **Relleno** y borrar con **Goma**.

Para delinear una foto, activa **Contorno** y selecciona su capa. El modo **Silueta** usa la transparencia de los recortes. En una foto con fondo intenta separar a las personas dentro del navegador. Arriba puedes ajustar color, grosor, difuminado y opacidad, cambiar a **Borde de la foto** o quitar el efecto.

Con **Marco de imagen**, elige una forma en la barra superior y arrastra sobre el lienzo. Para **Polígono libre**, marca las esquinas y pulsa **Cerrar polígono**. Si habías seleccionado una capa vacía, el marco usa esa capa y queda marcada con un punto verde. Al seleccionar el marco o una de sus subcapas, puedes insertar fotos, texto o formas. Usa **Subir capa** y **Bajar capa** para cambiar su orden. Al tocar el marco aparece la guía verde. Usa **Editar marco** para mover, girar o redimensionar el recorte. Las capas conservan su posición y tamaño en el póster. Para mover o ampliar una foto, selecciona su subcapa y usa **Editar encuadre**. Pulsa **Aplicar** para ocultar la guía.

El servidor guarda las versiones de la galería en `.estrella-data`. Puedes cambiar la carpeta mediante `ESTRELLA_POSTERS_DIR`. Los navegadores que se conectan al mismo servidor abren la última versión guardada. Si alguien guardó otra versión mientras editabas, tu edición se conserva como borrador en el navegador. Los pósteres que empiezan en blanco también se guardan en **Mis borradores** en ese navegador.

## Estructura

- `src/components` contiene la galería, el editor y los controles.
- `src/lib/canvas.ts` convierte las capas preparadas en objetos de Fabric. La apariencia original de un texto se conserva como imagen hasta editarlo, momento en que se convierte en texto del lienzo.
- `src/lib/documents.ts` conecta el editor con los borradores del navegador y el guardado de la galería. `src/app/api/posters/route.ts` guarda y recupera las versiones de los pósteres en el servidor.
- `public/estrella` contiene los recursos y las plantillas. `scripts/preparar-recursos.py` regenera los diseños importados del proyecto original y conserva las plantillas creadas con capas nativas del editor.

## Siguiente etapa

El [plan del proyecto](Plan%20del%20editor%20de%20p%C3%B3steres.md) describe la biblioteca compartida, las invitaciones, la gestión de versiones y la importación del resto de diseños como plantillas en capas.

`npm run typecheck` revisa TypeScript y `npm run build` comprueba la compilación de producción.




