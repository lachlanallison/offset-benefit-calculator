/**
 * Loan and scenario simulation for offset vs invest vs debt recycling.
 * Monthly steps, fixed repayments, Australian assumptions.
 */

function roundMoney(value) {
  return Math.round(Number(value) || 0);
}

function monthlyRate(annualPercent) {
  return annualPercent / 100 / 12;
}

function calculateRepayment(principal, annualRatePercent, termMonths) {
  if (principal <= 0 || termMonths <= 0) return 0;
  var rate = monthlyRate(annualRatePercent);
  if (rate === 0) return principal / termMonths;
  var factor = Math.pow(1 + rate, termMonths);
  return (principal * rate * factor) / (factor - 1);
}

function effectiveTaxRate(incomeTaxPercent) {
  return incomeTaxPercent / 100 + MEDICARE_LEVY_RATE / 100;
}

/**
 * @param {object} params
 * @returns {{ months: object[], totalInterest: number, payoffMonth: number|null, netWealthAtEnd: number }}
 */
function simulateLoan(params) {
  var loanBalance = params.loanBalance;
  var offsetBalance = params.existingOffset + (params.initialOffset || 0);
  var investmentBalance = params.initialInvestment || 0;
  var cashBalance = params.initialCash || 0;
  var monthlyContribution = params.monthlyContribution || 0;
  var repayment = params.repayment;
  var rate = monthlyRate(params.interestRate);
  var grossInvestRate = monthlyRate(params.investmentReturn);
  var taxRate = params.taxRate;
  var mode = params.mode;
  var maxMonths = params.maxMonths;
  var postPayoffMode = params.postPayoffMode || 'cash';
  var loanPaidOff = loanBalance <= 0;

  var totalInterest = 0;
  var months = [];
  var payoffMonth = loanPaidOff ? 0 : null;

  for (var month = 1; month <= maxMonths; month += 1) {
    if (monthlyContribution > 0) {
      if (mode === 'offset') {
        if (!loanPaidOff) {
          offsetBalance += monthlyContribution;
        } else if (postPayoffMode === 'invest') {
          investmentBalance += monthlyContribution;
        } else if (postPayoffMode === 'offset') {
          offsetBalance += monthlyContribution;
        } else {
          cashBalance += monthlyContribution;
        }
      } else if (mode === 'invest' || mode === 'recycle') {
        investmentBalance += monthlyContribution;
      }
    }

    var interest = 0;
    if (!loanPaidOff && loanBalance > 0) {
      var effectiveBalance = Math.max(0, loanBalance - offsetBalance);
      interest = effectiveBalance * rate;
      totalInterest += interest;

      var principal = repayment - interest;
      if (principal > loanBalance) principal = loanBalance;
      loanBalance -= principal;

      if (loanBalance <= 0.005) {
        loanBalance = 0;
        loanPaidOff = true;
        if (payoffMonth === null) payoffMonth = month;
      }
    } else if (loanPaidOff && mode === 'offset') {
      cashBalance += repayment;
    }

    if (investmentBalance > 0 && (mode === 'invest' || mode === 'recycle')) {
      if (mode === 'invest') {
        investmentBalance *= 1 + grossInvestRate * (1 - taxRate);
      } else {
        investmentBalance *= 1 + grossInvestRate;
        var deductibleInterest = investmentBalance * rate;
        investmentBalance -= deductibleInterest * (1 - taxRate);
      }
    } else if (investmentBalance > 0 && mode === 'offset' && loanPaidOff && postPayoffMode === 'invest') {
      investmentBalance *= 1 + grossInvestRate * (1 - taxRate);
    }

    var netWealth = offsetBalance + investmentBalance + cashBalance - loanBalance;

    months.push({
      month: month,
      loanBalance: roundMoney(loanBalance),
      offsetBalance: roundMoney(offsetBalance),
      investmentBalance: roundMoney(investmentBalance),
      cashBalance: roundMoney(cashBalance),
      interest: roundMoney(interest),
      netWealth: roundMoney(netWealth),
      loanPaidOff: loanPaidOff,
    });
  }

  var last = months.length ? months[months.length - 1] : null;
  return {
    months: months,
    totalInterest: roundMoney(totalInterest),
    payoffMonth: payoffMonth,
    netWealthAtEnd: last ? last.netWealth : 0,
  };
}

function resolveHorizonMonths(horizonMode, horizonMonths, baselinePayoffMonth) {
  if (horizonMode === 'payoff') {
    return Math.max(baselinePayoffMonth || 1, 1);
  }
  return Math.max(1, horizonMonths);
}

function runComparison(input) {
  var termMonths = Math.round(input.termYears * 12);
  var repayment = calculateRepayment(input.loanBalance, input.interestRate, termMonths);
  var taxRate = effectiveTaxRate(input.marginalTaxRate);
  var lumpSum = input.lumpSumAmount || 0;
  var monthlyExtra = input.monthlyAmount || 0;
  var isLumpSum = input.calculatorMode === 'lump';

  var baselineProbe = simulateLoan({
    loanBalance: input.loanBalance,
    existingOffset: input.existingOffset,
    repayment: repayment,
    interestRate: input.interestRate,
    mode: 'baseline',
    maxMonths: termMonths + 240,
  });

  var baselinePayoff = baselineProbe.payoffMonth || termMonths;
  var maxMonths = resolveHorizonMonths(input.horizonMode, input.horizonMonths, baselinePayoff);

  var common = {
    loanBalance: input.loanBalance,
    existingOffset: input.existingOffset,
    repayment: repayment,
    interestRate: input.interestRate,
    investmentReturn: input.investmentReturn,
    taxRate: taxRate,
    maxMonths: maxMonths,
    postPayoffMode: input.postPayoffMode,
    monthlyContribution: isLumpSum ? 0 : monthlyExtra,
  };

  var initialOffset = isLumpSum ? lumpSum : 0;
  var initialInvestment = isLumpSum ? lumpSum : 0;

  var baselineSlice = simulateLoan(Object.assign({}, common, { mode: 'baseline' }));

  var offsetRun = simulateLoan(
    Object.assign({}, common, { mode: 'offset', initialOffset: initialOffset }),
  );

  var investRun = simulateLoan(
    Object.assign({}, common, { mode: 'invest', initialInvestment: initialInvestment }),
  );

  var recycleRun = simulateLoan(
    Object.assign({}, common, { mode: 'recycle', initialInvestment: initialInvestment }),
  );

  function enrichMonths(scenarioMonths, scenarioId) {
    return scenarioMonths.map(function (month, index) {
      var cumulativeInterestSaved = 0;
      if (scenarioId === 'offset') {
        for (var i = 0; i <= index; i += 1) {
          cumulativeInterestSaved +=
            baselineSlice.months[i].interest - scenarioMonths[i].interest;
        }
      }
      var baselineMonth = baselineSlice.months[index];
      var baselinePos = baselineMonth ? baselineMonth.netWealth : 0;
      var economicPosition = roundMoney(month.netWealth + cumulativeInterestSaved);
      return Object.assign({}, month, {
        economicPosition: economicPosition,
        benefitVsBaseline: roundMoney(economicPosition - baselinePos),
      });
    });
  }

  function buildMetrics(scenario, label) {
    var interestSaved = baselineSlice.totalInterest - scenario.totalInterest;
    var basePayoff = baselineSlice.payoffMonth || maxMonths;
    var scenarioPayoff = scenario.payoffMonth || maxMonths;
    var monthsSaved = Math.max(0, basePayoff - scenarioPayoff);
    var enrichedMonths = enrichMonths(scenario.months, label);
    var last = enrichedMonths[enrichedMonths.length - 1];
    var economicPosition = last ? last.economicPosition : 0;

    return {
      id: label,
      label: SCENARIO_LABELS[label],
      totalInterest: scenario.totalInterest,
      interestSaved: interestSaved,
      payoffMonth: scenario.payoffMonth,
      monthsSaved: monthsSaved,
      netWealthAtEnd: scenario.netWealthAtEnd,
      economicPosition: economicPosition,
      netWealthVsBaseline: roundMoney(economicPosition - baselineSlice.netWealthAtEnd),
      months: enrichedMonths,
    };
  }

  return {
    repayment: roundMoney(repayment),
    termMonths: termMonths,
    horizonMonths: maxMonths,
    baselinePayoffMonth: baselinePayoff,
    baseline: {
      totalInterest: baselineSlice.totalInterest,
      payoffMonth: baselineSlice.payoffMonth,
      netWealthAtEnd: baselineSlice.netWealthAtEnd,
      months: baselineSlice.months.map(function (month) {
        return Object.assign({}, month, {
          economicPosition: month.netWealth,
          benefitVsBaseline: 0,
        });
      }),
    },
    scenarios: [
      buildMetrics(offsetRun, 'offset'),
      buildMetrics(investRun, 'invest'),
      buildMetrics(recycleRun, 'recycle'),
    ],
    calculatorMode: input.calculatorMode,
    extraAmount: isLumpSum ? lumpSum : monthlyExtra,
  };
}

function formatMonths(months) {
  if (months == null || months <= 0) return '—';
  var years = Math.floor(months / 12);
  var rem = months % 12;
  if (years === 0) return rem + ' mo';
  if (rem === 0) return years + ' yr';
  return years + ' yr ' + rem + ' mo';
}
