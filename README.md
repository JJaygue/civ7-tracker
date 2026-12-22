# Civ VII · Tracker de Desafíos

[![Validar proyecto Civ VII Tracker](https://github.com/JJaygue/civ7-tracker/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/JJaygue/civ7-tracker/actions/workflows/validate.yml)
[![Abrir la aplicación](https://img.shields.io/badge/Abrir%20la%20aplicaci%C3%B3n-GitHub%20Pages-d4a017?style=flat&logo=githubpages&logoColor=white)](https://jjaygue.github.io/civ7-tracker/)

[![Vista principal de Civ VII Tracker](docs/preview.png)](https://jjaygue.github.io/civ7-tracker/)

[![Abrir la aplicación](https://img.shields.io/badge/Abrir%20la%20aplicaci%C3%B3n-GitHub%20Pages-d4a017?style=flat&logo=githubpages&logoColor=white)](https://jjaygue.github.io/civ7-tracker/)

![Civ VII Tracker - preview](docs/preview.png)

![Civ VII Tracker - run-planner](docs/run-planner.png)

Aplicación web estática (sin backend ni dependencias externas) para llevar el seguimiento de desafíos, hitos, maravillas, líderes y civilizaciones de **Civilization VII**.

Todo el progreso se guarda automáticamente en el navegador (`localStorage`). La importación valida los datos, ignora IDs que no existan en el catálogo y guarda una copia recuperable del progreso anterior antes de reemplazarlo.

## Funcionalidades principales

- **Seguimiento en tiempo real:** progreso global, por era y por categoría (Fundación y Líderes).
- **Bilingüe ES / EN:** cambio instantáneo entre español e inglés para interfaz, categorías, eras, orígenes, civilizaciones y requisitos/descripciones.
- **Filtros rápidos y búsqueda:**
  - Buscador en vivo por ID, requisito, descripción, civilización, líder o notas.
  - Botones segmentados de **Era** (`ANT`, `EXP`, `MOD`), **Origen** (`Base`, `DLC`) y **Estado** (`Todos`, `Hechos`, `Pendientes`).
  - Toggle de **★ Solo metas** y chips interactivos de filtros activos.
  - Ordenación por `ID`, `Metas primero`, `Pendientes primero` o `Completados recientes`.
- **Atajos de teclado:** `/` para enfocar el buscador y `Esc` para limpiar filtros (cuando no estás escribiendo ni con el modal abierto).
- **Plan de partida (Run Planner):**
  - Selección de líder, era inicial y una civilización por cada era aplicable (oculta automáticamente eras anteriores).
  - Separación entre **Líder**, **Civilización**, **Maravillas**, **Tutoriales y hazañas** e **Hitos acumulativos** (opcional).
  - Iconos, descripciones, checks sincronizados con el progreso global y botón **Copiar** en formato checklist Markdown.
- **Exportar / Importar JSON con respaldo recuperable:** antes de reemplazar el progreso, la app guarda una copia en `localStorage` que puede recuperarse con **Restaurar copia** (pide confirmación). Se aceptan copias antiguas sin campo de versión; los IDs desconocidos o registros inválidos se omiten y se resumen en pantalla.
- **Protección de datos locales:** si el progreso guardado está corrupto, la app conserva el valor original, intenta guardar una copia en cuarentena y bloquea escrituras automáticas hasta que el usuario lo exporte o decida iniciar sin progreso. Los errores de almacenamiento se muestran también en móvil.

## Estructura del proyecto

- `.github/workflows/validate.yml` — Validación automática en GitHub Actions.
- `assets/favicon.svg` — Favicon vectorial del tema oscuro y dorado.
- `assets/icons/` — Iconos PNG (líderes, civs, eras y maravillas).
- `data/categories.json` — Categorías y líderes (`CATEGORIA_ES` / `CATEGORIA_EN`).
- `data/challenges.json` — Catálogo de desafíos (`*_ES` / `*_EN` e iconos).
- `data/civ-icons.json` — Mapeo de civilización a archivo de icono.
- `scripts/check-icons.mjs` — Valida rutas de iconos de categorías, civilizaciones y desafíos con coincidencia case-sensitive.
- `tests/core.test.mjs` — Pruebas nativas de esquema, persistencia y Run Planner (`node:test`, sin dependencias externas).
- `app.js` — Lógica de estado, filtros, i18n y Plan de partida.
- `index.html` — Estructura semántica y modal del Plan de partida.
- `styles.css` — Diseño responsive y tema oscuro.

## Uso en local

Como la aplicación carga los archivos JSON mediante `fetch()`, conviene abrirla con un servidor local (por ejemplo, **Live Server** en VS Code o Node.js):

```powershell
npx serve .
```

## Validación antes de subir cambios

```powershell
node --check app.js
node ./scripts/check-icons.mjs
node --test tests/core.test.mjs
```

Estas comprobaciones también se ejecutan en **GitHub Actions** (`.github/workflows/validate.yml`) con Node.js 20 en cada `push` a `main` o `feat/**` y en cada `pull_request`.

## Publicación en GitHub Pages

1. Ve a **Settings → Pages** en el repositorio de GitHub.
2. En **Build and deployment → Source**, elige **Deploy from a branch**.
3. Selecciona la rama `main` y la carpeta `/ (root)` y pulsa **Save**.
