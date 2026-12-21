import { esc } from '../utils.js?v=2.0.0-3';
import { t, resultMessage } from '../i18n.js?v=2.0.0-3';
import { icon } from '../icons.js?v=2.0.0-3';

const QUALITY_KEYS = {
	excellent: 'Отличный сигнал',
	good: 'Хороший сигнал',
	fair: 'Средний сигнал',
	weak: 'Слабый сигнал'
};

export function mount(root, ctx) {
	const state = ctx.state;
	const access = state.access || { mode: 'disabled', direct_macs: [], proxy_macs: [] };
	const direct = access.direct_macs || [];
	const proxy = access.proxy_macs || [];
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

	function qualityLabel(device) {
		const key = QUALITY_KEYS[device.quality];
		return key ? t(key) : '';
	}

	function deviceTitle(device) {
		return device.name || device.ip || t('Устройство без имени');
	}

	function renderDevice(device) {
		const name = deviceTitle(device);
		const quality = qualityLabel(device);
		const meta = [device.ip, quality].filter(Boolean).join(' · ');
		const vpn = usesVpn(device.mac);
		return '<div class="device-row">'
			+ '<div class="device-icon">' + icon('wifi') + '</div>'
			+ '<div class="device-copy"><div class="device-name">' + esc(name) + '</div>'
			+ '<div class="device-meta">' + esc(meta) + '</div></div>'
			+ '<div class="device-actions">'
			+ '<div class="device-vpn"><span>' + t('VPN') + '</span>'
			+ '<button class="switch' + (vpn ? ' on' : '') + '" type="button" data-vpn-mac="' + esc(device.mac) + '" role="switch" aria-checked="' + (vpn ? 'true' : 'false') + '" aria-label="' + esc(t('Использовать VPN') + ' — ' + name) + '"><span class="switch-thumb"></span></button></div>'
			+ '<button class="icon-btn info-btn" type="button" data-info-mac="' + esc(device.mac) + '" title="' + t('Подробности') + '" aria-label="' + esc(t('Подробности') + ' — ' + name) + '">!</button>'
			+ '<button class="icon-btn" type="button" data-rename-mac="' + esc(device.mac) + '" title="' + t('Переименовать') + '" aria-label="' + esc(t('Переименовать') + ' — ' + name) + '">' + icon('edit') + '</button>'
			+ '<button class="icon-btn danger-icon" type="button" data-disconnect-mac="' + esc(device.mac) + '" title="' + t('Отключить от Wi-Fi') + '" aria-label="' + esc(t('Отключить от Wi-Fi') + ' — ' + name) + '">' + icon('wifiOff') + '</button>'
			+ '</div></div>';
	}

	const content = devices.length
		? '<div class="device-list">' + devices.map(renderDevice).join('') + '</div>'
		: '<p class="sub-empty">' + t('Нет активных устройств.') + '</p>';

	root.innerHTML = '<div class="view-head">'
		+ '<button class="btn secondary small" type="button" id="backBtn">' + t('← Назад в панель') + '</button>'
		+ '<h2>' + t('Wi-Fi устройства') + '</h2></div>'
		+ '<div class="device-summary">' + t('Подключено') + ': <b>' + devices.length + '</b></div>'
		+ '<div class="card devices-card">' + content + '</div>'
		+ '<dialog class="modal" id="detailsDialog"><div class="modal-body">'
		+ '<h3 id="detailsTitle"></h3>'
		+ '<div class="detail-list" id="detailsList"></div>'
		+ '<div class="modal-actions"><button class="btn secondary" type="button" id="detailsClose">' + t('Закрыть') + '</button></div>'
		+ '</div></dialog>'
		+ '<dialog class="modal" id="renameDialog"><form id="renameForm"><div class="modal-body">'
		+ '<h3>' + t('Переименовать') + '</h3>'
		+ '<label>' + t('Имя устройства') + '<input id="renameInput" type="text" maxlength="48" autocomplete="off"></label>'
		+ '<div class="modal-actions"><button class="btn" type="submit">' + t('Сохранить') + '</button>'
		+ '<button class="btn secondary" type="button" id="renameCancel">' + t('Отмена') + '</button></div>'
		+ '</div></form></dialog>';

	const detailsDialog = root.querySelector('#detailsDialog');
	const detailsList = root.querySelector('#detailsList');
	const detailsTitle = root.querySelector('#detailsTitle');
	const renameDialog = root.querySelector('#renameDialog');
	const input = root.querySelector('#renameInput');

	root.querySelector('#backBtn').addEventListener('click', () => ctx.navigate(''));
	root.querySelector('#detailsClose').addEventListener('click', () => detailsDialog.close());
	root.querySelector('#renameCancel').addEventListener('click', () => renameDialog.close());
	renameDialog.addEventListener('close', () => { renameMac = ''; });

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
		renameDialog.close();
		await ctx.refresh();
	});

	function detailRow(label, value) {
		return '<div class="detail-row"><span>' + esc(label) + '</span><b>' + esc(value || '—') + '</b></div>';
	}

	root.addEventListener('click', async (event) => {
		const infoButton = event.target.closest('[data-info-mac]');
		if (infoButton) {
			const mac = infoButton.getAttribute('data-info-mac');
			const device = devices.find((item) => item.mac === mac);
			if (!device)
				return;
			detailsTitle.textContent = deviceTitle(device);
			detailsList.innerHTML = detailRow(t('IP-адрес'), device.ip)
				+ detailRow(t('MAC-адрес'), device.mac)
				+ detailRow(t('Диапазон'), device.band ? device.band + ' ' + t('ГГц') : '')
				+ detailRow(t('Сеть'), device.ssid)
				+ detailRow(t('Сигнал'), device.signal)
				+ detailRow(t('Качество сигнала'), qualityLabel(device));
			detailsDialog.showModal();
			return;
		}

		const renameButton = event.target.closest('[data-rename-mac]');
		if (renameButton) {
			const mac = renameButton.getAttribute('data-rename-mac');
			const device = devices.find((item) => item.mac === mac);
			renameMac = mac;
			input.value = device ? (device.custom_name || device.name || '') : '';
			renameDialog.showModal();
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
