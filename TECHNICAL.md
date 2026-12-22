# Vlessia technical reference

This file is intended for administrators and maintainers. For normal installation and usage, see the [README](README.md).

The package contains the CGI panel, background update scripts and UCI configuration. Local behavior (root page, HTTP access, DNS name, cron schedules and proxy engine patches) is stored in `/etc/config/vlessia`.

## Dependencies

The package requires:

- `happ-proxy` (usually with `luci-app-happ-proxy`);
- `luci-app-re-homeproxy`;
- `sing-box-extended`;
- `uhttpd`, `ucode`, `curl`, `coreutils-base64`.

Some of these packages are not in the official OpenWrt feeds. The one-command installer downloads pinned versions automatically.

## Configuration

View the configuration:

```sh
uci show vlessia
```

| Option | Default | Purpose |
|---|---|---|
| `root_page` | `1` | Replace `/www/index.html` with the panel page. The original LuCI file is saved as `/www/index.html.luci`. |
| `http_panel` | `1` | Allow HTTP access to the panel (`uhttpd.main.redirect_https=0`). `0` restores the HTTPS redirect. |
| `dns_name` | `vpn.lan` | Additional local DNS name. `off` disables it. |
| `router_ip` | `192.168.2.1` | IP address for the DNS record. |
| `schedule_subscriptions` | `30 3 * * *` | Cron schedule for updating all subscriptions. `off` disables it. |
| `schedule_traffic` | `*/30 * * * *` | Cron schedule for updating traffic statistics. `off` disables it. |
| `schedule_reboot` | `0 4 * * *` | Cron schedule for router reboot. `off` disables it. |
| `patch_test_outnodes` | `1` | Add test outbound nodes for checking servers from the panel. |
| `patch_ru_local_rules` | `1` | Use local `.srs` files for RU rules instead of downloading them from GitHub. |
| `patch_large_subscriptions` | `1` | Raise the configuration generator response limit to 4 MiB for large subscriptions. |
| `hide_happ_menu` | `1` | Hide the HAPP Subscriptions entry from the LuCI menu. |
| `hide_homeproxy_menu` | `1` | Hide the proxy engine entry from the LuCI menu. |

Apply changes with:

```sh
uci commit vlessia
/root/vlessia-apply.sh
```

Backup creation/restoration and the apply log are at `/tmp/vlessia-apply.log`.

## Device access control

The **Devices** page lists associated Wi-Fi clients from `iwinfo <iface> assoclist`, and wired clients whose MAC address is present on a non-wireless bridge port in `brctl showmacs`. It merges DHCP hostnames and addresses from `/tmp/dhcp.leases`, and stores custom names as UCI `device` sections (`vlessia.dev_<mac>`, options `mac` and `name`). It manages the proxy engine access-control fields:

- `homeproxy.control.lan_proxy_mode` — `disabled`, `listed_only` or `except_listed`;
- `homeproxy.control.lan_direct_mac_addrs` — devices that bypass the proxy;
- `homeproxy.control.lan_proxy_mac_addrs` — devices proxied in `listed_only` mode.

When a device is excluded from a disabled policy, the page switches to `except_listed` and adds the MAC there. Turning the last exclusion off restores `disabled`.

Temporary ban uses `hostapd.<iface>.del_client` with `ban_time=minutes * 60000` (5, 30 or 60 minutes in the panel). The device cannot reconnect until the ban expires.

Permanent block stores MACs in `vlessia.main.blocked_wifi_macs` and bans them through hostapd on every AP without restarting Wi-Fi. Bans are re-applied by `/etc/init.d/vlessia` at boot and by a daily cron job; unblocking clears the hostapd ban. No Wi-Fi reload or MAC-filter change is performed.

## Wi-Fi settings

The **Wi-Fi** page reads AP and radio sections from `/etc/config/wireless`. Saving changes writes the AP `ssid`/`key` and the radio `channel`/`disabled` options, commits `wireless`, and runs `/sbin/wifi reload`. The page asks for confirmation because the radio restart disconnects all Wi-Fi clients. No reload is performed when the submitted values match the current configuration.

`vlessia.main.wifi_autostart` controls the boot-time behavior. `/root/vlessia-wifi-autostart.sh` runs from `/etc/init.d/vlessia`: when enabled, it brings up configured radios that are not up; when disabled, it takes Wi-Fi down after boot. The toggle does not restart Wi-Fi immediately.

## Adblock

Adblock uses dnsmasq. `/root/vlessia-adblock-update.sh` downloads the StevenBlack hosts list, converts it into `/etc/vlessia-adblock.hosts`, and stores the domain count in `/etc/vlessia-adblock.count`. Enabling adds that file to the `dhcp.@dnsmasq[0].addnhosts` list and restarts dnsmasq; disabling removes the entry. State is stored in `vlessia.main.adblock_enabled`, `adblock_domains` and `adblock_updated`.


### LuCI

The package adds **Services → Vlessia** (a LuCI view that opens `/cgi-bin/vlessia-form`). The HAPP Subscriptions and proxy engine entries are hidden by default: their menu files are moved to `/usr/share/luci/menu.d/.vlessia-hidden/`, while the packages and their pages remain installed.

To restore a menu entry, set the corresponding option to `0` and apply the configuration:

```sh
uci set vlessia.main.hide_rehomeproxy_menu='0'
uci commit vlessia
/root/vlessia-apply.sh
```

When the proxy engine entry is hidden, its pages (Core & Tools, DNS, server, diagnostics) also disappear from the menu; Vlessia does not replace those settings.

### Root page

- `root_page=1`: `/www/index.html` is replaced with the panel page. The panel opens at the HTTP address and at the `vpn.lan` name; HTTPS access by IP opens LuCI (the behavior is defined by the panel page).
- `root_page=0`: `/www/index.html.luci` is restored; the panel remains available at `/vlessia.html` and `/cgi-bin/vlessia-form`.

After updating LuCI outside the panel, you may need to run `/root/vlessia-apply.sh` again. The **Update packages** button in the panel runs this script automatically.

### Proxy engine patches

The package contains ready-made file variants:

- `/etc/homeproxy/scripts/generate_client.uc`;
- `/etc/homeproxy/scripts/homeproxy.uc`.

The patches were tested with engine package version `2026.06.29-r1` (with its dependencies installed). If the installed version differs, the script will not overwrite the unknown file and will log a warning.

The three patch options are independent; when an option is toggled, the script rebuilds the file from a known source variant. With `patch_ru_local_rules=1`, local `.srs` files are placed in `/etc/homeproxy/resources/`.

## Cron

The script adds its own block to `/etc/crontabs/root`:

```text
# BEGIN vlessia
...
# END vlessia
```

Other crontab lines are preserved. If you added these tasks manually earlier, remove the old duplicates after enabling the package.

## Build

GitHub Actions builds the `.apk` with the OpenWrt SDK 25.12.6 for `mediatek/filogic`. When a `v*` tag is pushed, the file and `install.sh` are attached to a GitHub Release.

Local build (Linux with the OpenWrt SDK):

```sh
cp -a Makefile files /path/to/sdk/package/vlessia/
cd /path/to/sdk
make package/vlessia/compile V=s
```

## License

MIT. See `LICENSE`. Third-party `.srs` lists in `files/usr/share/vlessia/resources/` are distributed under the terms of their sources.
