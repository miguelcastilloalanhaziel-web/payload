# Payload

Pago de almacenaje y maniobras en recinto fiscalizado **con CoDi**. Al confirmarse el pago, la app emite
automáticamente el **pase de salida** con QR, y la caseta lo verifica al instante.

> Todos los datos de cargas, empresas, guías y pedimentos son **ficticios**.

## Demo en vivo

- **App:** https://payload-omega-ten.vercel.app (cobros reales de **$0.01 MXN** con CoDi)
- **Caseta:** https://payload-omega-ten.vercel.app/caseta (verifica el QR del pase)
- **Panel del recinto:** https://payload-omega-ten.vercel.app/panel (usuario `recinto`; la contraseña va en el formulario de entrega, no en este repositorio)
- **Guías ficticias:** hay 17 (`lib/cargas.ts`). Al tocar el buscador, la app **sugiere primero las que aún no se han pagado**, para que siempre puedas probar el cobro CoDi real de $0.01. También sugiere `999-56789014` (bloqueo aduanero: se paga, pero la caseta no la libera) y una ya pagada para ver su pase. Si una guía ya fue pagada, la app muestra su pase en lugar de cobrar otra vez.
- **Salud:** https://payload-omega-ten.vercel.app/api/salud muestra el modo y qué variables faltan, sin mostrar secretos.

Las llaves (API de pey, secreto del webhook, Redis, firma de pases y contraseña del panel) viven solo en las
variables de entorno de Vercel. En el código solo está `.env.example`, sin valores.

## Cómo usa el API de pey

| Paso | Endpoint de pey | Dónde está en el código |
|---|---|---|
| Cobro con QR | `POST /codi/qr` | `lib/pey.ts` → `crearQrCodi` |
| Cobro al celular | `POST /codi/pn` | `lib/pey.ts` → `enviarPushCodi` |
| Confirmación de pago | Webhook `codi.qr.payment_received` / `codi.pn.payment_received` | `app/api/webhooks/pey/route.ts`, `lib/pagos.ts` |

- El QR se dibuja en el navegador a partir de `qrString` (más rápido que pedir la imagen).
- El webhook se valida con **Standard Webhooks** (HMAC-SHA256, tolerancia de 5 min) antes de creer cualquier pago.
- El procesamiento es **idempotente** por `transactionId`: si pey reenvía el evento, no se emite otro pase.
- Si un QR se paga dos veces, el segundo pago queda como **incidencia** para devolverlo (no se emite otro pase).
- El monto se calcula **siempre en el servidor**. El cobro va a la cuenta CoDi del recinto vinculada a la API key.

## Cómo probar el cobro al celular

1. Consulta una guía ficticia sin pago, bloqueo ni cobro vigente. También puedes abrir
   `/?guia=999-34567890&metodo=push` para seleccionar el celular sin enviar nada.
2. Elige **Mi celular** y escribe el número de diez dígitos registrado en CoDi en tu banco.
   Puedes pegarlo con el prefijo +52. Solo se guarda la terminación.
3. Revisa el monto real indicado en el botón. **Solicitar al celular** envía el cobro.
   Revisa los datos en tu app bancaria y autoriza si coinciden. Vuelve a Payload para
   obtener el pase cuando llegue la confirmación de pey.
4. Si no llega el aviso, revisa CoDi en tu banco. Consultar de nuevo la guía abre la
   solicitud vigente sin enviar otra. Si ya pagaste, verifica el estado antes de repetir.
   En el panel, filtra por guía para revisar el pago y su referencia.

Ambos métodos usan el webhook `/api/webhooks/pey`. Para verificar el formato del mensaje
y conciliar una respuesta tardía sin enviar solicitudes externas, ejecuta
`node scripts/probar-celular.cjs` en la carpeta del proyecto.

## Flujo

1. `/` — buscar AWB, HAWB o pedimento → desglose de almacenaje, maniobras e IVA.
2. `/cobro/[id]` — QR CoDi (o aviso de cobro enviado al celular), cuenta regresiva, consulta del estado cada 2 s.
3. Webhook de pey → cobro PAGADO → se emite el pase.
4. `/pase/[folio]` — pase de salida con QR firmado.
5. `/caseta` — el vigilante escanea el QR con la cámara del celular → **LIBERADO / NO LIBERADO**.
   El pago por sí solo **no** autoriza la salida: la caseta libera solo si el pase es auténtico
   **y** pasan las validaciones del recinto (`lib/recinto.ts`). En la demo esas validaciones salen
   de datos ficticios; en operación real ese archivo es el punto que se conecta al sistema del
   recinto. Si la consulta falla, la caseta no libera.
6. El operador pulsa **Registrar salida** y **Confirmar salida**. El servidor vuelve a verificar
   el pago, la guía y los bloqueos. Solo el primer registro se guarda, incluso si dos operadores
   confirman al mismo tiempo. El QR original y el folio pasan a mostrar **Pase ya utilizado**.
   Consultar o escanear el pase no lo consume. La página del pase se convierte en comprobante.
7. `/panel` muestra cobros, retiros, tiempos e incidencias. Se actualiza cada 12 segundos y permite
   descargar en CSV los movimientos filtrados. Las fechas se muestran en hora de Ciudad de México.
   El panel y la confirmación usan el usuario `recinto` y la contraseña de `PANEL_CLAVE`.
   La cuenta es compartida y registra el rol, sin identificar a cada empleado.

Para ensayar, usa el modo simulado con almacenamiento local vacío. Conserva una captura del
QR antes de confirmar y vuelve a escanearla al terminar para comprobar el rechazo. En Vercel
el retiro queda registrado de forma permanente. Los ingresos, las tarifas y los bloqueos
del recinto son datos de demostración.

## Pagos repetidos y cobros dobles

- **Un solo cobro activo por carga** (QR o celular). Se reserva de forma atómica (`SET NX`) y la
  carga queda bloqueada hasta que el cobro vence (+30 s de margen). Pedir otro QR devuelve el
  mismo; pedir cobro por otro canal manda al cobro activo.
- **El cobro se guarda antes de pedirlo a pey** (estado `CREANDO`). Si pey lo crea pero algo falla
  después, el webhook lo encuentra igual por su `cobroId`. Si pey no responde a tiempo, el cobro
  queda en el panel como "sin confirmar"; si luego se paga, se concilia solo. Con celular la carga
  sigue bloqueada (el aviso pudo llegar). También se conserva bloqueada ante un QR sin respuesta:
  la solicitud pudo llegar a pey aunque Payload no haya recibido el QR. Un rechazo explícito 4xx sí
  permite borrar el intento y liberar la carga; los timeout, fallas de red y respuestas 5xx se
  tratan como resultado incierto para evitar crear un segundo cobro pagable.
- **El mismo aviso de pago se procesa una sola vez.** Cada ejecución reclama el `transactionId` con
  un identificador propio (`SET NX`) y al terminar libera **solo su propio reclamo** (comparar y
  borrar en un paso). Las demás responden `YA_PROCESADO` o `409 EN_PROCESO` para que pey reintente.
  Cada paso es repetible sin duplicar pases ni registros.
- **Un solo pago libera la carga.** Cualquier otro pago (el mismo QR pagado dos veces o uno tardío)
  queda como incidencia `PAGO_DUPLICADO` para devolverlo.

### Pruebas automáticas del flujo de pagos

```bash
npm run build
MODO_SIMULADO=1 npm start -- -p 3100        # otra terminal; modo simulado, datos limpios
npm run probar:pagos
```

Prueba cobros simultáneos, QR contra celular, webhook duplicado, segundo pago, carga ya pagada,
pey sin respuesta y su conciliación, pago sin cobro, monto distinto (de menos o de más) y firma inválida. Solo corre
en modo simulado. En ese modo, cobrar al celular `5599999999` imita que pey no responde.

### Límite conocido: el recinto

Payload no sabe en qué recinto fiscalizado está una guía de aerolínea: no hay un dato público en
vivo. Los enlaces llevan al rastreo oficial de la aerolínea y la app lo aclara en pantalla. Las
cargas de la demo y su recinto son ficticios.

Diagnóstico: `/api/salud` muestra el modo y qué variables faltan (sin mostrar secretos).

## Modo simulado

El modo simulado se activa **solo a propósito** con `MODO_SIMULADO=1`, y **nunca** en producción
de Vercel (ahí se ignora). En ese modo no se llama a pey y aparece un botón "Simular pago" que pasa
por el mismo camino que un webhook real (incluida la firma).

Si falta `PEY_API_KEY` y no se pidió simular, la app queda en modo **SIN_CONFIGURAR**: no cobra ni
emite pases, y `/api/salud` lo avisa. Antes, la falta de API key activaba la simulación sola: eso
permitía generar pases sin pago y ya no ocurre.

### Límites de la demo

Las cargas, tarifas y validaciones de salida (`lib/cargas.ts`, `lib/recinto.ts`) son datos fijos
de demostración. Para operar con carga real hay que conectar el inventario, las tarifas y los
bloqueos del recinto.

## Correr en tu computadora

```powershell
cd gate-out
npm install
npm run dev
```

Abre http://localhost:3000

## Variables de entorno

Ver `.env.example` (archivo oculto: empieza con punto) con todos los nombres y sin valores reales. En Vercel van en *Project → Settings → Environment Variables*. **Nunca** en el código.

| Variable | Para qué |
|---|---|
| `PEY_API_KEY` | API key de portal.pey.mx. Sin ella no se cobra en producción. |
| `PEY_WEBHOOK_SECRET` | Secreto `whsec_...` del webhook. |
| `PASE_SECRET` | Texto largo aleatorio para firmar pases. |
| `MONTO_COBRO_DEMO` | `0.01` por defecto (se cobra un centavo). `real` cobra el total. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Almacenamiento. Obligatorio en Vercel: sin él, crear cobros y recibir webhooks responde 503. |
| `PANEL_CLAVE` | Contraseña del panel (usuario `recinto`). Obligatoria en Vercel: sin ella el panel queda cerrado. |

URL del webhook para registrar en pey: `https://<tu-proyecto>.vercel.app/api/webhooks/pey`

Para probar la firma del webhook desplegado:

```powershell
$env:PEY_WEBHOOK_SECRET="whsec_..."; node scripts/probar-webhook.mjs https://<tu-proyecto>.vercel.app/api/webhooks/pey
```

Debe responder `200` con `SIN_COBRO` (es un evento de prueba sin cobro asociado).

## Componentes de terceros

Next.js, React, `@upstash/redis`, `qrcode.react`. Sin código previo.
