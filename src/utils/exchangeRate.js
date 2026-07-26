// Exchange Rate Utility for USD -> INR Conversion

const STORAGE_KEY = 'shiptrack_exchange_rate';
const DEFAULT_RATE = 83.5;

export async function fetchExchangeRate() {
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!response.ok) throw new Error('Failed to fetch exchange rate');
    
    const data = await response.json();
    const rate = data.rates?.INR;
    
    if (rate) {
      // Save to localStorage as the fetched rate
      localStorage.setItem(`${STORAGE_KEY}_live`, rate.toString());
      localStorage.setItem(`${STORAGE_KEY}_last_fetched`, Date.now().toString());
      return rate;
    }
  } catch (error) {
    console.warn('Could not fetch live exchange rate, using stored rate or fallback.', error);
  }
  return getExchangeRate();
}

export function getExchangeRate() {
  // Check if there is a manual rate override
  const manualRate = localStorage.getItem(`${STORAGE_KEY}_manual`);
  if (manualRate) {
    return parseFloat(manualRate);
  }

  // Check if there is a live rate saved
  const liveRate = localStorage.getItem(`${STORAGE_KEY}_live`);
  if (liveRate) {
    return parseFloat(liveRate);
  }

  // Fallback to default
  return DEFAULT_RATE;
}

export function getRateType() {
  if (localStorage.getItem(`${STORAGE_KEY}_manual`)) {
    return 'manual';
  }
  if (localStorage.getItem(`${STORAGE_KEY}_live`)) {
    return 'live';
  }
  return 'default';
}

export function setManualExchangeRate(rate) {
  if (!rate || isNaN(rate) || rate <= 0) {
    localStorage.removeItem(`${STORAGE_KEY}_manual`);
  } else {
    localStorage.setItem(`${STORAGE_KEY}_manual`, rate.toString());
  }
  // Dispatch custom event to notify React components of changes
  window.dispatchEvent(new Event('exchange-rate-changed'));
}

export function formatUSD(amount) {
  if (amount === undefined || amount === null || isNaN(amount)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatINR(amountInUSD, rate) {
  if (amountInUSD === undefined || amountInUSD === null || isNaN(amountInUSD)) return '₹0.00';
  const conversionRate = rate || getExchangeRate();
  const amountInINR = amountInUSD * conversionRate;
  
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(amountInINR);
}

export function formatDualCurrency(amountInUSD, rate) {
  const usd = formatUSD(amountInUSD);
  const inr = formatINR(amountInUSD, rate);
  return `${usd} (${inr})`;
}
