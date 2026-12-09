# Locos por las Polas — Sistema de Fidelización

Ecosistema de fidelización tipo *WinStamp* con 3 componentes: **App del Cliente**, **App del Negocio** y **Supabase** (backend).

## Estructura

```
locos-polas-app/
├── cliente/      # App del Cliente (React Native/Expo → Web App en Vercel)
│   ├── App.js    # Registro anónimo, QR, historial de sellos
│   ├── app.json
│   ├── vercel.json
│   └── package.json
├── business/     # App del Negocio (panel admin, escáner, +1/-1 punto)
└── supabase/     # Migraciones SQL (schema, RLS, triggers)
```

## Requisitos

- Node.js ≥ 20
- Cuenta en [Supabase](https://supabase.com) y en [Vercel](https://vercel.com)

---

## 1. Despliegue de la App del Cliente en Vercel

### 1.1 Subir a GitHub

```bash
cd locos-polas-app
git init
git add .
git commit -m "Inicial: app cliente + negocio"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/locos-polas-app.git
git push -u origin main
```

### 1.2 Conectar en Vercel

1. Entra a **vercel.com → New Project → Import** y elige el repo `locos-polas-app`.
2. En **Root Directory** escribe: `cliente`.
3. **Framework Preset**: `Other`.
4. Vercel detecta automáticamente `vercel.json`, que ya define:
   - Build: `npx expo export -p web`
   - Output: `dist`
5. Click **Deploy**.

Al terminar obtienes una URL limpia tipo `https://locos-polas-app.vercel.app`.

### 1.3 Generar el QR definitivo

Ese enlace HTTPS es el que debe abrir el cliente en su navegador (sin Expo Go). Puedes generar un QR que apunte a esa URL con cualquier generador (ej. `api.qrserver.com`):

```
https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=https://locos-polas-app.vercel.app
```

### 1.4 Prueba local (opcional)

```bash
cd cliente
npm install
npx expo export -p web   # genera dist/
npx serve dist           # o abre dist/index.html
```

---

## 2. Base de datos (Supabase)

Las migraciones están en `supabase/migrations/`. Ejecútalas en el **SQL Editor** de Supabase en orden.

| Tabla | Descripción |
|-------|-------------|
| `businesses` | Negocios registrados |
| `profiles` | Perfiles de usuarios (rol client/business, `approved` para acceso de empleados) |
| `transactions` | Sellos/puntos entregados (con auditoría `performed_by`) |
| `rewards` | Recompensas del programa de fidelidad |
| `challenges` | Retos (objetivos por periodo) |
| `publications` | Mensajes del negocio a clientes (broadcast o 1 a 1) |
| `comments` | Reseñas/valoraciones de clientes (1-5 estrellas) |

## Consola del Negocio

- **Clientes**: registro, puntos y qué empleado dio cada punto.
- **Estadísticas**: gráfico de puntos por cliente (top 8) + resumen.
- **Publicaciones**: mensajes a todos o a un cliente específico.
- **Comentarios**: ver/borrar reseñas con promedio de estrellas.
- **Fidelidad**: crear/borrar recompensas.
- **Empleados**: ver quién se registró y dar/quitar acceso.

---

## 3. Variables de entorno

La URL y la anon key de Supabase están en `App.js`. Para producción conviene moverlas a variables de entorno de Vercel (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`).

---

## 4. Stack

- **Frontend:** React Native + Expo (web y móvil)
- **Backend:** Supabase (PostgreSQL, Auth, Realtime)
- **Librerías:** `@supabase/supabase-js`, `expo-camera` (negocio), `@expo/vector-icons`
