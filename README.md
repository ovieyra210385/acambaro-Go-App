# Acámbaro Go

Aplicación web de mandados, locales comerciales y entregas a domicilio en Acámbaro, Gto.

## Desarrollo local

```sh
npm install
npm run dev
```

La app se inicia en `http://localhost:3000`.

## Build de producción

```sh
npm run build
```

## Despliegue en Vercel

1. Importa el repositorio en Vercel (framework: Vite / TanStack Start con Nitro).
2. Configura las variables de entorno de Firebase listadas en `.env.example`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_FIRESTORE_DATABASE_ID`
3. Agrega tu dominio de Vercel en **Firebase Console → Authentication → Settings → Authorized domains** para permitir el inicio de sesión con Google.
4. Ejecuta el despliegue (`npm run build` detecta `VERCEL` y usa el preset de Vercel de Nitro automáticamente).

## Modelo de tarifas vigente

- **Comisión a locales:** 0% siempre.
- **Envío por zona:** Zona 1 `$25 MXN` · Zona 2 `$30 MXN` · Zona 3 `$35–$40 MXN`.
- **Cuota de servicio:** `$5 MXN` por pedido.
- **Pago a repartidores:** `$18` / `$22` / `$28–$32 MXN` por zona.
- **Retiros a repartidores:** a cuenta CLABE con corte semanal.
- **Métodos de pago activos:** Efectivo y transferencia SPEI (pago con tarjeta: próximamente).
