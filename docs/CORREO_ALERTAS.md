# Alertas por correo (msmtp → Gmail)

Hace que las alertas del canario (y cualquier salida de cron con error) lleguen
a cbustosanriquez@gmail.com. Se puede preparar y probar en tu máquina ahora, y
luego copiar igual al servidor.

## 1. Contraseña de aplicación de Gmail (una vez)

Gmail no deja usar tu clave normal en apps; necesitas una "contraseña de aplicación":
1. Activa la **verificación en 2 pasos** en tu cuenta Google (si no la tienes).
2. Ve a: Cuenta de Google → Seguridad → Verificación en 2 pasos → **Contraseñas de aplicaciones**.
3. Crea una para "Correo". Te da 16 caracteres. **Cópiala** (es lo único que usaremos).
   NO la pegues en chats ni repos: va solo en el archivo de config con permisos 600.

## 2. Instalar msmtp

```bash
sudo apt update && sudo apt install -y msmtp msmtp-mta ca-certificates
```

`msmtp-mta` hace que msmtp actúe como `sendmail`, así cron lo usa automáticamente.

## 3. Configurar

Copia `scripts/msmtprc.ejemplo` a tu home como `.msmtprc`, pon la contraseña de
aplicación en `APP_PASSWORD_AQUI`, y asegura los permisos:

```bash
cp scripts/msmtprc.ejemplo ~/.msmtprc
nano ~/.msmtprc          # reemplaza APP_PASSWORD_AQUI
chmod 600 ~/.msmtprc     # obligatorio; msmtp rechaza el archivo si no
```

## 4. Probar (¡ahora mismo!)

```bash
printf "Subject: prueba ZKB\n\nSi lees esto, msmtp funciona.\n" | msmtp cbustosanriquez@gmail.com
```

Revisa tu Gmail (y la carpeta de spam la primera vez). Si no llega, mira `~/.msmtp.log`.

## 5. Conectar con el canario / cron

En el crontab, agrega `MAILTO` al inicio (junto a `CRON_TZ`):

```cron
MAILTO=cbustosanriquez@gmail.com
CRON_TZ=America/Santiago
SHELL=/bin/bash
```

Como el canario ahora es **silencioso cuando todo está bien** (solo escribe al log)
y solo habla por stderr cuando hay problema, cron te enviará correo **únicamente
cuando los precios estén desactualizados**. Nada de spam diario.

### Alternativa: mensaje propio del canario

Si prefieres un correo con asunto claro en vez del volcado de cron:

```bash
export ZKB_ALERT_CMD='printf "Subject: [ZKB] precios sin actualizar\n\nRevisa la ingesta en el server.\n" | msmtp cbustosanriquez@gmail.com'
```

(ponlo en el entorno del cron o en el propio wrapper del canario).

## En el servidor

Los mismos pasos 2-5 en el VPS. Los VPS (Hetzner/Vultr/DO) no bloquean el puerto
587 saliente, así que funciona igual que en tu máquina.
