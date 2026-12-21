import { esc } from '../utils.js?v=2.0.0-11';
import { t, resultMessage } from '../i18n.js?v=2.0.0-11';
import { icon } from '../icons.js?v=2.0.0-11';

const CHANNELS = {
	'2.4': ['auto', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'],
	'5': ['auto', '36', '40', '44', '48', '52', '56', '60', '64', '100', '104', '108', '112', '116', '120', '124', '128', '132', '136', '140', '144', '149', '153', '157', '161', '165']
};

export function mount(root, ctx) {
	const bands = ctx.state.wifi || [];
	const connectedCount = (ctx.state.wifi_clients || []).length;
	const wifiAutostart = ctx.state.wifi_autostart !== false;
	let pending = [];

	function bandTitle(band) {
		return band.band ? band.band + ' ' + t('ГГц') : t('Wi-Fi');
	}

	function channelOptions(band) {
		let values = (CHANNELS[band.band] || ['auto']).slice();
		const current = band.channel || 'auto';
		if (values.indexOf(current) < 0)
			values.push(current);
		return values.map((value) => '<option value="' + esc(value) + '"'
			+ (value === current ? ' selected' : '') + '>'
			+ (value === 'auto' ? t('Авто') : esc(value)) + '</option>').join('');
	}

	function renderBand(band) {
		const title = bandTitle(band);
		const bandClass = band.band === '5' ? 'band-5' : 'band-2';
		return '<div class="card wifi-card" data-wifi-card="' + esc(band.id) + '">'
			+ '<div class="wifi-card-head">'
			+ '<div class="wifi-band-icon ' + bandClass + '">' + icon('wifi') + '</div>'
			+ '<div class="wifi-band-copy"><h3>' + esc(title) + '</h3></div>'
			+ '<label class="wifi-enabled"><span>' + t('Включено') + '</span>'
			+ '<button class="switch' + (band.enabled ? ' on' : '') + '" type="button" data-wifi-enabled role="switch" aria-checked="' + (band.enabled ? 'true' : 'false') + '" aria-label="' + esc(t('Включено') + ' — ' + title) + '"><span class="switch-thumb"></span></button></label></div>'
			+ '<label>' + t('SSID') + '<input type="text" data-wifi-ssid maxlength="32" autocomplete="off" value="' + esc(band.ssid) + '"></label>'
			+ '<label>' + t('Пароль') + '<div class="wifi-input-wrap"><input type="password" data-wifi-key maxlength="63" autocomplete="new-password" value="' + esc(band.key) + '">'
			+ '<button class="password-toggle" type="button" data-toggle-password aria-label="' + t('Показать пароль') + '">' + icon('eye') + '</button></div></label>'
			+ '<label>' + t('Канал') + '<select data-wifi-channel>' + channelOptions(band) + '</select></label>'
			+ '</div>';
	}

	const overview = bands.length
		? '<div class="card wifi-overview"><div class="wifi-overview-icon">' + icon('wifi') + '</div>'
			+ '<div class="wifi-overview-copy"><div class="wifi-overview-title">' + t('Подключено устройств') + ': ' + connectedCount + '</div></div>'
			+ '<div class="wifi-overview-bands">' + bands.map((band) => '<span class="wifi-band-pill">' + esc(bandTitle(band)) + '</span>').join('') + '</div></div>'
		: '';
	const autostartCard = bands.length
		? '<div class="card wifi-autostart-card"><div class="wifi-autostart-copy"><div class="wifi-autostart-title">' + t('Автозапуск Wi-Fi') + '</div></div>'
			+ '<button class="switch' + (wifiAutostart ? ' on' : '') + '" type="button" data-wifi-autostart role="switch" aria-checked="' + (wifiAutostart ? 'true' : 'false') + '" aria-label="' + t('Автозапуск Wi-Fi') + '"><span class="switch-thumb"></span></button></div>'
		: '';

	const content = bands.length
		? '<div class="wifi-grid">' + bands.map(renderBand).join('') + '</div>'
			+ '<div class="wifi-actions"><button class="btn wifi-save-button" type="button" id="wifiSave">' + icon('check') + '<span>' + t('Сохранить настройки') + '</span></button></div>'
		: '<div class="card devices-card"><p class="sub-empty">' + t('Wi-Fi не найден.') + '</p></div>';

	root.innerHTML = '<div class="view-head">'
		+ '<button class="btn secondary small" type="button" id="backBtn">' + t('← Назад в панель') + '</button>'
		+ '<h2>' + t('Wi-Fi') + '</h2></div>'
		+ overview + autostartCard + content
		+ '<dialog class="modal" id="wifiApplyDialog"><div class="modal-body">'
		+ '<h3>' + t('Применить настройки Wi-Fi?') + '</h3>'
		+ '<div class="result warn"><span class="result-icon">!</span><div class="result-body">' + t('Wi-Fi будет перезапущен. Все подключённые устройства отключатся.') + '</div></div>'
		+ '<div class="modal-actions"><button class="btn danger" type="button" id="wifiApplyConfirm">' + t('Применить и перезапустить Wi-Fi') + '</button>'
		+ '<button class="btn secondary" type="button" id="wifiApplyCancel">' + t('Отмена') + '</button></div>'
		+ '</div></dialog>';

	const applyDialog = root.querySelector('#wifiApplyDialog');
	const saveButton = root.querySelector('#wifiSave');

	root.querySelector('#backBtn').addEventListener('click', () => ctx.navigate(''));
	if (saveButton) {
		saveButton.addEventListener('click', () => {
			pending = Array.from(root.querySelectorAll('[data-wifi-card]')).map((card) => ({
				id: card.getAttribute('data-wifi-card'),
				ssid: card.querySelector('[data-wifi-ssid]').value,
				key: card.querySelector('[data-wifi-key]').value,
				channel: card.querySelector('[data-wifi-channel]').value,
				enabled: card.querySelector('[data-wifi-enabled]').getAttribute('aria-checked') === 'true'
			}));
			const changed = pending.some((band, index) => {
				const old = bands[index] || {};
				return band.ssid !== (old.ssid || '')
					|| band.key !== (old.key || '')
					|| band.channel !== (old.channel || 'auto')
					|| band.enabled !== !!old.enabled;
			});
			if (!changed) {
				ctx.toast(t('Настройки Wi-Fi не изменились.'), 'ok');
				return;
			}
			applyDialog.showModal();
		});
	}

	root.querySelector('#wifiApplyCancel').addEventListener('click', () => applyDialog.close());
	root.querySelector('#wifiApplyConfirm').addEventListener('click', async (event) => {
		const button = event.currentTarget;
		if (button.disabled)
			return;
		button.disabled = true;
		const res = await ctx.request('set_wifi', { bands: JSON.stringify(pending) });
		if (res && res.authed === false)
			return;
		if (!res || !res.ok) {
			ctx.toast(resultMessage(res), 'error');
			button.disabled = false;
			return;
		}
		button.disabled = false;
		applyDialog.close();
		ctx.toast(t('Настройки Wi-Fi сохранены. Wi-Fi перезапускается.'), 'ok');
	});

	root.addEventListener('click', (event) => {
		const autostart = event.target.closest('[data-wifi-autostart]');
		if (autostart && !autostart.disabled) {
			autostart.disabled = true;
			const enabled = autostart.getAttribute('aria-checked') !== 'true';
			ctx.request('set_wifi_autostart', { enabled: enabled ? '1' : '0' }).then((res) => {
				if (res && res.authed === false)
					return;
				if (!res || !res.ok) {
					ctx.toast(resultMessage(res), 'error');
					autostart.disabled = false;
					return;
				}
				autostart.setAttribute('aria-checked', enabled ? 'true' : 'false');
				autostart.classList.toggle('on', enabled);
				autostart.disabled = false;
			});
			return;
		}

		const enabled = event.target.closest('[data-wifi-enabled]');
		if (enabled) {
			const on = enabled.getAttribute('aria-checked') === 'true';
			enabled.setAttribute('aria-checked', on ? 'false' : 'true');
			enabled.classList.toggle('on', !on);
			return;
		}

		const toggle = event.target.closest('[data-toggle-password]');
		if (toggle) {
			const input = toggle.closest('.wifi-input-wrap').querySelector('input');
			const show = input.type === 'password';
			input.type = show ? 'text' : 'password';
			toggle.innerHTML = icon(show ? 'eyeOff' : 'eye');
			toggle.setAttribute('aria-label', t(show ? 'Скрыть пароль' : 'Показать пароль'));
		}
	});
}
