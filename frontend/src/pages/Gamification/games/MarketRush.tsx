
import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowLeft,
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Coins,
  RotateCcw,
  ShoppingCart,
  Trophy,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';

type Stock = {
  symbol: string;
  name: string;
  price: number;
  change: number;
};

type Position = {
  quantity: number;
  averagePrice: number;
};

const STARTING_CASH = 100000;
const ROUND_TIME = 60;

const INITIAL_STOCKS: Stock[] = [
  { symbol: 'TCS', name: 'Tata Consultancy', price: 3250, change: 0 },
  { symbol: 'RELIANCE', name: 'Reliance Industries', price: 1450, change: 0 },
  { symbol: 'INFY', name: 'Infosys', price: 1680, change: 0 },
];

const money = (value: number) =>
  '₹' + value.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });

export default function MarketRush() {
  const [stocks, setStocks] = useState(INITIAL_STOCKS);
  const [priceHistory, setPriceHistory] = useState([
  { time: 'Start', price: 3250 },
]);
  const [selected, setSelected] = useState('TCS');
  const [cash, setCash] = useState(STARTING_CASH);
  const [positions, setPositions] = useState<Record<string, Position>>({});
  const [timeLeft, setTimeLeft] = useState(ROUND_TIME);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [transactions, setTransactions] = useState<
    { type: 'BUY' | 'SELL'; symbol: string; price: number; time: string }[]
  >([]);

  const activeStock = stocks.find(s => s.symbol === selected)!;
  const currentPosition = positions[selected] ?? {
    quantity: 0,
    averagePrice: 0,
  };

  const portfolioValue = useMemo(
    () =>
      stocks.reduce(
        (total, stock) =>
          total +
          (positions[stock.symbol]?.quantity ?? 0) * stock.price,
        0
      ),
    [stocks, positions]
  );

  const totalValue = cash + portfolioValue;
  const profit = totalValue - STARTING_CASH;
  const profitPercent = (profit / STARTING_CASH) * 100;

  const xpEarned = Math.max(
    0,
    Math.min(100, 20 + Math.floor(profit / 1000) * 5)
  );

  // Simulated market movement
  useEffect(() => {
    if (!playing) return;

    const interval = window.setInterval(() => {
      setStocks(previous => {
  const updated = previous.map(stock => {
    const movement = (Math.random() - 0.47) * 0.018;
    const newPrice = Math.max(10, stock.price * (1 + movement));

    return {
      ...stock,
      price: newPrice,
      change: ((newPrice - stock.price) / stock.price) * 100,
    };
  });

  const tcs = updated.find(stock => stock.symbol === 'TCS');

  if (tcs) {
    setPriceHistory(history => [
      ...history,
      {
        time: new Date().toLocaleTimeString(),
        price: Number(tcs.price.toFixed(2)),
      },
    ].slice(-30));
  }

  return updated;
});
    }, 1500);

    return () => window.clearInterval(interval);
  }, [playing]);

  // Round countdown
  useEffect(() => {
    if (!playing) return;

    const interval = window.setInterval(() => {
      setTimeLeft(previous => {
        if (previous <= 1) {
          setPlaying(false);
          return 0;
        }
        return previous - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [playing]);

  const buyStock = () => {
    if (!playing || cash < activeStock.price) return;

    const price = activeStock.price;

    setCash(previous => previous - price);

    setPositions(previous => {
      const old = previous[selected] ?? {
        quantity: 0,
        averagePrice: 0,
      };

      const quantity = old.quantity + 1;
      const averagePrice =
        (old.averagePrice * old.quantity + price) / quantity;

      return {
        ...previous,
        [selected]: { quantity, averagePrice },
      };
    });

    setTransactions(previous => [
      {
        type: 'BUY',
        symbol: selected,
        price,
        time: new Date().toLocaleTimeString(),
      },
      ...previous,
    ]);
  };

  const sellStock = () => {
    if (!playing || currentPosition.quantity <= 0) return;

    const price = activeStock.price;

    setCash(previous => previous + price);

    setPositions(previous => ({
      ...previous,
      [selected]: {
        ...previous[selected],
        quantity: previous[selected].quantity - 1,
      },
    }));

    setTransactions(previous => [
      {
        type: 'SELL',
        symbol: selected,
        price,
        time: new Date().toLocaleTimeString(),
      },
      ...previous,
    ]);
  };

  const startGame = () => {
    setStocks(INITIAL_STOCKS);
    setPriceHistory([{ time: 'Start', price: 3250 }]);
    setCash(STARTING_CASH);
    setPositions({});
    setTransactions([]);
    setTimeLeft(ROUND_TIME);
    setStarted(true);
    setPlaying(true);
  };

  const gameOver = started && !playing && timeLeft === 0;

  return (
    <div style={{
      background: '#11130f',
      color: '#f5f0e6',
      borderRadius: 22,
      padding: 'clamp(16px, 3vw, 30px)',
      border: '1px solid #35372d',
      fontFamily: 'inherit',
    }}>
      {/* Game heading */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 16,
        marginBottom: 28,
      }}>
        <div>
          <div style={{
            color: '#d9a84e',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 2,
            marginBottom: 8,
          }}>
            FINQUEST ARCADE / GAME 01
          </div>
          <h2 style={{
            fontSize: 'clamp(25px, 4vw, 34px)',
            margin: 0,
            color: '#fff6e7',
          }}>
            <span style={{ color: '#e4ad4e' }}>Market</span> Rush
          </h2>
          <p style={{ color: '#999b90', fontSize: 13, marginTop: 8 }}>
            Trade smart. Beat the clock. Build your virtual wealth.
          </p>
        </div>

        <div style={{
          background: '#29251c',
          border: '1px solid #68502b',
          borderRadius: 14,
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}>
          <Clock color="#e4ad4e" size={20} />
          <div>
            <div style={{ fontSize: 10, color: '#aaa18e' }}>TIME LEFT</div>
            <strong style={{
              fontSize: 22,
              color: timeLeft <= 10 && playing ? '#ff7777' : '#f5c66e',
              fontVariantNumeric: 'tabular-nums',
            }}>
              00:{String(timeLeft).padStart(2, '0')}
            </strong>
          </div>
        </div>
      </div>

      {/* Portfolio stats */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
        gap: 12,
        marginBottom: 22,
      }}>
        {[
          { label: 'Available cash', value: money(cash), icon: <Wallet size={18} /> },
          { label: 'Portfolio value', value: money(portfolioValue), icon: <TrendingUp size={18} /> },
          { label: 'Total value', value: money(totalValue), icon: <Coins size={18} /> },
          { label: 'Profit / Loss', value: `${profit >= 0 ? '+' : ''}${money(profit)}`, icon: profit >= 0 ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} /> },
        ].map((item, index) => (
          <div key={index} style={{
            background: '#1c1e18',
            border: '1px solid #34372d',
            borderRadius: 14,
            padding: 16,
          }}>
            <div style={{
              color: '#d8a64b',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 12,
            }}>
              {item.icon}
              <span style={{ fontSize: 11, color: '#aaa99c' }}>{item.label}</span>
            </div>
            <strong style={{
              fontSize: 'clamp(16px, 2vw, 20px)',
              color: index === 3
                ? profit >= 0 ? '#83d69a' : '#ff8585'
                : '#f6f0e5',
              fontVariantNumeric: 'tabular-nums',
            }}>
              {item.value}
            </strong>
          </div>
        ))}
      </div>
{/* LIVE STOCK CHART */}
<div style={{
  background: '#1b1e18',
  border: '1px solid #36392e',
  borderRadius: 16,
  padding: 18,
  marginBottom: 18,
}}>
  <div style={{
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  }}>
    <div>
      <div style={{ color: '#aaa99c', fontSize: 11 }}>
        LIVE PRICE MOVEMENT
      </div>
      <h3 style={{ margin: '6px 0 0', color: '#f5f0e6' }}>
        TCS Market Chart
      </h3>
    </div>
    <span style={{
      background: '#283b2c',
      color: '#83d69a',
      padding: '6px 10px',
      borderRadius: 20,
      fontSize: 11,
    }}>
      ● LIVE SIMULATION
    </span>
  </div>

  <div style={{ width: '100%', height: 250 }}>
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={priceHistory}>
        <defs>
          <linearGradient id="marketGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e4ad4e" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#e4ad4e" stopOpacity={0} />
          </linearGradient>
        </defs>

        <CartesianGrid stroke="#35372e" strokeDasharray="4 4" />
        <XAxis
          dataKey="time"
          tick={{ fill: '#85877c', fontSize: 10 }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          domain={['auto', 'auto']}
          tick={{ fill: '#85877c', fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          width={65}
        />
        <Tooltip
          contentStyle={{
            background: '#25271f',
            border: '1px solid #66502d',
            borderRadius: 10,
            color: '#fff',
          }}
          formatter={(value) => [`₹${Number(value).toFixed(2)}`, 'Price']}
        />
        <Area
          type="monotone"
          dataKey="price"
          stroke="#e4ad4e"
          strokeWidth={2.5}
          fill="url(#marketGradient)"
          isAnimationActive={true}
        />
      </AreaChart>
    </ResponsiveContainer>
  </div>
</div>
      {/* Market area */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))',
        gap: 18,
      }}>
        <div style={{
          background: '#1b1e18',
          border: '1px solid #36392e',
          borderRadius: 16,
          padding: 18,
        }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>
            <TrendingUp size={17} color="#e4ad4e" style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Live Market
          </h3>

          {stocks.map(stock => {
            const isSelected = selected === stock.symbol;

            return (
              <button
                key={stock.symbol}
                onClick={() => setSelected(stock.symbol)}
                disabled={!playing}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: 14,
                  marginBottom: 9,
                  borderRadius: 12,
                  cursor: playing ? 'pointer' : 'default',
                  background: isSelected ? '#342d1e' : '#24271f',
                  border: `1px solid ${isSelected ? '#b58a43' : '#383b31'}`,
                  color: '#f5f0e6',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  opacity: playing ? 1 : 0.8,
                }}
              >
                <div>
                  <strong style={{ fontSize: 14 }}>{stock.symbol}</strong>
                  <div style={{ fontSize: 11, color: '#a5a596', marginTop: 4 }}>
                    {stock.name}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong style={{ fontSize: 14 }}>{money(stock.price)}</strong>
                  <div style={{
                    fontSize: 11,
                    marginTop: 4,
                    color: stock.change >= 0 ? '#81d59a' : '#ff8585',
                  }}>
                    {stock.change >= 0 ? '+' : ''}{stock.change.toFixed(2)}%
                  </div>
                </div>
              </button>
            );
          })}

          <div style={{
            marginTop: 18,
            background: '#24271f',
            padding: 16,
            borderRadius: 12,
          }}>
            <div style={{ fontSize: 11, color: '#a5a596', marginBottom: 7 }}>
              SELECTED STOCK
            </div>
            <h3 style={{ margin: 0, fontSize: 20 }}>{activeStock.name}</h3>
            <div style={{
              fontSize: 25,
              fontWeight: 800,
              color: '#f1c16b',
              marginTop: 8,
            }}>
              {money(activeStock.price)}
            </div>
            <div style={{ fontSize: 12, color: '#a5a596', marginTop: 5 }}>
              You own {currentPosition.quantity} shares
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              <button
                onClick={buyStock}
                disabled={!playing || cash < activeStock.price}
                style={{
                  flex: 1,
                  padding: '13px 8px',
                  border: 0,
                  borderRadius: 10,
                  background: playing && cash >= activeStock.price ? '#39845b' : '#485247',
                  color: '#fff',
                  fontWeight: 800,
                  cursor: playing && cash >= activeStock.price ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <ShoppingCart size={16} /> BUY
              </button>
              <button
                onClick={sellStock}
                disabled={!playing || currentPosition.quantity <= 0}
                style={{
                  flex: 1,
                  padding: '13px 8px',
                  border: 0,
                  borderRadius: 10,
                  background: playing && currentPosition.quantity > 0 ? '#a64d42' : '#574441',
                  color: '#fff',
                  fontWeight: 800,
                  cursor: playing && currentPosition.quantity > 0 ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <TrendingUp size={16} /> SELL
              </button>
            </div>
          </div>
        </div>

        {/* Trading activity */}
        <div style={{
          background: '#1b1e18',
          border: '1px solid #36392e',
          borderRadius: 16,
          padding: 18,
        }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>
            <Zap size={17} color="#e4ad4e" style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Trading Activity
          </h3>

          {transactions.length === 0 ? (
            <div style={{
              minHeight: 190,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              textAlign: 'center',
              color: '#85877c',
              gap: 10,
            }}>
              <TrendingUp size={34} color="#a17b3c" />
              <strong style={{ color: '#d9d1c0' }}>No trades yet</strong>
              <span style={{ fontSize: 12 }}>
                Start the round and make your first trade.
              </span>
            </div>
          ) : (
            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
              {transactions.map((transaction, index) => (
                <div key={index} style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  padding: '13px 0',
                  borderBottom: '1px solid #35372e',
                }}>
                  <div>
                    <strong style={{
                      color: transaction.type === 'BUY' ? '#80d49a' : '#ff9292',
                      fontSize: 12,
                    }}>
                      {transaction.type}
                    </strong>
                    <div style={{ fontSize: 13, marginTop: 4 }}>
                      {transaction.symbol}
                    </div>
                    <div style={{ color: '#85877c', fontSize: 10, marginTop: 3 }}>
                      {transaction.time}
                    </div>
                  </div>
                  <strong style={{ fontSize: 13 }}>
                    {money(transaction.price)}
                  </strong>
                </div>
              ))}
            </div>
          )}

          <div style={{
            background: '#29251c',
            border: '1px solid #57462b',
            borderRadius: 12,
            padding: 14,
            marginTop: 18,
          }}>
            <div style={{ color: '#e4ad4e', fontWeight: 800, fontSize: 12 }}>
              TRADING TIP
            </div>
            <p style={{
              fontSize: 12,
              lineHeight: 1.6,
              color: '#c6bca8',
              marginBottom: 0,
            }}>
              Buying shares uses your cash. Selling shares converts them back
              into cash. Your final portfolio value decides your result!
            </p>
          </div>
        </div>
      </div>

      {/* Start / end game */}
      <div style={{
        marginTop: 20,
        padding: 20,
        borderRadius: 15,
        border: '1px solid #66502d',
        background: 'linear-gradient(110deg, #30291d, #211f19)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 15,
      }}>
        <div>
          <strong style={{ fontSize: 15, color: '#f4d49a' }}>
            {!started
              ? 'Ready to enter the market?'
              : playing
                ? 'Market is open! Make your moves.'
                : 'Trading round completed!'}
          </strong>
          <p style={{ color: '#b8ad99', fontSize: 12, margin: '6px 0 0' }}>
            {!started
              ? 'You have ₹1,00,000 virtual cash and 60 seconds.'
              : playing
                ? 'Watch the prices and manage your portfolio.'
                : `Your final result: ${profit >= 0 ? '+' : ''}${money(profit)}`}
          </p>
        </div>

        {!playing && (
          <button
            onClick={startGame}
            style={{
              border: 0,
              borderRadius: 10,
              padding: '13px 20px',
              background: '#e4ad4e',
              color: '#211b11',
              fontWeight: 900,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
            }}
          >
            {gameOver ? <RotateCcw size={17} /> : <Zap size={17} />}
            {gameOver ? 'PLAY AGAIN' : 'START GAME'}
          </button>
        )}
      </div>

      {gameOver && (
        <div style={{
          marginTop: 18,
          padding: 22,
          borderRadius: 15,
          textAlign: 'center',
          background: '#20241c',
          border: '1px solid #8a6938',
        }}>
          <Trophy size={36} color="#e4ad4e" />
          <h3 style={{ color: '#f5d49b', marginBottom: 8 }}>
            Your Market Rush Result
          </h3>
          <div style={{
            fontSize: 27,
            fontWeight: 900,
            color: profit >= 0 ? '#82d79a' : '#ff8989',
          }}>
            {profit >= 0 ? '+' : ''}{money(profit)}
          </div>
          <p style={{ color: '#aaa99c', fontSize: 13 }}>
            {profitPercent.toFixed(2)}% return on your virtual capital
          </p>
          <div style={{ color: '#e4ad4e', fontWeight: 800, marginTop: 12 }}>
            +{xpEarned} potential XP
          </div>
          <p style={{ color: '#85877c', fontSize: 11 }}>
            XP is displayed as a game result only. It is not yet saved to your account.
          </p>
        </div>
      )}
    </div>
  );
}
