import React, { useState, useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';

/*
 * Static dividend lookup table.  The yields here are expressed as
 * percentages (not decimals).  For example, a yield of 3.5 means
 * 3.5% annually.  The frequency represents the number of dividend
 * payments per year.  Most U.S. equities pay quarterly, so freq = 4.
 * These numbers are for illustrative purposes only and should not be
 * used as actual investment guidance.
 */
const DIVIDEND_LOOKUP = {
  AAPL: { yield: 0.6, freq: 4 },
  MSFT: { yield: 1.0, freq: 4 },
  KO: { yield: 3.0, freq: 4 },
  PEP: { yield: 2.8, freq: 4 },
  JNJ: { yield: 2.6, freq: 4 },
  PG: { yield: 2.4, freq: 4 },
  XOM: { yield: 3.5, freq: 4 },
  CVX: { yield: 3.6, freq: 4 },
  VYM: { yield: 3.0, freq: 4 },
  HDV: { yield: 3.4, freq: 4 },
  SCHD: { yield: 3.5, freq: 4 },
  SPYD: { yield: 4.0, freq: 4 }
};

/*
 * Helper to fetch the current price of a stock ticker.  This
 * implementation is identical to the one used in the Portfolio
 * Projection tool.  See that file for detailed comments on the
 * behaviour of this function.  Prices are fetched from Yahoo and
 * Stooq via an allorigins proxy to avoid CORS issues.
 */
async function fetchCurrentPrice(ticker) {
  if (!ticker) return null;
  const proxyBase = 'https://api.allorigins.win/raw?url=';
  // Try Yahoo quote API first
  try {
    const quoteEndpoint = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(
      ticker
    )}`;
    const quoteRes = await fetch(
      `${proxyBase}${encodeURIComponent(quoteEndpoint)}`
    );
    if (quoteRes.ok) {
      const quoteData = await quoteRes.json();
      const result = quoteData?.quoteResponse?.result?.[0] ?? {};
      const price =
        result.regularMarketPrice ??
        result.regularMarketPreviousClose ??
        null;
      if (typeof price === 'number' && !isNaN(price)) {
        return price;
      }
    }
  } catch {
    // ignore and fall through
  }
  // Fallback to chart API
  try {
    const chartEndpoint = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      ticker
    )}?range=1d&interval=1d`;
    const chartRes = await fetch(
      `${proxyBase}${encodeURIComponent(chartEndpoint)}`
    );
    if (chartRes.ok) {
      const chartData = await chartRes.json();
      const meta = chartData?.chart?.result?.[0]?.meta ?? {};
      const price =
        meta.regularMarketPrice ?? meta.chartPreviousClose ?? null;
      if (typeof price === 'number' && !isNaN(price)) {
        return price;
      }
    }
  } catch {
    // ignore and continue
  }
  // Stooq fallback
  let stooqSymbol = ticker.toLowerCase();
  if (/^[a-z]+$/i.test(stooqSymbol)) {
    stooqSymbol = `${stooqSymbol}.us`;
  } else if (stooqSymbol.endsWith('-usd')) {
    stooqSymbol = stooqSymbol.replace(/-usd$/, '.v');
  }
  try {
    const stooqUrl = `https://stooq.pl/q/l/?s=${encodeURIComponent(
      stooqSymbol
    )}&f=sd2t2ohlcvn&h&e=csv`;
    const stooqRes = await fetch(
      `${proxyBase}${encodeURIComponent(stooqUrl)}`
    );
    if (stooqRes.ok) {
      const csv = await stooqRes.text();
      const lines = csv.trim().split(/\r?\n/);
      if (lines.length > 1) {
        const parts = lines[1].split(',');
        const close = parseFloat(parts[6]);
        if (!isNaN(close)) {
          return close;
        }
      }
    }
  } catch {
    // ignore
  }
  return null;
}

// Generate a unique id for each row
function genId() {
  return `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

export default function App() {
  // Each asset has a ticker, number of shares (string), fetched price,
  // dividend yield percentage (string), payment frequency, loading
  // state for price fetch and an error message.  Empty strings make
  // inputs more user friendly because no 0 appears by default.
  const [assets, setAssets] = useState([
    {
      id: genId(),
      ticker: '',
      shares: '',
      currentPrice: null,
      yieldPct: '',
      freq: 4,
      loading: false,
      error: null
    }
  ]);
  // Projection horizon in years
  const [years, setYears] = useState(5);
  // Dark mode toggle
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    if (darkMode) {
      document.body.classList.add('dark');
    } else {
      document.body.classList.remove('dark');
    }
  }, [darkMode]);

  // Handle ticker changes.  Reset price and error and prefill yield
  // and frequency if known in the lookup table.
  const updateTicker = (id, ticker) => {
    const upper = ticker.toUpperCase();
    setAssets(prev =>
      prev.map(asset => {
        if (asset.id !== id) return asset;
        const lookup = DIVIDEND_LOOKUP[upper];
        return {
          ...asset,
          ticker: ticker,
          currentPrice: null,
          loading: false,
          error: null,
          yieldPct:
            lookup && asset.yieldPct === ''
              ? lookup.yield.toString()
              : asset.yieldPct,
          freq: lookup ? lookup.freq : asset.freq
        };
      })
    );
  };

  // Shares input: store raw string, clamp negatives
  const updateShares = (id, value) => {
    let val = value;
    const num = parseFloat(value);
    if (!isNaN(num) && num < 0) val = '0';
    setAssets(prev =>
      prev.map(asset => (asset.id === id ? { ...asset, shares: val } : asset))
    );
  };

  // Dividend yield input: store raw string, clamp negatives
  const updateYield = (id, value) => {
    let val = value;
    const num = parseFloat(value);
    if (!isNaN(num) && num < 0) val = '0';
    setAssets(prev =>
      prev.map(asset => (asset.id === id ? { ...asset, yieldPct: val } : asset))
    );
  };

  // Payment frequency input: integer between 1 and 12 (allow monthly)
  const updateFreq = (id, value) => {
    const parsed = parseInt(value, 10);
    let freq = parsed;
    if (isNaN(freq) || freq < 1) freq = 1;
    if (freq > 12) freq = 12;
    setAssets(prev =>
      prev.map(asset => (asset.id === id ? { ...asset, freq } : asset))
    );
  };

  const addRow = () => {
    setAssets(prev => [
      ...prev,
      {
        id: genId(),
        ticker: '',
        shares: '',
        currentPrice: null,
        yieldPct: '',
        freq: 4,
        loading: false,
        error: null
      }
    ]);
  };

  const removeRow = id => {
    setAssets(prev => {
      if (prev.length === 1) {
        return [
          {
            id: prev[0].id,
            ticker: '',
            shares: '',
            currentPrice: null,
            yieldPct: '',
            freq: 4,
            loading: false,
            error: null
          }
        ];
      }
      return prev.filter(asset => asset.id !== id);
    });
  };

  // Fetch prices for all tickers
  const fetchAllPrices = async () => {
    setAssets(prev =>
      prev.map(asset =>
        asset.ticker
          ? { ...asset, loading: true, error: null, currentPrice: null }
          : asset
      )
    );
    const results = await Promise.all(
      assets.map(async asset => {
        if (!asset.ticker) return { id: asset.id, price: null, error: null };
        const price = await fetchCurrentPrice(asset.ticker);
        return {
          id: asset.id,
          price,
          error: price == null ? 'Price unavailable' : null
        };
      })
    );
    setAssets(prev =>
      prev.map(asset => {
        const res = results.find(r => r.id === asset.id);
        if (!res || !asset.ticker) return { ...asset, loading: false };
        return {
          ...asset,
          currentPrice: res.price,
          loading: false,
          error: res.error
        };
      })
    );
  };

  // Update projection years.  Clamp between 1 and 50.
  const updateYears = value => {
    const parsed = parseInt(value, 10);
    if (isNaN(parsed)) {
      setYears('');
      return;
    }
    let yrs = parsed;
    if (yrs < 1) yrs = 1;
    if (yrs > 50) yrs = 50;
    setYears(yrs);
  };

  // Compute per-row derived values and portfolio totals.  Shares and yields
  // are parsed from strings; empty or invalid inputs default to zero.
  const rows = assets.map(asset => {
    const price = asset.currentPrice || 0;
    let sh = parseFloat(asset.shares);
    if (isNaN(sh) || sh < 0) sh = 0;
    let yld = parseFloat(asset.yieldPct);
    if (isNaN(yld) || yld < 0) yld = 0;
    const freq = asset.freq || 1;
    const currentValue = sh * price;
    // Calculate shares after full projection horizon using
    // discrete compounding: shares_final = sh * (1 + (yld/100)/freq)^(years*freq)
    const factor = 1 + (yld / 100) / freq;
    const sharesEnd = years
      ? sh * Math.pow(factor, years * freq)
      : sh;
    const finalValue = sharesEnd * price;
    const returnPct = currentValue > 0 ? ((finalValue - currentValue) / currentValue) * 100 : null;
    return {
      ...asset,
      sharesNum: sh,
      yieldNum: yld,
      currentValue,
      finalShares: sharesEnd,
      finalValue,
      returnPct
    };
  });

  // Current total and final total portfolio values
  const currentTotal = rows.reduce((sum, r) => sum + r.currentValue, 0);
  const finalTotal = rows.reduce((sum, r) => sum + r.finalValue, 0);
  const totalReturnPct = currentTotal > 0 ? ((finalTotal - currentTotal) / currentTotal) * 100 : null;

  // Projection per year for charting: for k from 0 to years, compute
  // total portfolio value at end of year k.
  const projection = [];
  for (let k = 0; k <= (years || 0); k++) {
    let total = 0;
    assets.forEach(asset => {
      let sh = parseFloat(asset.shares);
      if (isNaN(sh) || sh < 0) sh = 0;
      let yld = parseFloat(asset.yieldPct);
      if (isNaN(yld) || yld < 0) yld = 0;
      const freq = asset.freq || 1;
      const price = asset.currentPrice || 0;
      const factor = 1 + (yld / 100) / freq;
      const sharesAtYear = sh * Math.pow(factor, k * freq);
      total += sharesAtYear * price;
    });
    projection.push({ year: k, total });
  }

  // Chart data transforms projection into a shape consumable by recharts.
  const chartData = projection.map(row => ({
    name: `Year ${row.year}`,
    Total: parseFloat(row.total.toFixed(2))
  }));

  return (
    <div className="container">
      <header className="mb-6">
        <div className="flex justify-between items-center">
          <h1 className="title">DRIP Portfolio</h1>
          <button onClick={() => setDarkMode(prev => !prev)} className="ml-4" aria-label="Toggle dark mode">
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>
        <p className="text-sm text-gray-600">
          Enter a stock ticker, number of shares, dividend yield (%) and payment frequency.  Once you&apos;re ready, click
          &quot;Fetch Prices&quot; to retrieve the latest data.  The tool will project your portfolio value with dividends reinvested.
        </p>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left column: asset inputs and actions */}
        <div className="card">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-semibold text-lg">Assets</h2>
            <button onClick={addRow} aria-label="Add asset">
              <Plus size={16} className="inline mr-1" /> Add
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Shares</th>
                  <th>Current Price</th>
                  <th>Yield %</th>
                  <th>Freq</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {assets.map(asset => (
                  <tr key={asset.id}>
                    <td>
                      <input
                        type="text"
                        value={asset.ticker}
                        placeholder="e.g. KO"
                        onChange={e => updateTicker(asset.id, e.target.value.trim())}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={asset.shares}
                        onChange={e => updateShares(asset.id, e.target.value)}
                      />
                    </td>
                    <td>
                      {asset.loading ? (
                        <span className="text-gray-400 italic">Loading…</span>
                      ) : asset.error ? (
                        <span className="text-red-500 text-xs">{asset.error}</span>
                      ) : asset.currentPrice != null ? (
                        <span>${asset.currentPrice.toFixed(2)}</span>
                      ) : (
                        <span className="text-gray-400 italic">—</span>
                      )}
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={asset.yieldPct}
                        placeholder="e.g. 3"
                        onChange={e => updateYield(asset.id, e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="1"
                        max="12"
                        step="1"
                        value={asset.freq}
                        onChange={e => updateFreq(asset.id, e.target.value)}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => removeRow(asset.id)}
                        aria-label="Remove asset"
                        style={{ backgroundColor: 'transparent', color: '#ef4444' }}
                      >
                        <X size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Fetch prices and years input */}
          <div className="mt-4 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
            <div>
              <label htmlFor="years-input" className="mr-2">Years:</label>
              <input
                id="years-input"
                type="number"
                min="1"
                max="50"
                value={years}
                onChange={e => updateYears(e.target.value)}
                style={{ width: '80px' }}
              />
            </div>
            <div className="flex justify-end">
              <button onClick={fetchAllPrices} aria-label="Fetch all prices">
                Fetch Prices
              </button>
            </div>
          </div>
        </div>
        {/* Right column: summary and chart */}
        <div className="card">
          <h2 className="font-semibold text-lg mb-2">Summary</h2>
          <div className="mb-4">
            <p>
              <strong>Current Portfolio Value:</strong> ${currentTotal.toFixed(2)}
            </p>
            <p>
              <strong>Projected Value (Year {years}):</strong> ${finalTotal.toFixed(2)}
            </p>
            <p>
              <strong>Total Return %:</strong> <span style={{ color: totalReturnPct != null && totalReturnPct >= 0 ? '#16a34a' : '#dc2626' }}>
                {totalReturnPct != null ? `${totalReturnPct >= 0 ? '+' : ''}${totalReturnPct.toFixed(2)}%` : '—'}
              </span>
            </p>
          </div>
          {chartData.length > 1 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <XAxis dataKey="name" />
                <YAxis tickFormatter={v => `$${v.toLocaleString()}`} />
                <Tooltip formatter={(value) => [`$${parseFloat(value).toLocaleString()}`, 'Total']} />
                <Legend />
                <Line type="monotone" dataKey="Total" stroke="#3b82f6" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-gray-500 italic">Enter data and fetch prices to see the projection.</p>
          )}
        </div>
      </div>
      {/* Breakdown table */}
      <div className="card mt-6">
        <h2 className="font-semibold text-lg mb-2">Breakdown</h2>
        {rows.length === 0 ? (
          <p className="text-gray-500 italic">No assets entered.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Shares</th>
                  <th>Current Price</th>
                  <th>Yield %</th>
                  <th>Freq</th>
                  <th>Current Value</th>
                  <th>Projected Shares</th>
                  <th>Projected Value</th>
                  <th>Return %</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.id}>
                    <td>{row.ticker || '—'}</td>
                    <td>{row.shares}</td>
                    <td>{row.currentPrice != null ? `$${row.currentPrice.toFixed(2)}` : '—'}</td>
                    <td>{row.yieldPct || '—'}</td>
                    <td>{row.freq}</td>
                    <td>{row.currentValue ? `$${row.currentValue.toFixed(2)}` : '—'}</td>
                    <td>{row.finalShares ? row.finalShares.toFixed(4) : '—'}</td>
                    <td>{row.finalValue ? `$${row.finalValue.toFixed(2)}` : '—'}</td>
                    <td>
                      {row.returnPct != null
                        ? `${row.returnPct >= 0 ? '+' : ''}${row.returnPct.toFixed(2)}%`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* Vercel analytics and speed insights */}
      <SpeedInsights />
      <Analytics />
    </div>
  );
}
