# Scraper de Jurisprudencia del Poder Judicial

Este proyecto consulta el buscador de jurisprudencia del Poder Judicial del Perú, recorre sus páginas de resultados y guarda la información encontrada en JSON. También puede descargar los PDF asociados a cada expediente.

Está hecho en TypeScript con peticiones HTTP (`axios`) y parsing de HTML (`cheerio`). No usa Puppeteer, Playwright ni ningún navegador automatizado.

## Requisitos

- Node.js 20 o superior.
- npm.
- Acceso al sitio del Poder Judicial. Fuera de Perú puede ser necesario usar una VPN con ubicación en Perú.

## Instalación

```bash
npm install
```

## Prueba rápida

Para consultar dos páginas sin descargar los PDF:

```bash
npm run scrape -- --query penal --max-pages 2 --no-download
```

Para consultar un documento y descargar su PDF:

```bash
npm run scrape -- --query penal --max-documents 1
```

La información queda en `data/documentos.json`, los PDF en `downloads/` y las descargas que no se pudieron completar en `logs/descargas-fallidas.json`.

## Ejecución completa

El siguiente comando recorre todas las páginas disponibles y descarga sus documentos:

```bash
npm run scrape -- --query penal
```

Es una ejecución larga. El scraper espera un segundo entre peticiones para no sobrecargar el servidor. Si se interrumpe, los PDF que ya existen no se vuelven a descargar.

Opciones disponibles:

| Opción | Descripción | Valor inicial |
| --- | --- | --- |
| `--query texto` | Texto que se envía al buscador | `penal` |
| `--max-pages n` | Máximo de páginas; `0` significa todas | `0` |
| `--max-documents n` | Máximo de documentos; `0` significa todos | `0` |
| `--no-download` | Solo extrae los datos | desactivado |
| `--delay ms` | Espera entre peticiones | `1000` |
| `--retries n` | Reintentos de una descarga con error 429 | `4` |
| `--output ruta` | Archivo JSON de resultados | `data/documentos.json` |
| `--downloads ruta` | Carpeta para los PDF | `downloads` |
| `--failures ruta` | Archivo de descargas fallidas | `logs/descargas-fallidas.json` |

Por ejemplo:

```bash
npm run scrape -- --query casacion --max-pages 5 --delay 1500
```

## Cómo funciona

El sitio utiliza JSF y RichFaces. Por eso no basta con hacer una petición directa a `resultado.xhtml`.

1. Se abre `inicio.xhtml` para obtener la cookie de sesión y el `javax.faces.ViewState`.
2. Se envía el formulario de búsqueda igual que lo hace la lupa de la página de inicio.
3. Se extraen los expedientes y sus enlaces de descarga con Cheerio.
4. Para avanzar, se reproduce la petición AJAX del paginador de RichFaces. Cada respuesta trae un `ViewState` nuevo que se usa en la siguiente página.
5. Los resultados se guardan después de cada página para no perder todo el avance si el proceso se corta.
6. Cada PDF recibe un nombre formado por el número de expediente, el tipo de recurso y su UUID.

Cuando una descarga responde con `429 Too Many Requests`, se reintenta con espera exponencial. Si el servidor envía `Retry-After`, se respeta ese valor. Al agotarse los intentos, el documento se agrega al archivo de fallos y el scraper continúa con el siguiente.

## Verificaciones

Las comprobaciones locales no necesitan conectarse al sitio:

```bash
npm test
```

Para verificar el flujo real de búsqueda y la segunda página:

```bash
npm run smoke:search
```

El sitio puede responder ocasionalmente con un error 500. El comando principal abre una sesión nueva y vuelve a intentar hasta tres veces durante el inicio.

## Estructura principal

```text
src/
  http/          cliente HTTP y manejo de cookies
  jsf/           lectura de ViewState y respuestas parciales
  scraper/       búsqueda, paginación, extracción y descarga
  types/         tipos de los documentos
  index.ts       argumentos y punto de entrada
tests/fixtures/  respuestas guardadas para las verificaciones locales
```
