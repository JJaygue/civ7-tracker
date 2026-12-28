# Civilization VII Tracker

Una PWA bilingüe para seguir desafíos, planificar partidas y consultar tu progreso en Civilization VII.

**[Abrir Civilization VII Tracker](https://jjaygue.github.io/civ7-tracker/)**

[![PWA · Offline-first](https://img.shields.io/badge/PWA-Offline--first-5b8def?logo=pwa&logoColor=white)](https://jjaygue.github.io/civ7-tracker/)
[![Vanilla JavaScript](https://img.shields.io/badge/Vanilla-JavaScript-f7df1e?logo=javascript&logoColor=222)](https://github.com/JJaygue/civ7-tracker)
[![Bilingüe ES/EN](https://img.shields.io/badge/Idioma-ES%20%2F%20EN-7b61a8)](https://github.com/JJaygue/civ7-tracker)
[![Firebase Sync opcional](https://img.shields.io/badge/Firebase-Sync%20opcional-ffca28?logo=firebase&logoColor=222)](https://firebase.google.com/)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222?logo=githubpages&logoColor=white)](https://pages.github.com/)

![Pantalla principal de Civilization VII Tracker: buscador, filtros y tarjetas de desafíos](./docs/portada.png)

## Tu progreso, tus partidas

Civilization VII Tracker reúne el catálogo de desafíos y el seguimiento de tus partidas en una interfaz rápida, adaptable a escritorio y móvil. El catálogo incluido actualmente contiene **2.585 desafíos**, **42 categorías** y **10 packs DLC**.

### Funcionalidades

- **Interfaz condensada:** cabecera con acceso a Novedades y al Planificador, junto a un menú de Cuenta con Estadísticas, Exportar/Importar JSON, gestión de DLCs y sincronización en la nube.
- **Búsqueda y filtros rápidos:** encuentra desafíos al instante y filtra por era, origen (juego base o DLC) y estado.
- **Fundación y Líderes:** consulta estas categorías en modales dedicados y sigue el progreso mediante tarjetas con casillas de finalización y notas personales.
- **Planificador de partidas:** combina desafíos compatibles para una misma sesión según líder, era inicial, civilizaciones y objetivos; revisa pendientes y sugiere una partida óptima.
- **Estadísticas:** consulta el progreso general y por era, la actividad y los hitos destacados.
- **Cuenta y colección:** gestiona preferencias de DLC, consulta estadísticas y exporta o importa copias JSON del progreso.
- **Offline-first e instalable:** la aplicación puede usarse sin registro; guarda el progreso localmente y puede instalarse como PWA para acceder también sin conexión.
- **Sincronización en la nube opcional:** inicia sesión con Firebase Authentication para sincronizar progreso y planificación entre dispositivos mediante Cloud Firestore.
- **Español e inglés:** cambia el idioma de la interfaz y del contenido localizado.
- **Diseño responsive:** la interfaz se adapta a pantallas grandes y móviles.

## Capturas de la aplicación

|  |  |
|:---:|:---:|
| ![Progreso por líderes](./docs/lideres.png)<br>**Progreso por líderes** | ![Planificador de partidas](./docs/planificador.png)<br>**Planificador de partidas** |
| ![Estadísticas y desglose](./docs/estadisticas.png)<br>**Estadísticas y desglose** | ![Menú de Cuenta, copias y nube](./docs/cuenta.png)<br>**Menú de Cuenta, copias y nube** |

## Ejecutar en local

La aplicación es una PWA estática: está construida con HTML, CSS y módulos Vanilla JavaScript, y no necesita instalar dependencias ni ejecutar un paso de compilación. Sirve la carpeta raíz con Python:

```bash
python -m http.server 8000
```

Después, abre <http://localhost:8000/>. También puedes usar una extensión como Live Server en VS Code. Se necesita un servidor local porque la aplicación carga el catálogo JSON mediante `fetch()`.

## Arquitectura

- `index.html` y `styles.css`: estructura de la interfaz y diseño responsive.
- `app.js`, `js/` y `sync.js`: lógica de la aplicación, interfaz y sincronización opcional.
- `data/`: catálogo de desafíos, categorías, iconos de civilizaciones y packs DLC.
- `manifest.json` y `sw.js`: instalación PWA, caché de recursos y soporte offline.
- `firestore.rules`: reglas de acceso de la sincronización opcional con Firestore.

## Privacidad

Sin iniciar sesión, el progreso permanece en el almacenamiento local del navegador (`localStorage`). La conexión con Firebase es opcional: solo se activa al iniciar sesión para usar la sincronización en la nube.

---

**[Abrir la aplicación en GitHub Pages](https://jjaygue.github.io/civ7-tracker/)**
