# Country Clash

**Country Clash** es un juego web hecho con **React + Vite** donde debes elegir que pais tiene mayor poblacion.

Cada acierto suma un punto. El país que estaba a la derecha (abajo en pantallas verticales) pasa a ser el país de referencia de la siguiente ronda, con su población visible. La partida termina al fallar o al completar todos los países. Si las poblaciones son iguales, ambas elecciones son correctas.

## Demo

[Jugar en GitHub Pages](https://juanbeltranv.github.io/country-clash/)

## Vista Previa

<p align="center">
  <a href="https://juanbeltranv.github.io/country-clash/" target="_blank">
    <img src="public/assets/preview-example.png" alt="Vista previa de Country Clash" width="700">
  </a>
</p>

## Caracteristicas

- Siluetas reales de paises usando `world-atlas`, `topojson-client` y `d3-geo`.
- Comparacion entre bandera, nombre y poblacion de dos paises.
- Puntaje actual y mejor puntaje guardado localmente.
- Modales de victoria y derrota, con opción para reiniciar rápidamente.
- Bloqueo de elecciones durante la revelación y recuperación de errores de carga.
- Datos locales de respaldo para que GitHub Pages siga funcionando aunque cambie la API publica.
- Interfaz oscura y responsive para escritorio y telefono.

- Controles con teclado: 1/2, flechas izquierda/derecha en horizontal y arriba/abajo en vertical.
- Retroalimentación por símbolos, foco visible y respeto por movimiento reducido.

## Tecnologias

- [React](https://react.dev/)
- [Vite](https://vitejs.dev/)
- [D3 Geo](https://github.com/d3/d3-geo)
- [TopoJSON Client](https://github.com/topojson/topojson-client)
- [world-atlas](https://github.com/topojson/world-atlas)
- [GitHub Pages](https://pages.github.com/)

## Instalacion Local

```bash
git clone https://github.com/JuanBeltranV/country-clash.git
cd country-clash
npm install
npm run dev
```

Luego abre:

```text
http://localhost:5173
```

## Pruebas y CI/CD

Ejecuta `npm test` para las pruebas unitarias del motor. El pipeline de GitHub Actions verifica también 26 viewports en Chromium, Firefox y WebKit antes de desplegar a GitHub Pages.
