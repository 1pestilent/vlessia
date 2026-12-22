#!/bin/sh
PATH=/usr/sbin:/usr/bin:/sbin:/bin
URL="https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts"
SRC="/tmp/vlessia-adblock.$$.src"
DOMAINS="/tmp/vlessia-adblock.$$.domains"
OUT="/tmp/vlessia-adblock.$$.hosts"

rm -f "$SRC" "$DOMAINS" "$OUT"
curl -fsSL --max-time 90 "$URL" -o "$SRC" || exit 1
awk '
	/^[[:space:]]*#/ { next }
	NF >= 2 && ($1 == "0.0.0.0" || $1 == "127.0.0.1") {
		d = tolower($2)
		if (d == "localhost" || d == "localhost.localdomain" || d == "local" || d == "broadcasthost" || d == "ip6-localhost" || d == "ip6-loopback") next
		if (d ~ /^[a-z0-9][a-z0-9._-]*$/) print d
	}
' "$SRC" | sort -u > "$DOMAINS" || exit 1
[ -s "$DOMAINS" ] || exit 1

{
	echo "# Vlessia adblock"
	while IFS= read -r DOMAIN; do
		echo "0.0.0.0 $DOMAIN"
		echo ":: $DOMAIN"
	done < "$DOMAINS"
} > "$OUT" || exit 1

mv "$OUT" /etc/vlessia-adblock.hosts
chmod 644 /etc/vlessia-adblock.hosts
wc -l < "$DOMAINS" > /etc/vlessia-adblock.count
rm -f "$SRC" "$DOMAINS"
