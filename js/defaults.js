/**
 * Defaults and presets for the offset benefit calculator (Australia).
 */

var OFFSET_DEFAULTS = {
  loanBalance: 600000,
  interestRate: 6.0,
  termYears: 25,
  existingOffset: 0,
  investmentReturn: 7.0,
  marginalTaxRate: 30,
  horizonMode: 'payoff',
  horizonMonths: 360,
  postPayoffMode: 'cash',
  lumpSumAmount: 100,
  recurringAmount: 100,
  contributionFrequency: 'monthly',
};

/** Standard Medicare levy rate for Australian residents (2024–25). */
var MEDICARE_LEVY_RATE = 2;

var TAX_PRESETS = [
  { label: '16% + 2% Medicare (approx. $18k–$45k)', incomeTax: 16 },
  { label: '30% + 2% Medicare (approx. $45k–$120k)', incomeTax: 30 },
  { label: '37% + 2% Medicare (approx. $120k–$180k)', incomeTax: 37 },
  { label: '45% + 2% Medicare ($180k+)', incomeTax: 45 },
  { label: 'Custom marginal rate', incomeTax: null },
];

var LUMP_AMOUNT_PRESETS = [1, 100, 1000, 10000];
var RECURRING_AMOUNT_PRESETS = [1, 100, 1000];

var CONTRIBUTION_FREQUENCIES = {
  weekly: { label: 'Weekly', each: 'each week' },
  monthly: { label: 'Monthly', each: 'each month' },
  quarterly: { label: 'Quarterly', each: 'each quarter' },
  yearly: { label: 'Yearly', each: 'each year' },
};

var SCENARIO_LABELS = {
  offset: 'Extra in offset',
  invest: 'Save / invest (taxed)',
};

var POST_PAYOFF_OPTIONS = {
  cash: 'Hold as cash (no return)',
  invest: 'Continue investing (same return & tax rules)',
  offset: 'Keep in offset-style savings (same as invest path)',
};
