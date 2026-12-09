#!/bin/bash
set -euo pipefail
DOMAIN="$1"
SRC=/tmp/deploy
export DEBIAN_FRONTEND=noninteractive

apt-get update -q
apt-get -y -q upgrade
apt-get -y -q install postgresql cron unattended-upgrades openssl curl gnupg
if ! command -v caddy >/dev/null; then
  if ! apt-get -y -q install caddy; then
    curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
    apt-get update -q
    apt-get -y -q install caddy
  fi
fi

if ! swapon --show | grep -q /swapfile; then
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

id logstudy >/dev/null 2>&1 || useradd --system --home /opt/log-study --shell /usr/sbin/nologin logstudy
sudo -u postgres psql -tAc "select 1 from pg_roles where rolname='logstudy'" | grep -q 1 || sudo -u postgres createuser logstudy
sudo -u postgres psql -tAc "select 1 from pg_database where datname='log_study'" | grep -q 1 || sudo -u postgres createdb -O logstudy log_study

mkdir -p /opt/log-study /var/lib/log-study/uploads /var/backups/log-study
install -m 755 "$SRC/log-study" /opt/log-study/log-study.new
mv /opt/log-study/log-study.new /opt/log-study/log-study
rm -rf /opt/log-study/web.new
cp -r "$SRC/web" /opt/log-study/web.new
rm -rf /opt/log-study/web
mv /opt/log-study/web.new /opt/log-study/web
chown -R root:root /opt/log-study
chown -R logstudy: /var/lib/log-study
chown postgres: /var/backups/log-study

if [ ! -f /root/log-study-admin-password ]; then
  (umask 077; openssl rand -base64 33 | tr -d '/+=\n' | head -c 24 > /root/log-study-admin-password)
fi
if [ ! -f /etc/log-study.env ]; then
  (umask 077; {
    echo 'DATABASE_URL=postgres:///log_study?host=/var/run/postgresql'
    echo 'PORT=8080'
    echo 'WEB_DIR=/opt/log-study/web'
    echo 'UPLOAD_DIR=/var/lib/log-study/uploads'
    echo 'COOKIE_SECURE=1'
    echo "ADMIN_PASSWORD=$(cat /root/log-study-admin-password)"
  } > /etc/log-study.env)
fi
grep -q '^SITE_URL=' /etc/log-study.env || echo "SITE_URL=https://$DOMAIN" >> /etc/log-study.env

cat > /etc/systemd/system/log-study.service <<'EOF'
[Unit]
Description=log-study
After=network-online.target postgresql.service
Requires=postgresql.service

[Service]
User=logstudy
EnvironmentFile=/etc/log-study.env
WorkingDirectory=/opt/log-study
ExecStart=/opt/log-study/log-study
KillSignal=SIGINT
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/log-study

[Install]
WantedBy=multi-user.target
EOF

grep -q "^$DOMAIN {" /etc/caddy/Caddyfile 2>/dev/null || printf '%s {\n\treverse_proxy 127.0.0.1:8080\n}\n' "$DOMAIN" > /etc/caddy/Caddyfile
echo '0 3 * * * postgres pg_dump -Fc log_study > /var/backups/log-study/log_study-$(date +\%u).dump' > /etc/cron.d/log-study-backup

systemctl daemon-reload
systemctl enable log-study >/dev/null 2>&1
systemctl restart log-study
systemctl enable caddy >/dev/null 2>&1
systemctl reload caddy || systemctl restart caddy
sleep 4
echo "log-study: $(systemctl is-active log-study)  caddy: $(systemctl is-active caddy)"
curl -s -o /dev/null -w 'app %{http_code}\n' http://127.0.0.1:8080/
journalctl -u log-study -n 6 --no-pager -o cat
free -m | head -2
