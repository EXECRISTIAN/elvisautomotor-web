# Catálogo de autos (planillas de origen)

Planillas de referencia con las marcas, modelos y versiones que se venden en Argentina.
La app no las lee directamente: de acá salen las listas del código.

| Archivo | Contenido | Se usa en |
| --- | --- | --- |
| `modelos_autos_por_marca.csv` | Marca, Modelo (58 marcas, 1.071 modelos) | `features/lib/vehicleCatalog.ts` (`VEHICLE_CATALOG`) |
| `modelos_y_versiones.csv` | Marca, Modelo, Versión, Años de producción (~11.000 versiones) | `features/lib/vehicleYears.ts` (`VEHICLE_YEARS`) |

Para sumar una marca, un modelo o una versión: agregar la fila acá y la misma entrada en el
archivo `.ts` correspondiente. En `vehicleYears.ts` las claves van normalizadas (minúsculas,
sin acentos, solo letras y números) y los años como `"2005-2026"`, o `"2005-"` si se sigue
fabricando. Logos de marca: `public/images/marcas/<marca>.png` (y la clave en `LOGOS`, al final
de `vehicleCatalog.ts`).
