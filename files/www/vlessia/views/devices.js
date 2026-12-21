import { esc } from '../utils.js?v=2.0.0-10';
import { t, resultMessage } from '../i18n.js?v=2.0.0-10';
import { icon } from '../icons.js?v=2.0.0-10';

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
	const blockedDevices = state.blocked_wifi || [];
	const blockedMacs = new Set(blockedDevices.map((device) => device.mac));
	const devices = (state.wifi_clients || []).filter((device) => !blockedMacs.has(device.mac)).sort((a, b) => {
		const an = String(a.name || a.ip || a.mac || '');
		const bn = String(b.name || b.ip || b.mac || '');
		return an.localeCompare(bn);
	});
	const wifiMacs = new Set((state.wifi_clients || []).map((device) => device.mac));
	const wiredDevices = (state.wired_clients || []).filter((device) => !blockedMacs.has(device.mac) && !wifiMacs.has(device.mac)).sort((a, b) => {
		const an = String(a.name || a.ip || a.mac || '');
		const bn = String(b.name || b.ip || b.mac || '');
		return an.localeCompare(bn);
	});
	const allDevices = devices.concat(wiredDevices, blockedDevices);
	let renameMac = '';
	let banMac = '';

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

	function signalBars(device) {
		const level = { weak: 1, fair: 2, good: 3, excellent: 4 }[device.quality] || 0;
		const label = qualityLabel(device);
		let bars = '';
		for (let i = 1; i <= 4; i++)
			bars += '<i' + (i <= level ? ' class="active"' : '') + '></i>';
		return '<span class="signal-bars' + (device.quality ? ' quality-' + device.quality : '') + '"'
			+ (label ? ' title="' + esc(label) + '" aria-label="' + esc(label) + '"' : ' aria-hidden="true"')
			+ '>' + bars + '</span>';
	}

	function deviceTitle(device) {
		return device.name || device.ip || t('Устройство без имени');
	}

	function renderName(device, name) {
		return '<div class="device-name-row"><div class="device-name">' + esc(name) + '</div>'
			+ '<button class="icon-btn name-edit" type="button" data-rename-mac="' + esc(device.mac) + '" title="' + t('Переименовать') + '" aria-label="' + esc(t('Переименовать') + ' — ' + name) + '">' + icon('edit') + '</button></div>';
	}

	function renderDevice(device) {
		const name = deviceTitle(device);
		const meta = device.ip || '';
		const vpn = usesVpn(device.mac);
		return '<div class="device-row">'
			+ '<div class="device-signal">' + signalBars(device) + '</div>'
			+ '<div class="device-copy">' + renderName(device, name)
			+ '<div class="device-meta">' + esc(meta) + '</div></div>'
			+ '<div class="device-actions">'
			+ '<div class="device-vpn"><span>' + t('VPN') + '</span>'
			+ '<button class="switch' + (vpn ? ' on' : '') + '" type="button" data-vpn-mac="' + esc(device.mac) + '" role="switch" aria-checked="' + (vpn ? 'true' : 'false') + '" aria-label="' + esc(t('Использовать VPN') + ' — ' + name) + '"><span class="switch-thumb"></span></button></div>'
			+ '<button class="icon-btn info-btn" type="button" data-info-mac="' + esc(device.mac) + '" title="' + t('Подробности') + '" aria-label="' + esc(t('Подробности') + ' — ' + name) + '">!</button>'
			+ '<button class="icon-btn" type="button" data-ban-mac="' + esc(device.mac) + '" title="' + t('Забанить') + '" aria-label="' + esc(t('Забанить') + ' — ' + name) + '">' + icon('ban') + '</button>'
			+ '</div></div>';
	}

	function renderBlocked(device) {
		const name = deviceTitle(device);
		const meta = [device.ip, device.mac].filter(Boolean).join(' · ');
		return '<div class="device-row blocked-row">'
			+ '<div class="device-icon-wrap"><div class="device-icon blocked-icon">' + icon('ban') + '</div></div>'
			+ '<div class="device-copy">' + renderName(device, name)
			+ '<div class="device-meta">' + esc(meta) + '</div></div>'
			+ '<div class="device-actions"><button class="btn secondary small" type="button" data-unblock-wifi-mac="' + esc(device.mac) + '">' + t('Разблокировать') + '</button></div>'
			+ '</div>';
	}

	function renderWired(device) {
		const name = deviceTitle(device);
		const meta = [device.ip, device.mac].filter(Boolean).join(' · ');
		const vpn = usesVpn(device.mac);
		return '<div class="device-row">'
			+ '<div class="device-icon-wrap"><div class="device-icon">' + icon('ethernet') + '</div></div>'
			+ '<div class="device-copy">' + renderName(device, name)
			+ '<div class="device-meta">' + esc(meta) + '</div></div>'
			+ '<div class="device-actions">'
			+ '<div class="device-vpn"><span>' + t('VPN') + '</span>'
			+ '<button class="switch' + (vpn ? ' on' : '') + '" type="button" data-vpn-mac="' + esc(device.mac) + '" role="switch" aria-checked="' + (vpn ? 'true' : 'false') + '" aria-label="' + esc(t('Использовать VPN') + ' — ' + name) + '"><span class="switch-thumb"></span></button></div>'
			+ '<button class="icon-btn info-btn" type="button" data-info-mac="' + esc(device.mac) + '" title="' + t('Подробности') + '" aria-label="' + esc(t('Подробности') + ' — ' + name) + '">!</button>'
			+ '</div></div>';
	}

	const wifiContent = '<div class="card devices-card">'
		+ '<div class="device-section-head"><h3>' + t('Wi-Fi') + '</h3><span class="blocked-count">' + devices.length + '</span></div>'
		+ (devices.length
			? '<div class="device-list">' + devices.map(renderDevice).join('') + '</div>'
			: '<p class="sub-empty">' + t('Нет активных устройств.') + '</p>')
		+ '</div>';
	const wiredContent = wiredDevices.length
		? '<div class="card devices-card">'
			+ '<div class="device-section-head"><h3>' + t('По кабелю') + '</h3><span class="blocked-count">' + wiredDevices.length + '</span></div>'
			+ '<div class="device-list">' + wiredDevices.map(renderWired).join('') + '</div></div>'
		: '';
	const blockedContent = blockedDevices.length
		? '<div class="blocked-section"><div class="card devices-card blocked-card">'
			+ '<div class="device-section-head"><h3>' + t('Заблокированные') + '</h3><span class="blocked-count">' + blockedDevices.length + '</span></div>'
			+ '<div class="device-list">' + blockedDevices.map(renderBlocked).join('') + '</div></div></div>'
		: '';

	root.innerHTML = '<div class="view-head">'
		+ '<button class="btn secondary small" type="button" id="backBtn">' + t('← Назад в панель') + '</button>'
		+ '<h2>' + t('Устройства') + '</h2></div>'
		+ '<div class="device-summary"><span>' + t('Подключено') + ': <b>' + (devices.length + wiredDevices.length) + '</b></span>'
		+ '<span class="device-type-count">' + t('Wi-Fi') + ': ' + devices.length + '</span>'
		+ '<span class="device-type-count">' + t('Кабель') + ': ' + wiredDevices.length + '</span></div>'
		+ wifiContent
		+ wiredContent
		+ blockedContent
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
		+ '</div></form></dialog>'
		+ '<dialog class="modal" id="banDialog"><div class="modal-body">'
		+ '<h3>' + t('Забанить устройство') + '</h3>'
		+ '<div class="ban-device-name" id="banName"></div>'
		+ '<div class="ban-grid">'
		+ '<button class="btn secondary" type="button" data-ban-minutes="5">' + t('5 минут') + '</button>'
		+ '<button class="btn secondary" type="button" data-ban-minutes="30">' + t('30 минут') + '</button>'
		+ '<button class="btn secondary" type="button" data-ban-minutes="60">' + t('1 час') + '</button>'
		+ '<button class="btn danger" type="button" data-ban-permanent="1">' + t('Навсегда') + '</button>'
		+ '</div>'
		+ '<div class="modal-actions"><button class="btn secondary" type="button" id="banCancel">' + t('Отмена') + '</button></div>'
		+ '</div></dialog>';

	const detailsDialog = root.querySelector('#detailsDialog');
	const detailsList = root.querySelector('#detailsList');
	const detailsTitle = root.querySelector('#detailsTitle');
	const renameDialog = root.querySelector('#renameDialog');
	const renameInput = root.querySelector('#renameInput');
	const banDialog = root.querySelector('#banDialog');
	const banName = root.querySelector('#banName');

	root.querySelector('#backBtn').addEventListener('click', () => ctx.navigate(''));
	root.querySelector('#detailsClose').addEventListener('click', () => detailsDialog.close());
	root.querySelector('#renameCancel').addEventListener('click', () => renameDialog.close());
	root.querySelector('#banCancel').addEventListener('click', () => banDialog.close());
	renameDialog.addEventListener('close', () => { renameMac = ''; });
	banDialog.addEventListener('close', () => { banMac = ''; });

	root.querySelector('#renameForm').addEventListener('submit', async (event) => {
		event.preventDefault();
		const mac = renameMac;
		if (!mac)
			return;
		const res = await ctx.request('set_device_name', { mac, name: renameInput.value });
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
			const device = devices.find((item) => item.mac === mac) || wiredDevices.find((item) => item.mac === mac);
			if (!device)
				return;
			detailsTitle.textContent = deviceTitle(device);
			if (wiredDevices.some((item) => item.mac === mac)) {
				detailsList.innerHTML = detailRow(t('IP-адрес'), device.ip)
					+ detailRow(t('MAC-адрес'), device.mac)
					+ detailRow(t('Подключение'), t('По кабелю'));
			} else {
				detailsList.innerHTML = detailRow(t('IP-адрес'), device.ip)
					+ detailRow(t('MAC-адрес'), device.mac)
					+ detailRow(t('Подключение'), t('По Wi-Fi'))
					+ detailRow(t('Диапазон'), device.band ? device.band + ' ' + t('ГГц') : '')
					+ detailRow(t('Сеть'), device.ssid)
					+ detailRow(t('Сигнал'), device.signal)
					+ detailRow(t('Качество сигнала'), qualityLabel(device));
			}
			detailsDialog.showModal();
			return;
		}

		const renameButton = event.target.closest('[data-rename-mac]');
		if (renameButton) {
			const mac = renameButton.getAttribute('data-rename-mac');
			const device = allDevices.find((item) => item.mac === mac);
			renameMac = mac;
			renameInput.value = device ? (device.custom_name || device.name || '') : '';
			renameDialog.showModal();
			renameInput.focus();
			renameInput.select();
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

		const banButton = event.target.closest('[data-ban-mac]');
		if (banButton) {
			const mac = banButton.getAttribute('data-ban-mac');
			const device = devices.find((item) => item.mac === mac);
			if (!device)
				return;
			banMac = mac;
			banName.textContent = deviceTitle(device);
			banDialog.showModal();
			return;
		}

		const banMinutesButton = event.target.closest('[data-ban-minutes]');
		if (banMinutesButton && !banMinutesButton.disabled) {
			banMinutesButton.disabled = true;
			const res = await ctx.request('ban_wifi', { mac: banMac, minutes: banMinutesButton.getAttribute('data-ban-minutes') });
			if (res && res.authed === false)
				return;
			if (!res || !res.ok) {
				ctx.toast(resultMessage(res), 'error');
				banMinutesButton.disabled = false;
				return;
			}
			banDialog.close();
			await ctx.refresh();
			return;
		}

		const banPermanentButton = event.target.closest('[data-ban-permanent]');
		if (banPermanentButton && !banPermanentButton.disabled) {
			banPermanentButton.disabled = true;
			const res = await ctx.request('block_wifi', { mac: banMac });
			if (res && res.authed === false)
				return;
			if (!res || !res.ok) {
				ctx.toast(resultMessage(res), 'error');
				banPermanentButton.disabled = false;
				return;
			}
			banDialog.close();
			await ctx.refresh();
			return;
		}

		const unblockButton = event.target.closest('[data-unblock-wifi-mac]');
		if (unblockButton && !unblockButton.disabled) {
			unblockButton.disabled = true;
			const mac = unblockButton.getAttribute('data-unblock-wifi-mac');
			const res = await ctx.request('unblock_wifi', { mac });
			if (res && res.authed === false)
				return;
			if (!res || !res.ok) {
				ctx.toast(resultMessage(res), 'error');
				unblockButton.disabled = false;
				return;
			}
			await ctx.refresh();
		}
	});
}
