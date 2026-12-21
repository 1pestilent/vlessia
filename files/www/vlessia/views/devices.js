import { esc } from '../utils.js?v=2.0.0-2';
import { t, resultMessage } from '../i18n.js?v=2.0.0-2';
import { icon } from '../icons.js?v=2.0.0-2';

export function mount(root, ctx) {
	const state = ctx.state;
	const access = state.access || { mode: 'disabled', direct_macs: [], proxy_macs: [] };
	const direct = access.direct_macs || [];
	const proxy = access.proxy_macs || [];
	const blocked = state.blocked_macs || [];
	const devices = (state.wifi_clients || []).slice().sort((a, b) => {
		const an = String(a.name || a.ip || a.mac || '');
		const bn = String(b.name || b.ip || b.mac || '');
		return an.localeCompare(bn);
	});
	let renameMac = '';

	function usesVpn(mac) {
		if (access.mode === 'listed_only')
			return proxy.indexOf(mac) >= 0;
		if (access.mode === 'except_listed')
			return direct.indexOf(mac) < 0;
		return true;
	}

	function renderDevice(device) {
		const name = device.name || t('Устройство без имени');
		const meta = [device.ip, device.mac].filter(Boolean).join(' · ');
		const vpn = usesVpn(device.mac);
		const internet = blocked.indexOf(device.mac) < 0;
		const tags = [];
		if (device.band)
			tags.push('<span class="device-tag">' + esc(device.band + ' ' + t('ГГц')) + '</span>');
		if (device.signal)
			tags.push('<span class="device-tag">' + esc(device.signal) + '</span>');
		if (device.ssid)
			tags.push('<span class="device-tag">' + esc(device.ssid) + '</span>');
		if (!internet)
			tags.push('<span class="device-tag danger">' + t('Без интернета') + '</span>');
		return '<div class="device-card' + (internet ? '' : ' blocked') + '">'
			+ '<div class="device-card-head">'
			+ '<div class="device-icon">' + icon('wifi') + '</div>'
			+ '<div class="device-copy"><div class="device-name">' + esc(name) + '</div>'
			+ '<div class="device-meta">' + esc(meta) + '</div></div>'
			+ '<button class="icon-btn" type="button" data-rename-mac="' + esc(device.mac) + '" aria-label="' + esc(t('Переименовать') + ' — ' + name) + '">' + icon('edit') + '</button>'
			+ '</div>'
			+ '<div class="device-tags">' + tags.join('') + '</div>'
			+ '<div class="device-controls">'
			+ '<div class="device-toggle"><span>' + t('VPN') + '</span>'
			+ '<button class="switch' + (vpn ? ' on' : '') + '" type="button" data-vpn-mac="' + esc(device.mac) + '" role="switch" aria-checked="' + (vpn ? 'true' : 'false') + '" aria-label="' + esc(t('Использовать VPN') + ' — ' + name) + '"><span class="switch-thumb"></span></button></div>'
			+ '<div class="device-toggle"><span>' + t('Интернет') + '</span>'
			+ '<button class="switch' + (internet ? ' on' : '') + '" type="button" data-block-mac="' + esc(device.mac) + '" role="switch" aria-checked="' + (internet ? 'true' : 'false') + '" aria-label="' + esc(t('Интернет') + ' — ' + name) + '"><span class="switch-thumb"></span></button></div>'
			+ '</div>'
			+ '<div class="device-foot"><button class="btn secondary small" type="button" data-disconnect-mac="' + esc(device.mac) + '">' + t('Отключить от Wi-Fi') + '</button></div>'
			+ '</div>';
	}

	let content = '';
	if (!devices.length) {
		content = '<p class="sub-empty">' + t('Нет активных устройств.') + '</p>';
	} else {
		content = '<div class="device-grid">' + devices.map(renderDevice).join('') + '</div>';
	}

	root.innerHTML = '<div class="view-head">'
		+ '<button class="btn secondary small" type="button" id="backBtn">' + t('← Назад в панель') + '</button>'
		+ '<h2>' + t('Wi-Fi устройства') + ' <span class="device-count">' + devices.length + '</span></h2></div>'
		+ '<div class="card devices-card">' + content + '</div>'
		+ '<dialog class="modal" id="renameDialog"><form id="renameForm"><div class="modal-body">'
		+ '<h3>' + t('Переименовать') + '</h3>'
		+ '<label>' + t('Имя устройства') + '<input id="renameInput" type="text" maxlength="48" autocomplete="off"></label>'
		+ '<div class="modal-actions"><button class="btn" type="submit">' + t('Сохранить') + '</button>'
		+ '<button class="btn secondary" type="button" id="renameCancel">' + t('Отмена') + '</button></div>'
		+ '</div></form></dialog>';

	const dialog = root.querySelector('#renameDialog');
	const input = root.querySelector('#renameInput');

	root.querySelector('#backBtn').addEventListener('click', () => ctx.navigate(''));
	root.querySelector('#renameCancel').addEventListener('click', () => dialog.close());
	dialog.addEventListener('close', () => { renameMac = ''; });

	root.querySelector('#renameForm').addEventListener('submit', async (event) => {
		event.preventDefault();
		const mac = renameMac;
		if (!mac)
			return;
		const res = await ctx.request('set_device_name', { mac, name: input.value });
		if (res && res.authed === false)
			return;
		if (!res || !res.ok) {
			ctx.toast(resultMessage(res), 'error');
			return;
		}
		dialog.close();
		await ctx.refresh();
	});

	root.addEventListener('click', async (event) => {
		const renameButton = event.target.closest('[data-rename-mac]');
		if (renameButton) {
			const mac = renameButton.getAttribute('data-rename-mac');
			const device = devices.find((item) => item.mac === mac);
			renameMac = mac;
			input.value = device ? (device.custom_name || device.name || '') : '';
			dialog.showModal();
			input.focus();
			input.select();
			return;
		}

		const vpnButton = event.target.closest('[data-vpn-mac]');
		if (vpnButton && !vpnButton.disabled) {
			vpnButton.disabled = true;
			const mac = vpnButton.getAttribute('data-vpn-mac');
			const enabled = vpnButton.getAttribute('aria-checked') !== 'true';
			const res = await ctx.request('set_device_vpn', { mac, enabled: enabled ? '1' : '0' });
			if (res && res.authed === false)
				return;
			if (!res || !res.ok) {
				ctx.toast(resultMessage(res), 'error');
				vpnButton.disabled = false;
				return;
			}
			await ctx.refresh();
			return;
		}

		const blockButton = event.target.closest('[data-block-mac]');
		if (blockButton && !blockButton.disabled) {
			blockButton.disabled = true;
			const mac = blockButton.getAttribute('data-block-mac');
			const enabled = blockButton.getAttribute('aria-checked') !== 'true';
			const res = await ctx.request('set_device_block', { mac, enabled: enabled ? '1' : '0' });
			if (res && res.authed === false)
				return;
			if (!res || !res.ok) {
				ctx.toast(resultMessage(res), 'error');
				blockButton.disabled = false;
				return;
			}
			await ctx.refresh();
			return;
		}

		const disconnectButton = event.target.closest('[data-disconnect-mac]');
		if (disconnectButton && !disconnectButton.disabled) {
			disconnectButton.disabled = true;
			const mac = disconnectButton.getAttribute('data-disconnect-mac');
			const res = await ctx.request('disconnect_wifi', { mac });
			if (res && res.authed === false)
				return;
			if (!res || !res.ok) {
				ctx.toast(resultMessage(res), 'error');
				disconnectButton.disabled = false;
				return;
			}
			await ctx.refresh();
		}
	});
}
