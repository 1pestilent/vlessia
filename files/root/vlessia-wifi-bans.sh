#!/bin/sh
PATH=/usr/sbin:/usr/bin:/sbin:/bin
MACS=$(uci -q get vlessia.main.blocked_wifi_macs 2>/dev/null)
[ -n "$MACS" ] || exit 0
for IFACE in $(iw dev 2>/dev/null | sed -n 's/^[[:space:]]*Interface //p'); do
	for MAC in $MACS; do
		PAYLOAD="{\"addr\":\"$MAC\",\"reason\":5,\"deauth\":false,\"ban_time\":2147483647}"
		ubus call hostapd.$IFACE del_client "$PAYLOAD" >/dev/null 2>&1
	done
done
