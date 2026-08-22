# QR Scanner de Escritorio

Aplicación de escritorio hecha con Electron para escanear y generar códigos QR desde Windows.

Permite:

- Escanear QR con la cámara del ordenador.
- Escanear QR desde una imagen.
- Generar códigos QR para enlaces o texto.
- Abrir enlaces automáticamente en el navegador predeterminado.
- Copiar contenido y contraseñas al portapapeles.
- Detectar redes Wi‑Fi desde QR e intentar conectar el equipo automáticamente.
- Cambiar entre modo claro y modo oscuro.

## Tecnologías

- Electron
- qr-scanner
- qrcode
- HTML, CSS y JavaScript

## Requisitos

- Windows
- Node.js 18 o superior
- npm
- Cámara web opcional para el escaneo en vivo

## Instalación

1. Clona o descarga el proyecto.
2. Entra en la carpeta del proyecto.
3. Instala las dependencias:

```bash
npm install
```

## Ejecución

Para iniciar la aplicación:

```bash
npm start
```

Si PowerShell bloquea `npm`, prueba con:

```bash
npm.cmd start
```

## Uso

### Escanear QR

1. Abre la pestaña `Escanear QR`.
2. Selecciona la cámara.
3. Pulsa `Iniciar`.
4. Enfoca el código QR.

Comportamiento:

- Si el QR contiene una web, se abre automáticamente.
- Si contiene texto, podrás copiarlo.
- Si contiene una red Wi‑Fi, verás los datos detectados y la opción de conexión.

### Escanear imagen

1. Abre la pestaña `Escanear imagen`.
2. Arrastra una imagen o pulsa `Seleccionar imagen`.
3. La aplicación leerá el QR y mostrará el resultado.

### Generar QR

1. Abre la pestaña `Generar QR`.
2. Escribe una URL o cualquier texto.
3. Pulsa `Generar`.
4. Si quieres guardar la imagen, pulsa `Descargar PNG`.

## Conexión Wi‑Fi

La app reconoce QR con formato de Wi‑Fi, por ejemplo:

```text
WIFI:S:MiRed;T:WPA;P:MiClave;;
```

Notas:

- La conexión automática está pensada para Windows.
- Algunas redes o configuraciones de seguridad pueden requerir conexión manual.
- Si Windows rechaza el perfil, la app muestra el error devuelto por `netsh`.

## Estructura del proyecto

- `main.js`: proceso principal de Electron e integración con el sistema.
- `preload.js`: puente seguro entre Electron y la interfaz.
- `renderer.js`: lógica de la interfaz y del escáner.
- `index.html`: estructura principal de la app.
- `styles.css`: diseño visual.
- `package.json`: scripts y dependencias.

## Scripts

```bash
npm start
```

## Publicación en GitHub

El proyecto incluye `.gitignore` para evitar subir:

- `node_modules`
- cachés locales
- carpetas temporales de Electron
- logs

## Estado actual

Proyecto funcional con:

- escaneo por cámara,
- escaneo por imagen,
- generación de QR,
- conexión Wi‑Fi desde QR,
- interfaz con navegación por pestañas.
