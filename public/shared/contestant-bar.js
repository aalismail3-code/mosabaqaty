(function (global) {
  'use strict';

  var STYLE_ID = 'shared-contestant-bar-styles';

  function ensureStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) {
      return;
    }

    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.shared-contestant-bar .scoreboard{display:grid!important;grid-template-columns:1fr 1fr!important;gap:24px!important;padding:0!important;margin-bottom:24px!important}',
      '.shared-contestant-bar .team-card{background:linear-gradient(135deg,rgba(255,255,255,.1),rgba(255,255,255,.05))!important;backdrop-filter:blur(12px)!important;color:#fff!important;border-radius:var(--radius-xl,24px)!important;padding:14px 18px!important;border:1px solid rgba(255,255,255,.1)!important;min-height:108px!important;box-shadow:none!important;display:block!important;width:100%!important;transition:var(--transition,all .3s cubic-bezier(.4,0,.2,1))!important}',
      '.shared-contestant-bar .team-card.active-team{background:linear-gradient(135deg,rgba(255,215,0,.2),rgba(255,215,0,.1))!important;border-color:var(--accent-gold,#ffd700)!important;box-shadow:0 0 20px rgba(255,215,0,.2)!important}',
      '.shared-contestant-bar .team-name{background:transparent!important;color:#fff!important;box-shadow:none!important;max-width:none!important;width:auto!important;padding:0!important;margin-bottom:8px!important;font-size:1.8rem!important;font-weight:800!important;display:flex!important;align-items:center!important;gap:8px!important;justify-content:flex-start!important;text-align:start!important;overflow:visible!important;white-space:normal!important}',
      '.shared-contestant-bar .team-name i{display:inline-flex!important;font-size:1.05rem!important}',
      '.shared-contestant-bar .team-score{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;margin-top:10px!important}',
      '.shared-contestant-bar .score-value{min-width:82px!important;text-align:center!important;font-size:2.35rem!important;font-weight:900!important;background:linear-gradient(135deg,#fff,var(--accent-gold,#ffd700))!important;-webkit-background-clip:text!important;background-clip:text!important;color:transparent!important}',
      '.shared-contestant-bar .score-controls{display:flex!important;gap:8px!important;flex-wrap:nowrap!important}',
      '.shared-contestant-bar .score-btn{width:auto!important;min-width:84px!important;height:62px!important;border-radius:14px!important;color:#fff!important;background:rgba(255,255,255,.2)!important;font-size:1.05rem!important;font-weight:900!important;padding:0 14px!important;box-shadow:none!important;flex-shrink:0!important}',
      '.shared-contestant-bar .score-btn:hover{transform:scale(1.05)!important;filter:brightness(1.1)!important}',
      '.shared-contestant-bar .score-btn:active{transform:scale(.96)!important;filter:none!important}',
      '.shared-contestant-bar .info-bar{background:rgba(0,0,0,.3)!important;border-radius:20px!important;padding:16px 24px!important;margin:0 0 24px 0!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:16px!important;flex-wrap:wrap!important;color:#fff!important;border:0!important}',
      '.shared-contestant-bar .info-item{font-size:1rem!important;display:flex!important;align-items:center!important;gap:10px!important;flex-wrap:wrap!important;font-weight:700!important}',
      '.shared-contestant-bar .info-badge{background:var(--accent-gold,#ffd700)!important;color:#1a1a1a!important;padding:6px 16px!important;border-radius:999px!important;font-weight:900!important}',
      '@media(max-width:840px){.shared-contestant-bar .scoreboard{grid-template-columns:1fr!important;max-width:720px!important;margin:0 auto 24px!important}}',
      '@media(max-width:640px){.shared-contestant-bar .scoreboard{gap:12px!important}.shared-contestant-bar .team-card{min-height:108px!important;padding:12px 14px!important;border-radius:22px!important;text-align:center!important}.shared-contestant-bar .team-name{font-size:1.05rem!important;justify-content:center!important}.shared-contestant-bar .team-score{margin-top:8px!important;justify-content:center!important}.shared-contestant-bar .score-value{min-width:74px!important;flex:0 1 96px!important;font-size:1.8rem!important}.shared-contestant-bar .score-btn{min-width:64px!important;height:40px!important;font-size:.82rem!important;padding:0 10px!important}.shared-contestant-bar .info-bar{padding:12px 14px!important;border-radius:16px!important}}',
      '@media(max-width:420px){.shared-contestant-bar .team-card{min-height:96px!important;padding:10px 12px!important}.shared-contestant-bar .team-name{font-size:.95rem!important}.shared-contestant-bar .team-score{gap:6px!important}.shared-contestant-bar .score-value{min-width:68px!important;font-size:1.6rem!important}.shared-contestant-bar .score-btn{min-width:58px!important;height:36px!important;padding:0 8px!important}}'
    ].join('');

    document.head.appendChild(style);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getScoreButtonMarkup(teamKey, teamName, buttonPayloadType, action) {
    var isPlus = action === 'plus';
    var payloadName = buttonPayloadType === 'delta' ? 'data-delta' : 'data-op';
    var payloadValue = buttonPayloadType === 'delta' ? (isPlus ? '100' : '-100') : action;
    var label = isPlus ? '+100' : '-100';
    var ariaLabel = isPlus ? 'زيادة 100 نقطة لـ ' + teamName : 'إنقاص 100 نقطة من ' + teamName;

    return '<button class="score-btn" data-team="' + escapeHtml(teamKey) + '" ' + payloadName + '="' + escapeHtml(payloadValue) + '" type="button" aria-label="' + escapeHtml(ariaLabel) + '">' + label + '</button>';
  }

  function renderTeamCard(teamKey, options) {
    var teamName = options.teams[teamKey];
    var score = options.scores[teamKey];
    var isActive = options.activeTeam === teamKey;

    return [
      '<div class="team-card ' + (isActive ? 'active-team' : '') + '">',
      '  <div class="team-name">',
      '    <i class="fas fa-crown"></i>',
      '    ' + escapeHtml(teamName),
      '  </div>',
      '  <div class="team-score">',
      '    <div class="score-value">' + escapeHtml(score) + '</div>',
      '    <div class="score-controls">',
      '      ' + getScoreButtonMarkup(teamKey, teamName, options.buttonPayloadType, 'plus'),
      '      ' + getScoreButtonMarkup(teamKey, teamName, options.buttonPayloadType, 'minus'),
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
  }

  function renderInfoItem(item) {
    return [
      '<div class="info-item">',
      '  <i class="' + escapeHtml(item.iconClass || 'fas fa-circle') + '"></i>',
      '  ' + escapeHtml(item.label) + ': <span class="info-badge">' + escapeHtml(item.value) + '</span>',
      '</div>'
    ].join('');
  }

  function renderScoreboard(options) {
    ensureStyles();

    var normalizedOptions = options || {};
    var teamOrder = normalizedOptions.teamOrder || Object.keys(normalizedOptions.teams || {});
    var buttonPayloadType = normalizedOptions.buttonPayloadType || 'delta';

    return [
      '<div class="shared-contestant-bar">',
      '  <div class="scoreboard">',
      teamOrder.map(function (teamKey) {
        return renderTeamCard(teamKey, {
          teams: normalizedOptions.teams || {},
          scores: normalizedOptions.scores || {},
          activeTeam: normalizedOptions.activeTeam,
          buttonPayloadType: buttonPayloadType
        });
      }).join(''),
      '  </div>',
      '</div>'
    ].join('');
  }

  function renderInfoBar(options) {
    ensureStyles();

    var normalizedOptions = options || {};
    var infoItems = normalizedOptions.infoItems || [];

    return [
      '<div class="shared-contestant-bar">',
      '  <div class="info-bar">',
      infoItems.map(renderInfoItem).join(''),
      '  </div>',
      '</div>'
    ].join('');
  }

  function render(options) {
    var normalizedOptions = options || {};

    return renderScoreboard(normalizedOptions) + renderInfoBar({ infoItems: normalizedOptions.infoItems || [] });
  }

  global.SharedContestantBar = {
    render: render,
    renderInfoBar: renderInfoBar,
    renderScoreboard: renderScoreboard,
    ensureStyles: ensureStyles
  };
})(window);