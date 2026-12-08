(function () {
  var root = document.getElementById('calculator-root');
  if (!root || typeof runComparison !== 'function') return;

  var fmt = new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  });

  var state = Object.assign({}, OFFSET_DEFAULTS);
  state.calculatorMode = 'lump';

  var fields = {
    loanBalance: root.querySelector('[name="loanBalance"]'),
    interestRate: root.querySelector('[name="interestRate"]'),
    termYears: root.querySelector('[name="termYears"]'),
    existingOffset: root.querySelector('[name="existingOffset"]'),
    investmentReturn: root.querySelector('[name="investmentReturn"]'),
    taxPreset: root.querySelector('#tax-preset'),
    marginalTaxRate: root.querySelector('[name="marginalTaxRate"]'),
    horizonMode: root.querySelector('#horizon-mode'),
    horizonMonths: root.querySelector('[name="horizonMonths"]'),
    postPayoffMode: root.querySelector('#post-payoff-mode'),
    extraAmount: root.querySelector('#extra-amount'),
    contributionFrequency: root.querySelector('#contribution-frequency'),
  };

  var taxPresetSelect = fields.taxPreset;
  TAX_PRESETS.forEach(function (preset, index) {
    var option = document.createElement('option');
    option.value = String(index);
    option.textContent = preset.label;
    taxPresetSelect.appendChild(option);
  });
  taxPresetSelect.value = '1';

  var presetContainer = document.getElementById('amount-presets');

  function renderAmountPresets() {
    var presets = state.calculatorMode === 'lump' ? LUMP_AMOUNT_PRESETS : RECURRING_AMOUNT_PRESETS;
    presetContainer.innerHTML = '';
    presets.forEach(function (amount) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';
      btn.textContent = fmt.format(amount);
      btn.dataset.amount = String(amount);
      btn.addEventListener('click', function () {
        fields.extraAmount.value = String(amount);
        syncPresetButtons(amount);
        recalculate();
      });
      presetContainer.appendChild(btn);
    });
    syncPresetButtons(parseMoney(fields.extraAmount.value));
  }

  function formatAud(value) {
    return fmt.format(Math.round(Number(value) || 0));
  }

  function parseMoney(value) {
    if (value == null) return 0;
    var text = String(value).replace(/[$AUD\s,]/gi, '').trim();
    var num = Number(text);
    return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
  }

  function syncPresetButtons(amount) {
    presetContainer.querySelectorAll('.preset-btn').forEach(function (btn) {
      btn.classList.toggle('is-active', Number(btn.dataset.amount) === amount);
    });
  }

  function applyDefaultsToForm() {
    fields.loanBalance.value = String(state.loanBalance);
    fields.interestRate.value = String(state.interestRate);
    fields.termYears.value = String(state.termYears);
    fields.existingOffset.value = String(state.existingOffset);
    fields.investmentReturn.value = String(state.investmentReturn);
    fields.marginalTaxRate.value = String(state.marginalTaxRate);
    fields.horizonMode.value = state.horizonMode;
    fields.horizonMonths.value = String(state.horizonMonths);
    fields.postPayoffMode.value = state.postPayoffMode;
    fields.contributionFrequency.value = state.contributionFrequency;
    fields.extraAmount.value = String(
      state.calculatorMode === 'lump' ? state.lumpSumAmount : state.recurringAmount,
    );
    syncPresetButtons(parseMoney(fields.extraAmount.value));
    document.getElementById('horizon-months-field').hidden = state.horizonMode !== 'months';
    updateModeVisibility();
  }

  function frequencyEach() {
    var freq = CONTRIBUTION_FREQUENCIES[fields.contributionFrequency.value] || CONTRIBUTION_FREQUENCIES.monthly;
    return freq.each;
  }

  function updateModeVisibility() {
    var isLump = state.calculatorMode === 'lump';
    document.getElementById('horizon-section').hidden = isLump;
    document.getElementById('post-payoff-mode').closest('.field').hidden = isLump;
    document.getElementById('frequency-field').hidden = isLump;
    document.getElementById('amount-field').classList.toggle('span-2', isLump);
    document.getElementById('amount-label').textContent = isLump
      ? 'One-off lump sum'
      : 'Amount ' + frequencyEach();
    document.getElementById('mode-description').textContent = isLump
      ? 'One-off extra amount added today — compare $1, $100, $1,000, $10,000 or any amount.'
      : 'Same amount added on a schedule — weekly, monthly, quarterly, or yearly.';
  }

  function readForm() {
    var amount = parseMoney(fields.extraAmount.value);
    return {
      calculatorMode: state.calculatorMode,
      lumpSumAmount: state.calculatorMode === 'lump' ? amount : 0,
      recurringAmount: state.calculatorMode === 'recurring' ? amount : 0,
      contributionFrequency: fields.contributionFrequency.value,
      loanBalance: parseMoney(fields.loanBalance.value),
      interestRate: Number(fields.interestRate.value) || 0,
      termYears: Number(fields.termYears.value) || 0,
      existingOffset: parseMoney(fields.existingOffset.value),
      investmentReturn: Number(fields.investmentReturn.value) || 0,
      marginalTaxRate: Number(fields.marginalTaxRate.value) || 0,
      horizonMode: state.calculatorMode === 'lump' ? 'payoff' : fields.horizonMode.value,
      horizonMonths: Number(fields.horizonMonths.value) || 360,
      postPayoffMode: fields.postPayoffMode.value,
    };
  }

  function applyTaxPreset(index) {
    var preset = TAX_PRESETS[index];
    if (!preset || preset.incomeTax == null) return;
    fields.marginalTaxRate.value = String(preset.incomeTax);
  }

  function scenarioColor(id) {
    if (id === 'offset') return '#1d4ed8';
    if (id === 'invest') return '#047857';
    return '#9ca3af';
  }

  var recalcQueued = false;
  function scheduleRecalculate() {
    if (recalcQueued) return;
    recalcQueued = true;
    requestAnimationFrame(function () {
      recalcQueued = false;
      recalculate();
    });
  }

  function renderComparison(result) {
    document.getElementById('repayment-display').textContent = formatAud(result.repayment) + ' / month';

    var horizonText =
      state.calculatorMode === 'lump' || fields.horizonMode.value === 'payoff'
        ? 'Baseline payoff in ' + formatMonths(result.baselinePayoffMonth)
        : result.horizonMonths + ' months';

    document.getElementById('summary-loan-meta').textContent =
      'Repayment ' +
      formatAud(result.repayment) +
      '/mo · Horizon: ' +
      horizonText +
      ' · Baseline interest ' +
      formatAud(result.baseline.totalInterest);

    var tbody = document.getElementById('comparison-body');
    tbody.innerHTML = '';

    var best = result.scenarios.reduce(function (prev, current) {
      return current.economicPosition > prev.economicPosition ? current : prev;
    }, result.scenarios[0]);

    document.getElementById('winner-amount').textContent = formatAud(best.economicPosition);
    document.getElementById('winner-label').textContent =
      best.label + ' · ' + formatAud(best.netWealthVsBaseline) + ' total benefit vs baseline';

    var cards = document.getElementById('scenario-cards');
    cards.innerHTML = '';

    result.scenarios.forEach(function (scenario) {
      var row = document.createElement('tr');
      row.innerHTML =
        '<td>' +
        scenario.label +
        '</td>' +
        '<td class="' +
        (scenario.interestSaved > 0 ? 'positive' : '') +
        '">' +
        formatAud(scenario.interestSaved) +
        '</td>' +
        '<td>' +
        (scenario.payoffMonth ? formatMonths(scenario.payoffMonth) : '—') +
        '</td>' +
        '<td class="' +
        (scenario.monthsSaved > 0 ? 'positive' : '') +
        '">' +
        (scenario.monthsSaved > 0 ? formatMonths(scenario.monthsSaved) : '—') +
        '</td>' +
        '<td>' +
        formatAud(scenario.netWealthAtEnd) +
        '</td>' +
        '<td>' +
        formatAud(scenario.economicPosition) +
        '</td>' +
        '<td class="' +
        (scenario.netWealthVsBaseline > 0 ? 'positive' : '') +
        '">' +
        formatAud(scenario.netWealthVsBaseline) +
        '</td>';
      tbody.appendChild(row);

      var card = document.createElement('div');
      card.className = 'scenario-card' + (scenario.id === best.id ? ' is-best' : '');
      card.innerHTML =
        '<div class="scenario-card-header">' +
        '<span class="scenario-dot scenario-dot--' +
        scenario.id +
        '"></span>' +
        '<p class="scenario-card-title">' +
        scenario.label +
        '</p></div>' +
        '<div class="scenario-stat"><span>Total benefit</span><span>' +
        formatAud(scenario.economicPosition) +
        '</span></div>' +
        '<div class="scenario-stat"><span>Liquid position</span><span>' +
        formatAud(scenario.netWealthAtEnd) +
        '</span></div>' +
        '<div class="scenario-stat"><span>Interest saved</span><span>' +
        formatAud(scenario.interestSaved) +
        '</span></div>' +
        '<div class="scenario-stat"><span>Time saved</span><span>' +
        (scenario.monthsSaved > 0 ? formatMonths(scenario.monthsSaved) : '—') +
        '</span></div>';
      cards.appendChild(card);
    });

    renderCharts(result);
  }

  function renderCharts(result) {
    var isLump = result.calculatorMode === 'lump';
    document.getElementById('lump-chart-section').hidden = !isLump;
    document.getElementById('monthly-chart-section').hidden = isLump;

    if (isLump) {
      renderLumpBarChart(result);
    } else {
      renderMonthlyLineChart(result);
    }
  }

  function renderLumpBarChart(result) {
    var svg = document.getElementById('lump-chart');
    var width = 800;
    var height = 280;
    var pad = { top: 24, right: 24, bottom: 72, left: 64 };
    var plotW = width - pad.left - pad.right;
    var plotH = height - pad.top - pad.bottom;
    var scenarios = result.scenarios;
    var values = scenarios.map(function (s) {
      return s.netWealthVsBaseline;
    });
    var maxY = Math.max.apply(null, values.concat([1]));
    var barGap = 24;
    var barWidth = (plotW - barGap * (scenarios.length - 1)) / scenarios.length;

    function yScale(value) {
      return pad.top + plotH - (value / maxY) * plotH;
    }

    var parts = [];
    parts.push('<rect x="0" y="0" width="' + width + '" height="' + height + '" fill="#fff"/>');

    for (var g = 0; g <= 4; g += 1) {
      var val = (maxY * g) / 4;
      var y = yScale(val);
      parts.push(
        '<line x1="' +
          pad.left +
          '" y1="' +
          y +
          '" x2="' +
          (width - pad.right) +
          '" y2="' +
          y +
          '" stroke="#e5e7eb" stroke-width="1"/>',
      );
      parts.push(
        '<text x="' +
          (pad.left - 8) +
          '" y="' +
          (y + 4) +
          '" text-anchor="end" font-size="10" fill="#6b7280">' +
          formatAud(val) +
          '</text>',
      );
    }

    scenarios.forEach(function (scenario, index) {
      var value = scenario.netWealthVsBaseline;
      var x = pad.left + index * (barWidth + barGap);
      var y = yScale(value);
      var barHeight = pad.top + plotH - y;
      var color = scenarioColor(scenario.id);
      parts.push(
        '<rect x="' +
          x +
          '" y="' +
          y +
          '" width="' +
          barWidth +
          '" height="' +
          barHeight +
          '" rx="6" fill="' +
          color +
          '"/>',
      );
      parts.push(
        '<text class="bar-value" x="' +
          (x + barWidth / 2) +
          '" y="' +
          (y - 8) +
          '" text-anchor="middle">' +
          formatAud(value) +
          '</text>',
      );
      parts.push(
        '<text class="bar-label" x="' +
          (x + barWidth / 2) +
          '" y="' +
          (height - 40) +
          '" text-anchor="middle">' +
          scenario.label +
          '</text>',
      );
    });

    parts.push(
      '<text x="' +
        pad.left +
        '" y="' +
        (height - 12) +
        '" font-size="10" fill="#6b7280">vs doing nothing extra · includes your ' +
        formatAud(result.extraAmount) +
        ' contribution</text>',
    );

    svg.innerHTML = parts.join('');

    document.getElementById('lump-chart-legend').innerHTML = scenarios
      .map(function (s) {
        return (
          '<span class="legend-item"><span class="scenario-dot" style="background:' +
          scenarioColor(s.id) +
          '"></span>' +
          s.label +
          '</span>'
        );
      })
      .join('');
  }

  function renderMonthlyLineChart(result) {
    var svg = document.getElementById('monthly-chart');
    var width = 800;
    var height = 260;
    var pad = { top: 16, right: 16, bottom: 28, left: 56 };
    var plotW = width - pad.left - pad.right;
    var plotH = height - pad.top - pad.bottom;

    var series = result.scenarios.map(function (s) {
      return {
        id: s.id,
        label: s.label,
        color: scenarioColor(s.id),
        months: s.months,
      };
    });

    var maxMonth = result.horizonMonths;
    var values = [0];
    series.forEach(function (s) {
      s.months.forEach(function (m) {
        values.push(m.benefitVsBaseline);
      });
    });
    var minY = Math.min.apply(null, values.concat([0]));
    var maxY = Math.max.apply(null, values.concat([1]));

    if (minY === maxY) {
      maxY += 1;
      minY -= 1;
    }

    function xScale(month) {
      return pad.left + ((month - 1) / Math.max(maxMonth - 1, 1)) * plotW;
    }

    function yScale(value) {
      return pad.top + plotH - ((value - minY) / (maxY - minY)) * plotH;
    }

    var parts = [];
    parts.push('<rect x="0" y="0" width="' + width + '" height="' + height + '" fill="#fff"/>');

    for (var g = 0; g <= 4; g += 1) {
      var val = minY + ((maxY - minY) * g) / 4;
      var y = yScale(val);
      parts.push(
        '<line x1="' +
          pad.left +
          '" y1="' +
          y +
          '" x2="' +
          (width - pad.right) +
          '" y2="' +
          y +
          '" stroke="#e5e7eb" stroke-width="1"/>',
      );
      parts.push(
        '<text x="' +
          (pad.left - 8) +
          '" y="' +
          (y + 4) +
          '" text-anchor="end" font-size="10" fill="#6b7280">' +
          formatAud(val) +
          '</text>',
      );
    }

    series.forEach(function (s) {
      if (!s.months.length) return;
      var d = s.months
        .map(function (m, i) {
          return (i === 0 ? 'M' : 'L') + xScale(m.month).toFixed(1) + ' ' + yScale(m.benefitVsBaseline).toFixed(1);
        })
        .join(' ');
      parts.push(
        '<path d="' +
          d +
          '" fill="none" stroke="' +
          s.color +
          '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>',
      );
    });

    parts.push(
      '<text x="' +
        pad.left +
        '" y="' +
        (height - 8) +
        '" font-size="10" fill="#6b7280">Month 1</text>',
    );
    parts.push(
      '<text x="' +
        (width - pad.right) +
        '" y="' +
        (height - 8) +
        '" text-anchor="end" font-size="10" fill="#6b7280">Month ' +
        maxMonth +
        '</text>',
    );

    svg.innerHTML = parts.join('');

    document.getElementById('monthly-chart-legend').innerHTML = series
      .map(function (s) {
        return (
          '<span class="legend-item"><span class="scenario-dot" style="background:' +
          s.color +
          '"></span>' +
          s.label +
          '</span>'
        );
      })
      .join('');
  }

  function recalculate() {
    var input = readForm();
    if (input.loanBalance <= 0 || input.termYears <= 0) return;
    var result = runComparison(input);
    renderComparison(result);
  }

  root.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      root.querySelectorAll('.tab-btn').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      state.calculatorMode = btn.dataset.mode;
      renderAmountPresets();
      updateModeVisibility();
      var savedAmount = parseMoney(fields.extraAmount.value);
      fields.extraAmount.value = String(
        state.calculatorMode === 'lump'
          ? savedAmount || state.lumpSumAmount
          : savedAmount || state.recurringAmount,
      );
      syncPresetButtons(parseMoney(fields.extraAmount.value));
      recalculate();
    });
  });

  taxPresetSelect.addEventListener('change', function () {
    applyTaxPreset(Number(taxPresetSelect.value));
    scheduleRecalculate();
  });

  fields.contributionFrequency.addEventListener('change', function () {
    updateModeVisibility();
    scheduleRecalculate();
  });

  fields.horizonMode.addEventListener('change', function () {
    document.getElementById('horizon-months-field').hidden = fields.horizonMode.value !== 'months';
    scheduleRecalculate();
  });

  root.addEventListener('input', scheduleRecalculate);
  root.addEventListener('change', scheduleRecalculate);

  applyDefaultsToForm();
  renderAmountPresets();
  updateModeVisibility();
  recalculate();
})();
