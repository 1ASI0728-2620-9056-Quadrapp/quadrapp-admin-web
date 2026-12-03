# Quadrapp Admin Web

Portal web responsive para los roles institucionales `ADMIN` y `OPERATOR`, construido con Vue 3, Vuetify y TypeScript. Consume la API REST de Quadrapp; no reemplaza ni modifica el backend o la aplicación móvil.

## Requisitos

- Node.js 20.19+ (o 22.12+)
- Backend Quadrapp disponible y accesible desde el navegador

## Ejecutar en local

```sh
npm install
Copy-Item .env.example .env
npm run dev
```

Configura `VITE_API_BASE_URL` en `.env` con la URL base de la API, incluyendo `/api/v1` (por defecto `http://localhost:8080/api/v1`). El servidor debe permitir solicitudes CORS desde el origen del frontend.

Para validar la aplicación y generar el bundle de producción:

```sh
npm run build
npm run preview
```

## Despliegue

La consola se publica en Vercel como sitio estático (`vercel.json`): Vite genera `dist/` y todas las rutas se reescriben a `index.html`, para que recargar una ruta como `/devices` no responda 404.

- Variable de entorno del proyecto en Vercel: `VITE_API_BASE_URL` (por ejemplo `https://api.54-198-188-252.sslip.io/api/v1`). Se lee al compilar, así que un cambio requiere un nuevo despliegue.
- El backend debe incluir el dominio de la consola en `CORS_ALLOWED_ORIGINS`.

## Funcionalidades

- Inicio de sesión institucional con OTP, renovación del token rotativo y cierre de sesión.
- Resumen operativo armado con ocupación, inventario de dispositivos e incidencias.
- Administración de estacionamientos, zonas, niveles, espacios y accesos.
- Salud de dispositivos, asignaciones e incidencias, con acciones de escritura solo para `ADMIN`.
- Analítica de snapshots por zona, pronósticos y error absoluto medio.
- Calendario de clases, exámenes, recesos y eventos del campus.
- Dominios institucionales, listado del equipo e invitaciones para roles `ADMIN` y `OPERATOR`.
- La interfaz de operación completa es para `ADMIN`; `OPERATOR` conserva el monitoreo de inicio y dispositivos, según los permisos descritos en el informe y aplicados por el backend.

## Alcance actual de la API

La interfaz refleja las capacidades expuestas actualmente por el backend:

- Estacionamientos, zonas, niveles, espacios y accesos se pueden consultar y crear. No hay rutas para editar o eliminar estos recursos, ni para publicar manualmente una versión del layout. Los parámetros del estacionamiento se envían al registrarlo; la API no expone una operación de edición posterior.
- Los dominios se pueden consultar y añadir. Su verificación y retiro corresponden al equipo `PLATFORM_ADMIN`.
- Los eventos del calendario se pueden consultar, crear y cancelar; cancelar conserva el registro y no se puede revertir.
- El backend no incluye `/console/overview`; el inicio combina las rutas existentes de estacionamientos, ocupación, dispositivos e incidencias. Si alguna ruta falla, la vista muestra el error en lugar de simular datos.

La API, y no las restricciones visuales, es la autoridad para los permisos. Se envía el access token como `Bearer` y se renueva ante `401` usando el endpoint de refresh del backend.
