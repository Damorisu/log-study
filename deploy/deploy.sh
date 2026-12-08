#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
ZONE=asia-northeast3-a
VM=log-study
DOMAIN=log-study.n-e.kr
docker run --rm --platform linux/amd64 -v "$PWD":/src -v "$HOME/.cargo/registry":/usr/local/cargo/registry \
  -w /src -e CARGO_TARGET_DIR=/src/target/linux rust:1-bookworm cargo build --release
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
cp target/linux/release/log-study deploy/setup.sh "$STAGE"/
cp -R web "$STAGE"/web
find "$STAGE" -name .DS_Store -delete
gcloud compute ssh "$VM" --zone="$ZONE" --tunnel-through-iap --quiet --command 'rm -rf /tmp/deploy && mkdir -p /tmp/deploy'
gcloud compute scp --zone="$ZONE" --tunnel-through-iap --recurse --quiet "$STAGE"/log-study "$STAGE"/setup.sh "$STAGE"/web "$VM":/tmp/deploy/
gcloud compute ssh "$VM" --zone="$ZONE" --tunnel-through-iap --quiet --command "sudo bash /tmp/deploy/setup.sh $DOMAIN"
curl -s -o /dev/null -w "https://$DOMAIN %{http_code}\n" "https://$DOMAIN/"
