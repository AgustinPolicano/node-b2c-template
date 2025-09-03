# Template B2C Node.js + TypeScript

Template B2C (Business-to-Consumer) completo para productos freemium con sistema de autenticación, pagos con Stripe y gestión de créditos.

## 🚀 Características

- ✅ **Autenticación**: JWT + Google OAuth2 (sin Passport.js)
- ✅ **Base de datos**: PostgreSQL con Drizzle ORM
- ✅ **Pagos**: Stripe (suscripciones + pagos únicos de créditos)
- ✅ **Seguridad**: Rate limiting, CORS, Helmet
- ✅ **Arquitectura**: MVC con controllers separados
- ✅ **Validación**: Zod para validación de datos
- ✅ **Logs**: Winston para logging
- ✅ **Email**: Nodemailer para verificación

## 📦 Instalación

```bash
# Clonar el repositorio
git clone <repository-url>
cd node-template-b2b

# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales

# Generar y ejecutar migraciones
npm run db:generate
npm run db:migrate

# Poblar base de datos (opcional)
npm run db:seed
```

## 🔧 Configuración

### Variables de entorno requeridas

```env
DATABASE_URL=postgresql://user:password@railway.app:5432/dbname
JWT_SECRET=your-jwt-secret
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
```

### Configurar Google OAuth

1. Ve a [Google Cloud Console](https://console.cloud.google.com/)
2. Crea un nuevo proyecto o selecciona uno existente
3. Habilita Google+ API
4. Crea credenciales OAuth 2.0
5. Configura redirect URI: `http://localhost:3000/auth/google/callback`

### Configurar Stripe

1. Ve a [Stripe Dashboard](https://dashboard.stripe.com/)
2. Obtén tus claves API de test
3. Configura webhooks para: `http://localhost:3000/webhook/stripe`
4. Eventos requeridos: `checkout.session.completed`, `invoice.payment_succeeded`, `customer.subscription.updated`

## 🎯 Uso

```bash
# Desarrollo
npm run dev

# Producción
npm run build
npm start

# Base de datos
npm run db:generate  # Generar migraciones
npm run db:migrate   # Ejecutar migraciones
npm run db:studio    # Abrir Drizzle Studio
npm run db:seed      # Poblar BD con datos de prueba

# Linting
npm run lint
```

## 📚 Endpoints principales

### Autenticación (`/auth`)
- `POST /auth/register` - Registro con email
- `POST /auth/login` - Login
- `GET /auth/google` - Obtener URL de Google OAuth
- `GET /auth/google/callback` - Callback OAuth
- `POST /auth/verify-email` - Verificar email
- `POST /auth/forgot-password` - Recuperar contraseña
- `GET /auth/me` - Obtener usuario actual

### Usuario (`/user`)
- `GET /user/profile` - Obtener perfil
- `PUT /user/profile` - Actualizar perfil
- `GET /user/credits` - Balance y historial de créditos
- `GET /user/subscription` - Estado de suscripción

### Pagos (`/payments`)
- `GET /payments/plans` - Planes disponibles
- `POST /payments/create-subscription` - Crear suscripción
- `POST /payments/buy-credits` - Comprar créditos
- `POST /payments/cancel-subscription` - Cancelar suscripción

### Webhooks (`/webhook`)
- `POST /webhook/stripe` - Webhooks de Stripe

## 🏗️ Estructura del proyecto

```
src/
├── config/          # Configuraciones (DB, Stripe, OAuth)
├── controllers/     # Controladores MVC
├── db/              # Esquemas y migraciones Drizzle
├── middleware/      # Middlewares (auth, validation, etc.)
├── routes/          # Rutas REST API
├── services/        # Lógica de negocio
├── utils/           # Utilidades y helpers
├── types/           # Tipos TypeScript
└── app.ts           # Punto de entrada
```

## 💳 Planes de suscripción

| Plan | Precio | Créditos | Características |
|------|--------|----------|-----------------|
| Basic | $9/mes | 1,000 | Soporte básico |
| Pro | $29/mes | 5,000 | Soporte prioritario |
| Premium | $99/mes | 20,000 | Soporte 24/7 + extras |

## 🔐 Seguridad

- Rate limiting por IP
- Headers de seguridad con Helmet
- CORS configurado
- Validación de datos con Zod
- Hash de contraseñas con bcrypt
- JWT para autenticación
- Logs de seguridad

## 📊 Monitoreo

- Health check endpoint: `/health`
- Logs estructurados con Winston
- Métricas de uso de créditos
- Historial de transacciones

## 🚀 Despliegue

Para desplegar en Railway u otra plataforma:

1. Configura las variables de entorno
2. Ejecuta `npm run build`
3. Inicia con `npm start`
4. Configura el webhook de Stripe con tu URL pública

## 🤝 Contribuir

1. Fork el proyecto
2. Crea una rama para tu feature
3. Commit tus cambios
4. Push a la rama
5. Abre un Pull Request