# Plan del editor web de pósteres de Estrella

12 de diciembre de 2026

## Objetivo

Dar a la barra un espacio privado en el navegador donde cada integrante pueda ver los pósteres del club, duplicar una plantilla, editarla y descargar el resultado. El primer recorrido será abrir un diseño de partido, cambiar las fotos, el marcador, los escudos o la goleadora y exportar un PNG listo para compartir.

La propuesta combina dos modos. **Edición rápida** muestra campos claros para los cambios más comunes. **Editor completo** abre el lienzo con capas, pinceles, formas y controles de diseño para quien quiera intervenir la composición.

## Qué entra en la primera versión

| Área | Funciones |
| --- | --- |
| Galería | Plantillas de Match Day, Resultado y Campeonas Invictas. Miniaturas, búsqueda, duplicación y acceso a borradores. |
| Edición rápida | Cambiar fotos, rival, fecha, hora, marcador, penales y goleadora según la plantilla. Mantener el estilo de Estrella al reemplazar cada elemento. |
| Lienzo y capas | Seleccionar, mover, escalar, rotar, recortar fotos, cambiar textos, alinear, duplicar, ordenar, agrupar, ocultar y bloquear capas. Zoom, deshacer y rehacer. |
| Recursos | Fotos de la barra, recortes transparentes, escudos, trofeo, fondos, paleta del club y fuentes habilitadas para web. Carga de JPG y PNG. |
| Pinceles y formas | Pincel con color, grosor y opacidad. Trazos como capas propias que se pueden mover o borrar. Rectángulos, círculos, líneas y estrellas con relleno y borde. |
| Guardado y salida | Autoguardado con estado visible, historial con autor y fecha, restauración de versiones y exportación PNG/JPG. Tamaño principal de 1080 × 1350 px. |

En el celular se podrá recorrer la galería, cambiar los campos rápidos y exportar. La edición precisa con muchas capas estará pensada para una pantalla grande. En el editor completo, el lienzo queda al centro, la biblioteca a la izquierda y las capas y sus propiedades a la derecha.

## Compartir entre integrantes

Cada integrante invitado puede ver la biblioteca, crear borradores y editar los diseños compartidos. Una persona administradora gestiona las invitaciones y las plantillas base que todos duplican. Los pósteres, fotos y recursos se mantienen privados en el espacio de Estrella.

El piloto usará ediciones por turno y un control de versión al guardar. Si dos personas abren el mismo borrador, la segunda verá el cambio existente y podrá guardar una copia. El historial permite recuperar una versión anterior. La edición simultánea con cursores compartidos se puede evaluar en una etapa posterior.

## Cómo recuperar los pósteres existentes

Encontré **21 diseños en las colecciones actuales**. Son seis de Match Day con fotos ampliadas, seis de Campeonas Invictas y nueve del resultado del 11 de diciembre. Sus cinco archivos PSD suman unos 333 MB. La carpeta del nuevo proyecto estaba vacía.

| PSD revisado | Modelos | Capas totales | Capas de texto | Máscaras |
| --- | ---: | ---: | ---: | ---: |
| Match Day con fotos grandes | 6 | 173 | 45 | 36 |
| Campeonas Invictas 2026 | 6 | 118 | 29 | 26 |
| Resultado, modelos 07 a 09 | 3 | 92 | 34 | 6 |

La revisión leyó la estructura de esos tres PSD. La prueba visual de importación en el navegador queda para la primera etapa.

1. Usar los PNG para poblar la galería desde el inicio. Mantener los PSD originales como respaldo.
2. Convertir cada grupo `Modelo` del PSD en un proyecto independiente. Conservar el orden, la posición, la transparencia y el bloqueo según corresponda. Las fotos, escudos y textos principales se deben poder seleccionar por separado.
3. Probar primero un diseño de cada colección. Comparar con el PNG exportado y revisar fuentes, máscaras y modos de fusión. Si un efecto no se reproduce bien, guardarlo como capa de imagen y seguir manteniendo editables los textos y elementos de uso frecuente.
4. Convertir los 21 diseños con el flujo comprobado. Procesar los PSD grandes en el equipo de administración y subir solo las capas convertidas, las miniaturas y el documento editable. Así cada teléfono carga el diseño que abre.

Las fuentes detectadas incluyen Bahnschrift, Impact, Georgia y Arial. En la prueba se decidirá cuáles se pueden servir como webfont y qué sustituciones respetan el espacio disponible. ag-psd permite leer los datos de capas, pero el editor debe reconstruir su apariencia y validar qué efectos puede preservar. [Documentación de ag-psd](https://github.com/Agamnentzar/ag-psd)

## Tecnología y costo de operación

- **Next.js y Fabric.js** para la aplicación y el lienzo. Fabric aporta selección, transformación, pinceles y serialización. El proyecto guardará un documento versionado con referencias a recursos, de manera que cada borrador se pueda volver a abrir y exportar. [Documentación de Fabric.js](https://www.fabricjs.com/docs/core-concepts/)
- **Supabase** para acceso por invitación, base de datos e imágenes privadas. Las reglas de acceso se aplicarán tanto a los diseños como a los archivos. La galería carga miniaturas y el editor solicita las capas al abrir un borrador. [Control de acceso al almacenamiento de Supabase](https://supabase.com/docs/guides/storage/security/access-control)
- **Piloto con el plan gratuito de Supabase**, sujeto al uso. Incluye 1 GB de almacenamiento y un máximo de 50 MB por archivo. Varios PSD actuales superan ese máximo, de ahí la conversión local. El plan Pro parte en USD 25 al mes si el volumen justifica subir de plan. El alojamiento web y el dominio se presupuestan aparte según la opción elegida. [Precios de Supabase](https://supabase.com/pricing) · [Límites de carga](https://supabase.com/docs/guides/storage/uploads/file-limits)

## Tiempo estimado

Estimación para una persona desarrollando con dedicación sostenida. Considera reutilizar las fotos y diseños actuales, revisar el trabajo con integrantes de la barra y disponer de acceso al alojamiento al momento de publicar.

| Etapa | Trabajo y resultado | Días hábiles |
| --- | --- | ---: |
| 1. Prueba de importación | Probar tres modelos reales, documentar qué capas se conservan editables y confirmar el flujo de trabajo. | 2–3 |
| 2. Prototipo | Galería inicial, lienzo, edición rápida, capas básicas y exportación de una plantilla por colección. | 4–5 |
| 3. Piloto compartido | Invitaciones, permisos, recursos, pinceles, formas, autoguardado e historial. Pruebas con integrantes. | 5–7 |
| 4. Migración y entrega | Cargar los 21 diseños, ajustar importaciones, probar navegación móvil y documentar el uso. | 6–9 |

**Prototipo en 6–8 días hábiles. Piloto en 11–15 días hábiles. Primera versión completa en 17–24 días hábiles, aproximadamente 4–5 semanas.** Si muchas máscaras o fuentes necesitan rehacerse a mano, se vuelve a estimar después de la prueba. La coedición en tiempo real y la exportación avanzada a PSD se estiman aparte.

## Criterio de entrega

Tres integrantes invitados deben poder entrar, encontrar un póster, duplicarlo, cambiar una foto y un texto, guardar, volver a abrirlo y descargarlo sin ayuda. Los 21 diseños deben estar en la biblioteca. En los modelos de resultado, el marcador, los penales y la goleadora deben seguir siendo editables. También se prueba una edición en dos pestañas y recuperar una versión anterior.

## Referencias de tu biblioteca de agentes

La planificación toma el **Sprint Prioritizer** para ordenar etapas, **UX Architect** y **Frontend Developer** para definir la galería, el editor y el uso desde celular, **MVP Builder** para la base Next.js con Supabase y **Reality Checker** para las pruebas de publicación con los archivos del club. La primera tarea de implementación sería importar un póster de cada colección y validar vista, capas editables y exportación en escritorio y móvil.

