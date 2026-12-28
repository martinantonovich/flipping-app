# Flipping de propiedades

App web para llevar las cuentas de la compra, reforma y venta de propiedades: gastos y aportes en pesos o dólares con la cotización del día, rubros, socios, medios de pago, proveedores, presupuesto, venta y escenarios, TIR, precio mínimo y comparación del m² contra el mercado de la zona. Tablero de varias obras y exportación a Excel y PDF.

- **Next.js 16** en **Vercel** (plan Hobby).
- **Supabase**: base de datos Postgres, login con email y contraseña, archivos de comprobantes.
- **Cotización del dólar automática**: todos los días a las 19 h (Argentina) el servidor trae blue, MEP y oficial de [dolarapi.com](https://dolarapi.com) y el historial diario de [argentinadatos.com](https://argentinadatos.com). Las cotizaciones cargadas a mano nunca se pisan.
- **Seguridad**: todas las tablas tienen RLS; solo los administradores leen y escriben. Todos los usuarios son administradores y cualquiera puede sumar a otro desde *Ajustes*.

---

## Cómo ponerla online (paso a paso)

Hacé todo con la cuenta de Supabase y de Vercel que vas a usar para la app. **Nunca pegues las claves en un chat**: van solo en Vercel.

### 1. Crear el proyecto en Supabase
1. Entrá a <https://supabase.com/dashboard> → **New project**.
2. Nombre: `flipping`. Región: **South America (São Paulo)**. Inventá una contraseña de base de datos y guardala.
3. Esperá a que termine de crearse (1 o 2 minutos).

### 2. Crear las tablas
1. En el menú de la izquierda: **SQL Editor** → **New query**.
2. Abrí el archivo [`supabase/migrations/0001_inicial.sql`](supabase/migrations/0001_inicial.sql) de este repo, copiá **todo** el contenido y pegalo.
3. Tocá **Run**. Tiene que decir *Success. No rows returned*. (Si lo corrés dos veces no pasa nada.)

### 3. Cerrar el registro público
1. **Authentication** → **Sign In / Providers**.
2. Dejá **Email** activado y **desactivá "Allow new users to sign up"**. Guardá.

Así nadie se puede crear una cuenta solo: a los usuarios los crea un administrador.

### 4. Crear tu usuario (el primer administrador)
1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Poné tu email y una contraseña, y tildá **Auto Confirm User**.
3. El primer usuario que se crea queda como administrador automáticamente.

### 5. Copiar las claves de Supabase
En **Project Settings** (el engranaje) → **API Keys** vas a necesitar (tenelas a mano para el paso 6):
- **Project URL** (también aparece en el botón **Connect** arriba): algo como `https://abcd1234.supabase.co`.
- **Publishable key**: empieza con `sb_publishable_…`.
- **Secret key**: empieza con `sb_secret_…` (si no hay ninguna, tocá *Create new secret key*). Esta es secreta: solo va en Vercel.

### 6. Importar en Vercel
1. Si todavía no lo hiciste: en Vercel → **Account Settings** → **Authentication** → **Connect** GitHub con tu cuenta personal, y dale acceso al repo `flipping-app`.
2. **Add New…** → **Project** → buscá `flipping-app` → **Import**. Vercel detecta Next.js solo.
3. Antes de tocar Deploy, abrí **Environment Variables** y cargá estas cuatro:

| Nombre | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | la Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | la Publishable key |
| `SUPABASE_SECRET_KEY` | la Secret key |
| `CRON_SECRET` | una clave larga que inventes (30+ letras y números al azar). La usa Vercel para llamar a la actualización diaria del dólar |

4. **Deploy**. En 1 o 2 minutos te da la dirección, por ejemplo `https://flipping-app.vercel.app`.

### 7. Avisarle a Supabase la dirección de la app
1. En Supabase: **Authentication** → **URL Configuration**.
2. **Site URL**: la dirección de Vercel (ej. `https://flipping-app.vercel.app`).
3. **Redirect URLs** → *Add URL*: `https://flipping-app.vercel.app/**` (con tu dirección). Esto hace que funcione el link de "Olvidé mi contraseña".

### 8. Entrar
Abrí la dirección de Vercel, entrá con tu email y contraseña. La primera vez la app trae sola el historial del dólar desde el 1/1/2024; si necesitás fechas más viejas, en **Ajustes → Cotizaciones del dólar** elegí la fecha y tocá **Traer**.

### 9. Sumar a tus socios
**Ajustes → Administradores → Hacer administrador a alguien**: email, nombre y una contraseña inicial. Pasásela por un canal privado; después la cambia desde *Ajustes → Cambiar mi contraseña*.

---

## Cosas a tener en cuenta
- **Planes gratis**: Supabase pausa los proyectos gratuitos que pasan una semana sin uso (se reactivan desde el panel con un clic; la actualización diaria del dólar ayuda a que haya actividad). El plan Hobby de Vercel es para uso personal y no comercial; si la app pasa a ser parte del negocio, conviene el plan Pro.
- **Cambios futuros**: cada vez que se mergea un cambio a `main` en GitHub, Vercel publica la versión nueva sola. Mergeá desde tu cuenta de GitHub (la conectada a Vercel), porque en el plan Hobby Vercel solo despliega commits de repos privados hechos por el dueño.
- **Comprobantes**: se guardan privados en Supabase Storage (bucket `comprobantes`, hasta 10 MB cada uno) y se abren con un link temporal.

## Si no podés entrar
**El email de "Olvidé mi contraseña" no llega.** El servicio de email que trae Supabase manda solo a las direcciones que son miembros de la organización en Supabase, y hasta 2 emails por hora. Para que les llegue a todos hay que configurar un SMTP propio en Supabase (**Authentication → Emails → SMTP Settings**). Los intentos y errores se ven en **Logs → Auth**.

**Poner una contraseña nueva sin email.** En Supabase → **SQL Editor** → **New query**, pegá esto con tu email y una contraseña provisoria, y tocá **Run**:

```sql
update auth.users
set encrypted_password = extensions.crypt('PONÉ-ACÁ-TU-CLAVE', extensions.gen_salt('bf', 10))
where email = 'tu@email.com'
returning email;
```

Tiene que devolver una fila con tu email; si no devuelve ninguna, ese email no tiene usuario (fijate en **Authentication → Users**). Después entrá, cambiá la contraseña desde *Ajustes → Cambiar mi contraseña* y borrá la consulta del SQL Editor.

## Desarrollo local
```bash
cp .env.example .env.local   # completar con las claves
npm install
npm run dev                  # http://localhost:3000
```

## Estructura
- `app/` páginas (login, cuenta, app) y rutas de API (`/api/cotizaciones` para el dólar, `/api/admins` para usuarios).
- `lib/flip/app.js` toda la lógica y las pantallas de la app (cálculos, socios, TIR, m², exportaciones).
- `lib/cotizaciones.ts` actualización del dólar. `vercel.json` programa el cron diario.
- `supabase/migrations/` esquema, seguridad (RLS) y bucket de comprobantes.
