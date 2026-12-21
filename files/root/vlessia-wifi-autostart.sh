#!/bin/sh
PATH=/usr/sbin:/usr/bin:/sbin:/bin
AUTOSTART=$(uci -q get vlessia.main.wifi_autostart 2>/dev/null)
RADIOS=$(uci -q show wireless 2>/dev/null | sed -n 's/^wireless\.\([^.]*\)=wifi-device$/\1/p')

if [ "$AUTOSTART" = "0" ] || [ "$AUTOSTART" = "off" ] || [ "$AUTOSTART" = "false" ] || [ "$AUTOSTART" = "no" ]; then
	for RADIO in $RADIOS; do
		/sbin/wifi down "$RADIO" >/dev/null 2>&1
	done
	exit 0
fi

for RADIO in $RADIOS; do
	[ "$(uci -q get wireless.$RADIO.disabled 2>/dev/null)" = "1" ] && continue
	/sbin/wifi isup "$RADIO" >/dev/null 2>&1 || /sbin/wifi up "$RADIO" >/dev/null 2>&1
done
