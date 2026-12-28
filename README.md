# Sorteo de alumnos

Salón en pixel art para repartir la palabra y registrar participaciones en clase.

![Entradas de profesor y alumno](docs/entradas.png)

## Quién usa qué

- **Profesor:** entra con una clave de 4 números. Crea clases, acepta alumnos y registra participaciones. [Guía](docs/GUIA-PROFESOR.md)
- **Alumno:** entra con su número de cuenta de 8 números. Ve el salón y solo su propio avance. [Guía](docs/GUIA-ALUMNO.md)

## Carpetas

| Carpeta | Contenido |
|---|---|
| `src/js/salon.js` | Dibujo del salón y los personajes |
| `src/js/alumnos.js` | Pantallas y lógica de la app |
| `src/js/juegos.js` | Sorteos dentro del salón |
| `src/css` | Estilos |
| `base` | Juegos originales; `build.js` les cambia la paleta |
| `api` | Funciones de Vercel: acceso, datos, alumnos y buzón |
| `docs` | Guías y capturas |

## Armar

```bash
npm ci
node build.js
```

El resultado queda en `public/`. Las funciones de `api/` necesitan Vercel con un almacén Blob privado conectado al proyecto.

## Datos

Los nombres, correos, números de cuenta y participaciones viven en Vercel Blob, no en este repositorio. No subas aquí listas de alumnos ni claves.

## Créditos

- Iconos y siluetas: [pixelarticons](https://github.com/halfmage/pixelarticons), de Gerrit Halfmann (MIT)
- Tipografía: Jersey 10 (OFL), con Fontsource

## Personalizar

Todo lo que cambia de una escuela o de una persona está en `src/js/tema.js`: nombre, colores, logo (una matriz de `#` y `.`), si aparece el personaje del profesor y el escritorio. Al guardar el archivo, la app cambia sola.
