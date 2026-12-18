# Estrella · plan de ejecución

## 1. Base reproducible

- [x] Separar código, recursos del club y guardados locales. Mantener el catálogo con identificadores estables.
- [ ] Restaurar los recursos en una instalación limpia y validar las 39 entradas. Antes de migrar, exportar también los borradores de cada navegador desde IndexedDB. Los ZIP locales cubren recursos y guardados del servidor.
- [ ] Guardar por diseño una referencia original de 1080 × 1350 y una captura de la exportación actual. Marcar referencias ausentes. Una miniatura regenerada por el editor no sirve como original independiente.

## 2. Herramientas y piloto local

Empezar con real-chile-07-c. Conservar la plantilla actual y trabajar en una copia con otro ID. Crear el diseño desde un lienzo vacío usando solo la interfaz. Se admiten fotos originales, escudos, texturas y fuentes con permiso de uso. Cada efecto y composición debe poder modificarse en el editor.

1. **Inspector de capa.** Posición X/Y, ancho, alto, escala proporcional o independiente, ángulo, orden, duplicado, alineación, distribución y guías. Probar cinco marcos iguales con escalones de 63 px.
2. **Efectos de foto reutilizables.** Duotono de tres colores, curvas o contraste, grano con semilla y degradado con opacidad. Separar el efecto de la foto para poder reemplazar cada retrato sin perder el azul ni el encuadre. Añadir máscaras con pincel de recuperación para pelo, balón y botas.
3. **Texto real desde el inicio.** Fuentes reproducibles con licencia, peso, ancho, espaciado, interlineado, giro, grosor y color del contorno, relleno independiente y sombra. La conversión actual al editar puede alterar las medidas. Verificar tildes, números y titulares verticales.
4. **Composición.** Fondos y líneas editables, degradados, sombras suaves, modos de mezcla, grupos, recortes y texturas. Incorporar los controles ausentes a los marcos, formas y capas ya disponibles. Validar el papel y la sombra de real-chile-06 y el título bicolor de real-chile-01.
5. **Guardar como plantilla.** Duplicar sin modificar el original, generar miniatura y guardar una escena versionada. Probar deshacer, rehacer, recargar y exportar. Conservar lectura de capas antiguas hasta terminar la migración.

## 3. Migración y pruebas de aceptación

Migrar por familia. Primero las tres variantes 07, luego 06 y las seis restantes de Real Chile. Revisar las ocho escenas existentes y después los otros 21 diseños importados. Usar el inventario de abajo. Para cada fila registrar referencia, exportación, diferencia, defectos y aprobación.

- [ ] Abrir desde cero y verificar que cada texto sea texto, cada foto tenga encuadre independiente y cada efecto se pueda ajustar. Buscar elementos ocultos o aplanados dentro de imágenes.
- [ ] Cambiar fecha, rival, escudo y foto cuando corresponda. Guardar, recargar, deshacer y exportar en PNG y JPG. Comprobar con otra instalación y fuentes cargadas.
- [ ] Superponer la exportación PNG al original al 100 % y revisar tipografía, caras, bordes, tono y sombras. Medir diferencias por píxel. Registrar por separado fidelidad visual y editabilidad. Solo declarar identidad exacta con cero diferencias. Resolver o documentar cada desviación antes de aprobar.
- [ ] Cerrar las 39 filas antes de iniciar el almacenamiento remoto. Mantener una versión recuperable de cada plantilla anterior.

## 4. Recursos privados en Google Drive

- [ ] Crear una interfaz de almacenamiento local y Drive con identificadores estables. Usar la cuenta de Google del club, habilitar Drive API y configurar OAuth 2.0 en el servidor con el alcance drive.file para archivos creados o elegidos por la aplicación. Una clave de API por sí sola no concede acceso privado. Guardar secretos fuera de Git y proteger los tokens. [Permisos de Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [ ] Separar originales, recortes, máscaras, miniaturas y exportaciones. Reemplazar las rutas locales y los datos base64 anidados por referencias a recursos. Aplicar control de acceso también a las descargas. Evitar publicar la carpeta local en un despliegue web.
- [ ] Probar una plantilla, deduplicar por hash, registrar correspondencias y reintentar cargas interrumpidas. Comparar cantidades y hashes antes de migrar el resto. Probar permisos revocados y recuperación local. [Subidas a Drive](https://developers.google.com/workspace/drive/api/guides/manage-uploads)

## 5. Base de datos y puesta en marcha

- [ ] Crear tablas para usuarios y roles, proyectos, versiones de escena y referencias de archivos con ID de Drive, hash, tamaño y tipo. Guardar en las escenas geometría, estilos y referencias. Rechazar binarios y URL de datos en la base.
- [ ] Incorporar autenticación y permisos antes de exponer la aplicación. Conservar el control de versiones y conflictos 409. Subir y comprobar cada archivo antes de confirmar una versión. Limpiar huérfanos solo después de verificar referencias.
- [ ] Migrar primero una copia de los guardados y borradores. Probar dos editores concurrentes, restauración de una versión y recuperación desde copia. Validar que una exportación coincide antes y después del cambio. Conservar el modo local como reversión.

Método de trabajo adaptado de Project Shepherd y Evidence Collector de la biblioteca personal. Cada etapa termina con entregables verificables y evidencia de pruebas.

## Inventario inicial

El conteo describe el formato almacenado. Las casillas indican revisión visual y funcional pendiente. En capas importadas, los textos incluyen metadatos para convertirlos al editar.

| Aprobado | ID | Formato | Capas u objetos superiores | Textos |
|---|---|---|---:|---:|
| ☐ | real-chile-07-c | Capas | 13 | 4 |
| ☐ | real-chile-06 | Capas | 18 | 11 |
| ☐ | real-chile-04-b | Capas | 17 | 6 |
| ☐ | real-chile-05 | Capas | 17 | 6 |
| ☐ | real-chile-03 | Capas | 17 | 6 |
| ☐ | real-chile-02 | Capas | 17 | 6 |
| ☐ | real-chile-01 | Capas | 17 | 6 |
| ☐ | real-chile-04 | Capas | 17 | 6 |
| ☐ | real-chile-07-b | Capas | 13 | 4 |
| ☐ | real-chile-07 | Capas | 13 | 4 |
| ☐ | campeonas-01 | Capas | 23 | 4 |
| ☐ | match-01 | Capas | 35 | 8 |
| ☐ | resultado-06 | Capas | 21 | 11 |
| ☐ | campeonas-02 | Capas | 14 | 6 |
| ☐ | campeonas-03 | Capas | 18 | 4 |
| ☐ | campeonas-04 | Capas | 15 | 5 |
| ☐ | campeonas-05 | Capas | 15 | 5 |
| ☐ | campeonas-06 | Capas | 20 | 5 |
| ☐ | match-02 | Capas | 31 | 12 |
| ☐ | match-03 | Capas | 27 | 9 |
| ☐ | match-04 | Capas | 21 | 6 |
| ☐ | match-05 | Capas | 20 | 4 |
| ☐ | match-06 | Capas | 22 | 6 |
| ☐ | resultado-01 | Capas | 22 | 12 |
| ☐ | resultado-02 | Capas | 25 | 13 |
| ☐ | resultado-03 | Capas | 25 | 11 |
| ☐ | resultado-04 | Capas | 23 | 13 |
| ☐ | resultado-05 | Capas | 25 | 13 |
| ☐ | resultado-07 | Capas | 33 | 12 |
| ☐ | resultado-08 | Capas | 30 | 11 |
| ☐ | resultado-09 | Capas | 29 | 11 |
| ☐ | md-cinco-franjas | Escena | 31 | 8 |
| ☐ | md-mosaico-azul | Escena | 33 | 7 |
| ☐ | md-cartas-de-juego | Escena | 27 | 8 |
| ☐ | md-duelo-de-escudos | Escena | 28 | 8 |
| ☐ | md-la-camiseta | Escena | 17 | 8 |
| ☐ | resultado-bajo-las-luces | Escena | 22 | 12 |
| ☐ | alineacion-once-inicial | Escena | 72 | 40 |
| ☐ | campeonas-noche-de-copa | Escena | 14 | 5 |
