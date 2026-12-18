export const TICKERS = [
  "AAPL", "MSFT", "NVDA", "AMZN", "GOOG", "META", "TSLA", "BRK", "JPM", "V", "MA", "UNH", "XOM",
  "LLY", "AVGO", "HD", "PG", "COST", "MRK", "ABBV", "WMT", "NFLX", "AMD", "CRM",
];

export const COMPANIES = ["Apple", "Microsoft", "Nvidia", "Amazon", "Alphabet", "Meta", "Tesla", "Berkshire"];

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  open: boolean;
}

export type QuoteKey = "name" | "price" | "change";

export function quoteRows(count: number): Quote[] {
  return Array.from({ length: count }, (_, id) => ({
    price: ((id * 97 + 500) % 997) / 10 + 10,
    change: ((id * 53 + 133) % 200) / 10 - 10,
    symbol: id < TICKERS.length ? TICKERS[id] : `${TICKERS[id % TICKERS.length]}-${id}`,
    name: `${COMPANIES[id % COMPANIES.length]} ${100 + (id % 900)}`,
    open: id % 3 !== 0,
  }));
}

export function sortQuotes(rows: Quote[], key: QuoteKey, descending: boolean): Quote[] {
  const dir = (order: number) => (descending ? -order : order);
  const tie = (a: Quote, b: Quote) => (a.symbol < b.symbol ? -1 : a.symbol > b.symbol ? 1 : 0);
  return [...rows].sort((a, b) => {
    const order = key === "name" ? (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) : key === "price" ? a.price - b.price : a.change - b.change;
    return dir(order) || tie(a, b);
  });
}
