import { t, resultMessage } from '../i18n.js?v=2.0.1-3';
import { icon } from '../icons.js?v=2.0.1-3';

export function mount(root, ctx) {
	const adblock = ctx.state.adblock || { enabled: false, domains: 0, updated: '' };
	const enabled = !!adblock.enabled;
	const domains = Number(adblock.domains) || 0;
	const updatedNumber = Number(adblock.updated);
	const updated = Number.isFinite(updatedNumber) && updatedNumber > 0
		? new Date(updatedNumber * 1000).toLocaleString()
		: '—';

	root.innerHTML = '<div class="view-head">'
		+ '<button class="btn secondary small" type="button" id="backBtn">' + t('← Назад в панель') + '</button>'
		+ '<h2>' + t('Блокировка рекламы') + '</h2></div>'
		+ '<div class="card adblock-card">'
		+ '<div class="adblock-head">'
		+ '<div class="adblock-icon">' + icon('ban') + '</div>'
		+ '<div class="adblock-copy"><div class="adblock-title">' + t('Блокировка рекламы') + '</div></div>'
		+ '<button class="switch' + (enabled ? ' on' : '') + '" type="button" id="adblockToggle" role="switch" aria-checked="' + (enabled ? 'true' : 'false') + '" aria-label="' + t('Блокировка рекламы') + '"><span class="switch-thumb"></span></button>'
		+ '</div>'
		+ '<div class="adblock-stats">'
		+ '<div class="adblock-stat"><span>' + t('Правил') + '</span><b>' + domains + '</b></div>'
		+ '<div class="adblock-stat"><span>' + t('Обновлено') + '</span><b>' + updated + '</b></div>'
		+ '</div>'
		+ '<div class="adblock-actions"><button class="btn secondary" type="button" id="adblockUpdate">' + t('Обновить список') + '</button></div>'
		+ '</div>';

	const toggle = root.querySelector('#adblockToggle');
	const updateButton = root.querySelector('#adblockUpdate');

	root.querySelector('#backBtn').addEventListener('click', () => ctx.navigate(''));

	toggle.addEventListener('click', async () => {
		if (toggle.disabled)
			return;
		toggle.disabled = true;
		const next = toggle.getAttribute('aria-checked') !== 'true';
		const res = await ctx.request('set_adblock', { enabled: next ? '1' : '0' });
		if (res && res.authed === false)
			return;
		if (!res || !res.ok) {
			ctx.toast(resultMessage(res), 'error');
			toggle.disabled = false;
			return;
		}
		await ctx.refresh();
	});

	updateButton.addEventListener('click', async () => {
		if (updateButton.disabled)
			return;
		updateButton.disabled = true;
		const label = updateButton.textContent;
		updateButton.textContent = t('Обновление…');
		const res = await ctx.request('update_adblock');
		if (res && res.authed === false)
			return;
		if (!res || !res.ok) {
			ctx.toast(resultMessage(res), 'error');
			updateButton.disabled = false;
			updateButton.textContent = label;
			return;
		}
		await ctx.refresh();
	});
}
