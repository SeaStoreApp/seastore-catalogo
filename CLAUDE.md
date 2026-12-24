# Catálogo de SeaStore

La lista de apps que enseña SeaStore, con sus imágenes. La especificación es `docs/SPEC.md` del repositorio `seastore`, que está en la carpeta de al lado. Quien lleva el proyecto no es programador: explica paso a paso lo que tenga que hacer.

## Comandos

| Para | Comando |
|---|---|
| Comprobar todo | `npm run comprobar` |
| Traer las imágenes aprobadas y apuntar sus huellas | `npm run imagenes` |
| Preparar lo que se publica, en `publicado/` | `npm run construir` |

No hay nada que instalar: solo Node 24 o posterior. Sigue así, porque aquí se firmará el catálogo.

## Cómo se publica

Una rama, una propuesta en GitHub, «Comprobaciones» en verde y quien lleva el proyecto la une. Al unirla a `main` se publica sola en `https://seastoreapp.github.io/seastore-catalogo/`.

## Reglas

- El sello «Cálculos comprobados» solo lo activa quien lleva el proyecto. `tests/sellos.test.mjs` lo vigila: no cambies su lista sin que lo confirme.
- Una app que no se puede obtener todavía va en `proximamente`, sin enlace, versión, novedades ni sello.
- `validador/validar.ts` no importa nada: SeaStore usa una copia idéntica. Si cambia uno, cambia el otro.
- Los iconos y las portadas se dibujan y se aprueban en `seastore`. Aquí solo llega la copia.
- Las claves de firma van en `~/SeaStore-claves/`, fuera del proyecto. No se leen, igual que `.env`.
- Ni archivos ni commits llevan datos personales, claves o rutas con el nombre de usuario de Windows. El nombre de paquete de la Store lleva el de su autor: tampoco va aquí.
- El hook `Stop` usa `npm run comprobar`. No lo desactives ni lo rodees: si falla, el error está en los archivos.
- Una rama por tarea, commits pequeños y solo lo necesario. Lo que veas fuera de la tarea se avisa, no se arregla.
