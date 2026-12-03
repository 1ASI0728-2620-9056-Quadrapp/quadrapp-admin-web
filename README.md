# Quadrapp Admin Web

Consola web de plataforma de Quadrapp, solo para el rol `PLATFORM_ADMIN`, construida con Vue 3, Vuetify y TypeScript. Consume la API REST de Quadrapp; no reemplaza ni modifica el backend o la aplicación móvil.

La versión anterior para los roles institucionales `ADMIN` y `OPERATOR` se conserva en la rama `admin-operator-console`.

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

Para ejecutar las pruebas (Vitest, Vue Test Utils y jsdom), validar la aplicación y generar el bundle de producción:

```sh
npm test
npm run build
npm run preview
```

## Despliegue

La consola se publica en Vercel como sitio estático (`vercel.json`): Vite genera `dist/` y todas las rutas se reescriben a `index.html`, para que recargar una ruta como `/devices` no responda 404.

- Variable de entorno del proyecto en Vercel: `VITE_API_BASE_URL` (por ejemplo `https://api.54-198-188-252.sslip.io/api/v1`). Se lee al compilar, así que un cambio requiere un nuevo despliegue.
- El backend debe incluir el dominio de la consola en `CORS_ALLOWED_ORIGINS`.
- Para que el correo de invitación abra esta consola, el backend debe tener `INVITATION_URL_BASE=https://quadrapp-admin-web.vercel.app/accept-invitation` (el backend agrega `?token=<token>`).
- Opcional: `VITE_APP_DOWNLOAD_URL` muestra el botón «Descargar la aplicación» tras aceptar una invitación.

## Funcionalidades

- Inicio de sesión con OTP, renovación del token rotativo y cierre de sesión. Una sesión sin el rol `PLATFORM_ADMIN` ve un mensaje claro y la opción de cerrar sesión, sin acceso a las vistas.
- **Dashboard general** (`GET /platform/overview`): universidades activas y en onboarding, estacionamientos, ocupación de la plataforma, dispositivos con incidencias, alertas de dispositivos sin comunicación y una fila por universidad.
- **Universidades** (`GET /iam/institutions`): directorio con búsqueda y filtro por estado, y **alta en 3 pasos** (datos de la universidad, dominios de correo, primer administrador) que se envía en un solo `POST /iam/institutions/onboardings`. Los errores 400, 409 y 422 del backend se muestran en el campo y el paso que corresponden.
- **Ficha de universidad** (`GET /platform/institutions/{institutionId}`, `GET /iam/institutions/{institutionId}/users` y `/domains`): estacionamientos con su ocupación, administradores y operadores, dominios y resumen de dispositivos.
- **Inventario IoT global** (`GET /platform/devices`): dispositivos de todas las universidades con filtros por universidad, salud, tipo e identificador; los filtros viven en la URL (`/devices?institutionId=7&status=UNREACHABLE`).
- **Aceptar invitación** (`/accept-invitation?token=…`, pública, sin sesión): el enlace del correo de invitación lleva a esta página, que envía `POST /iam/invitation-acceptances` con `invitationToken` y `fullName`. Muestra el éxito con el siguiente paso (descargar la app e iniciar sesión) y los estados de enlace no válido o ya usado, invitación vencida y universidad no habilitada.

La API, y no las restricciones visuales, es la autoridad para los permisos. Se envía el access token como `Bearer` y se renueva ante `401` usando el endpoint de refresh del backend.
