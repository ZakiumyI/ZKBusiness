# Guía de despliegue — ZKBusiness (Fase 1-2)

Objetivo: dejar ZKB viva en internet (web + API + base) con HTTPS y dominio.

## Requisitos previos
- Servidor VPS con Debian 12 (o Ubuntu), acceso root/SSH.
- Dominio comprado, apuntando (DNS) a la IP del servidor.
- Clave nueva de la CMF (para el worker de bancos).
- Repo en GitHub.

## 1. Preparar el servidor
```bash
# como root, actualizar y crear usuario no-root
apt update && apt upgrade -y
adduser zkb && usermod -aG sudo zkb
# firewall básico
apt install -y ufw && ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable
```

## 2. Instalar dependencias
```bash
# Node LTS (via nodesource) + PostgreSQL + nginx + PM2
apt install -y postgresql nginx
# Node 20 LTS: seguir instrucciones de nodesource
npm install -g pm2 pnpm
```

## 3. Base de datos
```bash
# crear usuario y base
sudo -u postgres psql -c "CREATE USER zkb WITH PASSWORD 'PON_UNA_CLAVE_FUERTE';"
sudo -u postgres psql -c "CREATE DATABASE zkb OWNER zkb;"

# clonar repo e inicializar la base (schemas + seeders)
git clone https://github.com/ZakiumyI/ZKBusiness.git
cd ZKBusiness
DATABASE_URL="postgresql://zkb:CLAVE@localhost:5432/zkb" bash scripts/init_db.sh
```

## 4. Ingesta de datos (precios, estados, bancos)
```bash
cd services/ingesta
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# precios y estados
PYTHONPATH=../../packages/catalogo python precios.py --dsn "$DATABASE_URL"
PYTHONPATH=../../packages/catalogo python ingesta.py --dsn "$DATABASE_URL" --desde 2023 --hasta 2026
# bancos (usa la clave NUEVA de la CMF en .env.bancos)
bash ../../scripts/run_bancos.sh
```

## 5. Variables de entorno de producción (apps/api/.env)
```
DATABASE_URL=postgresql://zkb:CLAVE@localhost:5432/zkb
JWT_SECRET=<clave-larga-aleatoria-NUEVA-no-la-de-dev>
SMTP_HOST=...   # para correo de verificación
SMTP_USER=...
SMTP_PASS=...
TZ=America/Santiago
```

## 6. Construir y correr con PM2
```bash
# API
cd apps/api && npm install && pm2 start "npm run start" --name zkb-api
# Web (build estático servido por nginx)
cd apps/web && npm install && npm run build   # genera dist/
pm2 save && pm2 startup
```

## 7. nginx + HTTPS
- Configurar nginx: servir apps/web/dist como estático, y /api -> proxy a la API (puerto 3000).
- HTTPS con certbot (Let's Encrypt):
```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d tudominio.cl -d www.tudominio.cl
```

## 8. Evento de apertura + cron
```bash
cd apps/api
npx tsx scripts/crear_apertura.ts 2026-XX-XX 2026-XX-XX 2026-XX-XX
# instalar el crontab de ingesta
crontab scripts/zkb_ingesta.crontab
```

## 9. Respaldos
```bash
# respaldo diario simple de la base (cron)
pg_dump "$DATABASE_URL" | gzip > backup_$(date +%F).sql.gz
```

## Checklist de verificación final
- [ ] La web carga por https://tudominio.cl
- [ ] Registro + verificación por correo funcionan
- [ ] Login y simulador operan
- [ ] Empresas y precios se ven
- [ ] Misiones e íconos funcionan
- [ ] El evento de apertura aparece
- [ ] Los workers de ingesta corren por cron
