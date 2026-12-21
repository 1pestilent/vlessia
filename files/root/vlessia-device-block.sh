#!/bin/sh
PATH=/usr/sbin:/usr/bin:/sbin:/bin
OUT=/etc/nftables.d/90-vlessia-devices.nft

MACS=$(uci -q get vlessia.main.blocked_macs 2>/dev/null)
MACS=$(printf '%s' "$MACS" | tr '\n' ' ')
set -- $MACS
LIST=""
for MAC in "$@"; do
	MAC=$(printf '%s' "$MAC" | tr 'A-F' 'a-f')
	case "$MAC" in
		[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]:[0-9a-f][0-9a-f]) ;;
		*) continue ;;
	esac
	if [ -n "$LIST" ]; then
		LIST="$LIST, "
	fi
	LIST="$LIST$MAC"
done

if [ -z "$LIST" ]; then
	rm -f "$OUT"
	exit 0
fi

ROUTER_IP=$(uci -q get vlessia.main.router_ip 2>/dev/null)
[ -n "$ROUTER_IP" ] || ROUTER_IP=192.168.2.1
mkdir -p /etc/nftables.d
cat > "$OUT" <<EOF
chain vlessia_device_block {
	type filter hook prerouting priority -310; policy accept;
	ether saddr { $LIST } ip daddr $ROUTER_IP accept
	ether saddr { $LIST } ip daddr 255.255.255.255 accept
	ether saddr { $LIST } drop
}
EOF
