# Mi Billetera

Registro de ingresos y gastos (banco y efectivo). Front-end en HTML, CSS y JavaScript;
API REST en Node.js + Express; base de datos SQLite; autenticación con bcrypt y JWT.

## Instalar y ejecutar
Requiere Node.js 22 o superior.

```bash
npm install
cp .env.example .env      # complete JWT_SECRET, ADMIN_PASSWORD y DEMO_PASSWORD
npm start                 # http://localhost:3000   (npm run dev reinicia al guardar)
```

Para generar `JWT_SECRET`:
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## Probar
```bash
npm test
```
`pruebas.http` contiene peticiones manuales (extensión REST Client de VS Code).

## Desplegar en Render
1. Suba el repositorio a GitHub.
2. En render.com: **New > Blueprint** y elija el repositorio (usa `render.yaml`).
3. Escriba `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_EMAIL` y `DEMO_PASSWORD`
   (cuentas solo para la evaluación). `JWT_SECRET` se genera automáticamente.
4. Espere el despliegue y abra la URL pública.

**Plan gratuito:** el servicio se suspende tras 15 minutos sin visitas y la base SQLite
se borra al suspenderse, reiniciarse o redesplegarse. Las cuentas de `ADMIN_*` y `DEMO_*`
y las categorías iniciales se vuelven a crear solas al arrancar.

## Roles
| Rol | Puede |
|---|---|
| usuario | Crear, ver, editar y eliminar sus propios movimientos |
| administrador | Crear, editar y eliminar categorías; ver la lista de usuarios |

## Estructura
```
server.js                 arranque
src/app.js                aplicación Express
src/config.js             variables de entorno
src/db.js                 esquema SQLite
src/cuentas-iniciales.js  administrador y usuario de prueba
src/middleware/auth.js    verificarToken y permitirRoles
src/routes/               una ruta por recurso (express.Router)
src/utils/                validaciones y respuestas
public/                   front-end
tests/                    Jest + Supertest
```
