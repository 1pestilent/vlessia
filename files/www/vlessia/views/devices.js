import { esc } from '../utils.js?v=2.0.0-1';
import { t, resultMessage } from '../i18n.js?v=2.0.0-1';

export function mount(root, ctx) {
	const state = ctx.state;
	const access = state.access || { mode: 'disabled', direct_macs: [], proxy_macs: [] };
	const direct = access.direct_macs || [];
	const proxy = access.proxy_macs || [];
	const devices = (state.devices || []).slice().sort((a, b) => {
		const an = String(a.name || a.ip || a.mac || '');
		const bn = String(b.name || b.ip || b.mac || '');
		return an.localeCompare(bn);
	});

	function usesVpn(mac) {
		if (access.mode === 'listed_only')
			return proxy.indexOf(mac) >= 0;
		if (access.mode === 'except_listed')
			return direct.indexOf(mac) < 0;
		return true;
	}

	let rows = '';
	if (!devices.length) {
		rows = '<p class="sub-empty">' + t('Нет активных устройств.') + '</p>';
	} else {
		for (const device of devices) {
			const name = device.name || t('Устройство без имени');
			const meta = [device.ip, device.mac].filter(Boolean).join(' · ');
			const vpn = usesVpn(device.mac);
			rows += '<div class="device-row">'
				+ '<div class="device-copy"><div class="device-name">' + esc(name) + '</div>'
				+ '<div class="device-meta">' + esc(meta) + '</div></div>'
				+ '<button class="switch' + (vpn ? ' on' : '') + '" type="button" data-device-mac="' + esc(device.mac) + '" role="switch" aria-checked="' + (vpn ? 'true' : 'false') + '" aria-label="' + esc(t('Использовать VPN') + ' — ' + name) + '">'
				+ '<span class="switch-thumb"></span></button></div>';
		}
	}

	root.innerHTML = '<div class="view-head">'
		+ '<button class="btn secondary small" type="button" id="backBtn">' + t('← Назад в панель') + '</button>'
		+ '<h2>' + t('Устройства') + '</h2></div>'
		+ '<div class="card settings-card devices-card"><div class="device-list">' + rows + '</div></div>';

	root.querySelector('#backBtn').addEventListener('click', () => ctx.navigate(''));

	root.addEventListener('click', async (event) => {
		const button = event.target.closest('[data-device-mac]');
		if (!button || button.disabled)
			return;
		const mac = button.getAttribute('data-device-mac');
		const enabled = button.getAttribute('aria-checked') !== 'true';
		button.disabled = true;
		const res = await ctx.request('set_device_vpn', { mac, enabled: enabled ? '1' : '0' });
		if (res && res.authed === false)
			return;
		if (!res || !res.ok) {
			ctx.toast(resultMessage(res), 'error');
			button.disabled = false;
			return;
		}
		await ctx.refresh();
	});
}
