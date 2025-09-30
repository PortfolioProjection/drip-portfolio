# DRIP Portfolio

This project implements a minimal **Dividend Reinvestment Plan (DRIP)** simulator for dividend investors.  It allows you to model a portfolio of dividend‑paying stocks, fetch their current prices, and project how reinvesting dividends affects your holdings over time.

## Features

- **Asset Input** – Add multiple stocks with their tickers, share counts, dividend yield (percent), and payment frequency.  Common dividend yields and frequencies are prefilled for popular tickers, but you can override them.
- **Fetch Current Prices** – Retrieve live price data for all entered tickers (no API keys needed) by clicking **Fetch Prices**.
- **Projection** – Specify a projection horizon in years (1–50).  The app simulates reinvesting dividends at each payment and calculates how many shares and the total value you would have at the end of the period.
- **Chart & Summary** – A line chart visualizes your portfolio value from year 0 to the selected horizon.  Summary metrics show current and projected portfolio values and total return percentage.
- **Breakdown Table** – Detailed per‑asset breakdown of your current and projected shares, values, yields and payout frequencies.
- **Dark Mode** – Toggle dark/light mode from the header.
- **Responsive Design** – Tables and charts are wrapped in scrollable containers so they display properly on smaller screens.
- **Analytics** – Integrated with Vercel Analytics and Speed Insights.

## Getting Started

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Start the development server**:

   ```bash
   npm run dev
   ```

   Then open `http://localhost:5173` in your browser.

3. **Build for production**:

   ```bash
   npm run build
   ```

   The static files will be output to the `dist/` directory.

## Notes

- Dividend yields in `DIVIDEND_LOOKUP` are approximate and for demonstration only.  Always verify yields from a reliable source before making investment decisions.
- The simulator assumes a constant share price when reinvesting dividends.  Real markets fluctuate; use this tool for conceptual understanding, not exact predictions.
- If a ticker isn’t recognized in the lookup, you can manually enter its dividend yield and frequency.

## License

This project is licensed under the MIT License.  See the [LICENSE](LICENSE) file for details.