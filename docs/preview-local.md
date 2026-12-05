# Vista previa local — Country Clash responsive

No modifica ni despliega la versión pública de GitHub Pages.

1. Extrae completamente el ZIP.
2. En la carpeta extraída (la que contiene la subcarpeta country-clash), abre PowerShell.
3. Ejecuta: `python -m http.server 8080 --bind 0.0.0.0` (requiere Python instalado; en Windows también puedes usar `py -m http.server 8080 --bind 0.0.0.0`).
4. En el PC abre http://localhost:8080/country-clash/.
5. Para probar desde el teléfono, conecta ambos dispositivos a la misma red Wi-Fi. Ejecuta `ipconfig` en otra ventana de PowerShell y busca la dirección IPv4 del adaptador activo. En el teléfono abre http://DIRECCION_IPV4:8080/country-clash/. Si Windows solicita autorización de firewall, permite únicamente redes privadas de confianza.
6. Gira el teléfono, muestra/oculta las barras del navegador, juega varias rondas y reinicia. Comprueba que no exista desplazamiento ni recortes y que las tarjetas aprovechen la pantalla.
7. Para finalizar, Ctrl+C en la terminal. No abras el puerto en el router ni expongas este servidor a Internet.

La aplicación utiliza datos de población de respaldo y banderas externas; se necesita acceso a Internet para obtener estas últimas.
