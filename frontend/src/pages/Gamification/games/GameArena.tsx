
import { useState } from 'react';
import {
  ArrowLeft,
  Brain,
  Wallet,
  PieChart,
  TrendingUp,
  Gamepad2,
  Trophy,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Zap,
} from 'lucide-react';
import MarketRush from './MarketRush';

const gold = '#e4ad4e';
const panel = '#1b1e18';
const muted = '#aaa99c';

const games = [
  {
    id: 'market',
    number: '01',
    title: 'Market Rush',
    description: 'Trade virtual stocks before time runs out.',
    category: 'STOCK TRADING',
    icon: TrendingUp,
    color: '#e4ad4e',
  },
  {
    id: 'finance',
    number: '02',
    title: 'Finance Frenzy',
    description: 'Test your financial knowledge against the clock.',
    category: 'FINANCIAL QUIZ',
    icon: Brain,
    color: '#9e91ed',
  },
  {
    id: 'budget',
    number: '03',
    title: 'Budget Battle',
    description: 'Manage your salary and survive the month.',
    category: 'MONEY MANAGEMENT',
    icon: Wallet,
    color: '#70c99a',
  },
  {
    id: 'portfolio',
    number: '04',
    title: 'Portfolio Builder',
    description: 'Create an investment portfolio with virtual money.',
    category: 'INVESTMENT STRATEGY',
    icon: PieChart,
    color: '#66b9dc',
  },
  {
    id: 'bull',
    number: '05',
    title: 'Bull vs Bear',
    description: 'Predict the next move of the simulated market.',
    category: 'MARKET PREDICTION',
    icon: Zap,
    color: '#ef927b',
  },
];

const questions = [
  {
    q: 'What does diversification mean?',
    options: [
      'Investing all money in one stock',
      'Spreading investments across assets',
      'Keeping all money in cash',
      'Buying only expensive stocks',
    ],
    answer: 1,
    explanation: 'Diversification spreads risk across different investments.',
  },
  {
    q: 'What is an emergency fund?',
    options: [
      'Money for shopping',
      'Money kept for unexpected expenses',
      'Money invested only in stocks',
      'A loan from a bank',
    ],
    answer: 1,
    explanation: 'An emergency fund helps handle unexpected financial needs.',
  },
  {
    q: 'What does inflation do?',
    options: [
      'Increases purchasing power',
      'Reduces the general price level',
      'Reduces purchasing power over time',
      'Makes all investments risk-free',
    ],
    answer: 2,
    explanation: 'Inflation means prices rise, reducing what money can buy.',
  },
  {
    q: 'What is a mutual fund?',
    options: [
      'A pool of money invested in assets',
      'A type of bank account',
      'A personal loan',
      'A fixed monthly salary',
    ],
    answer: 0,
    explanation: 'A mutual fund pools money from investors and invests it.',
  },
  {
    q: 'What is the main purpose of a budget?',
    options: [
      'To increase expenses',
      'To track and plan income and spending',
      'To avoid saving money',
      'To guarantee stock profits',
    ],
    answer: 1,
    explanation: 'A budget helps plan spending, saving and financial goals.',
  },
  {
    q: 'Which is generally considered a lower-risk investment?',
    options: [
      'A speculative penny stock',
      'A highly volatile cryptocurrency',
      'A government bond',
      'An unregulated investment scheme',
    ],
    answer: 2,
    explanation: 'Government bonds are generally lower risk than speculative assets.',
  },
];

const money = (n: number) =>
  '₹' + n.toLocaleString('en-IN');

function GameHeader({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
}) {
  return (
    <div style={{ marginBottom: 22 }}>
      <button onClick={onBack} style={backButton}>
        <ArrowLeft size={16} /> Back to Game Arena
      </button>
      <div style={{ color: gold, fontSize: 11, letterSpacing: 2, fontWeight: 800, marginTop: 20 }}>
        FINQUEST ARCADE
      </div>
      <h2 style={{ fontSize: 30, margin: '7px 0', color: '#fff6e7' }}>{title}</h2>
      <p style={{ color: muted, fontSize: 13, margin: 0 }}>{subtitle}</p>
    </div>
  );
}

const backButton: React.CSSProperties = {
  background: '#29251c',
  border: '1px solid #68502b',
  color: '#f5d49b',
  padding: '9px 13px',
  borderRadius: 9,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 7,
  cursor: 'pointer',
};

const actionButton: React.CSSProperties = {
  background: gold,
  color: '#211b11',
  border: 0,
  borderRadius: 10,
  padding: '12px 20px',
  fontWeight: 900,
  cursor: 'pointer',
};

function Result({
  score,
  label,
  onRestart,
}: {
  score: number;
  label: string;
  onRestart: () => void;
}) {
  return (
    <div style={gamePanel}>
      <Trophy size={42} color={gold} />
      <h2 style={{ color: '#fff0d1' }}>Challenge Complete!</h2>
      <div style={{ fontSize: 36, color: gold, fontWeight: 900 }}>{score}</div>
      <p style={{ color: muted }}>{label}</p>
      <button style={actionButton} onClick={onRestart}>
        <RotateCcw size={15} style={{ verticalAlign: 'middle', marginRight: 7 }} />
        PLAY AGAIN
      </button>
    </div>
  );
}

const gamePanel: React.CSSProperties = {
  background: panel,
  border: '1px solid #36392e',
  borderRadius: 16,
  padding: 24,
  color: '#f5f0e6',
};

function FinanceFrenzy({ onBack }: { onBack: () => void }) {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  const question = questions[index];

  const choose = (option: number) => {
    if (selected !== null) return;
    setSelected(option);
    if (option === question.answer) setScore(s => s + 100);
    setShowExplanation(true);
  };

  const next = () => {
    if (index === questions.length - 1) {
      setFinished(true);
    } else {
      setIndex(i => i + 1);
      setSelected(null);
      setShowExplanation(false);
    }
  };

  const restart = () => {
    setIndex(0);
    setScore(0);
    setSelected(null);
    setFinished(false);
    setShowExplanation(false);
  };

  return (
    <>
      <GameHeader title="Finance Frenzy" subtitle="Six questions. One challenge. How financially smart are you?" onBack={onBack} />
      {finished ? (
        <Result score={score} label={`You answered ${score / 100} out of ${questions.length} questions correctly.`} onRestart={restart} />
      ) : (
        <div style={gamePanel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: muted, fontSize: 12 }}>
            <span>QUESTION {index + 1} / {questions.length}</span>
            <strong style={{ color: gold }}>{score} POINTS</strong>
          </div>
          <div style={{ height: 6, background: '#34372d', borderRadius: 9, margin: '12px 0 24px' }}>
            <div style={{ height: 6, width: `${((index + 1) / questions.length) * 100}%`, background: gold, borderRadius: 9 }} />
          </div>
          <h3 style={{ fontSize: 21, lineHeight: 1.5 }}>{question.q}</h3>
          <div style={{ display: 'grid', gap: 11, marginTop: 20 }}>
            {question.options.map((option, i) => {
              const correct = selected !== null && i === question.answer;
              const wrong = selected === i && selected !== question.answer;
              return (
                <button
                  key={option}
                  onClick={() => choose(i)}
                  style={{
                    padding: 15,
                    textAlign: 'left',
                    borderRadius: 10,
                    border: `1px solid ${correct ? '#4b9d69' : wrong ? '#b65d53' : '#414438'}`,
                    background: correct ? '#203b2a' : wrong ? '#412522' : '#252820',
                    color: '#f5f0e6',
                    cursor: selected === null ? 'pointer' : 'default',
                  }}
                >
                  {String.fromCharCode(65 + i)}. {option}
                  {correct && <CheckCircle2 size={17} style={{ float: 'right' }} />}
                  {wrong && <XCircle size={17} style={{ float: 'right' }} />}
                </button>
              );
            })}
          </div>
          {showExplanation && (
            <div style={{ marginTop: 18, padding: 14, background: '#29251c', borderRadius: 10 }}>
              <strong style={{ color: gold }}>Learning point</strong>
              <p style={{ color: '#d2c8b6', fontSize: 13 }}>{question.explanation}</p>
              <button style={actionButton} onClick={next}>
                {index === questions.length - 1 ? 'SEE RESULT' : 'NEXT QUESTION'}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function BudgetBattle({ onBack }: { onBack: () => void }) {
  const [step, setStep] = useState(0);
  const [savings, setSavings] = useState(0);
  const [spent, setSpent] = useState(0);
  const [finished, setFinished] = useState(false);

  const salary = 40000;
  const expenses = [
    { name: 'Rent and utilities', amount: 12000 },
    { name: 'Food and groceries', amount: 7000 },
    { name: 'Transport', amount: 3000 },
    { name: 'Entertainment', amount: 3000 },
    { name: 'Shopping', amount: 4000 },
  ];

  const total = expenses.reduce((sum, item) => sum + item.amount, 0);
  const remaining = salary - total - spent - savings;

  const restart = () => {
    setStep(0);
    setSavings(0);
    setSpent(0);
    setFinished(false);
  };

  return (
    <>
      <GameHeader title="Budget Battle" subtitle="You have one monthly salary. Make every rupee count." onBack={onBack} />
      {finished ? (
        <Result score={Math.max(0, savings - spent)} label={`You saved ${money(savings)} and made ${money(spent)} in extra spending decisions.`} onRestart={restart} />
      ) : (
        <div style={gamePanel}>
          <div style={{ color: muted, fontSize: 12 }}>MONTHLY TAKE-HOME SALARY</div>
          <div style={{ color: gold, fontSize: 32, fontWeight: 900 }}>{money(salary)}</div>
          <div style={{ display: 'flex', gap: 10, margin: '20px 0', flexWrap: 'wrap' }}>
            <Stat label="Remaining" value={money(remaining)} />
            <Stat label="Savings" value={money(savings)} />
            <Stat label="Extra spending" value={money(spent)} />
          </div>
          <h3>Monthly essentials</h3>
          {expenses.map(item => (
            <div key={item.name} style={listRow}>
              <span>{item.name}</span><strong>{money(item.amount)}</strong>
            </div>
          ))}
          <div style={{ ...listRow, borderTop: '1px solid #555', color: gold }}>
            <strong>Essential expenses</strong><strong>{money(total)}</strong>
          </div>
          <div style={{ marginTop: 22, padding: 16, background: '#29251c', borderRadius: 12 }}>
            <strong>Decision {step + 1}: {step === 0 ? 'Unexpected expense!' : 'You received a bonus!'}</strong>
            <p style={{ color: muted, fontSize: 13 }}>
              {step === 0
                ? 'Your phone needs an unexpected repair costing ₹2,000. How will you handle it?'
                : 'You received an extra ₹3,000. What will you do with it?'}
            </p>
            {step === 0 ? (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button style={actionButton} onClick={() => { setSpent(2000); setStep(1); }}>Pay from budget</button>
                <button style={secondaryButton} onClick={() => { setSavings(0); setSpent(0); setStep(1); }}>Avoid the expense</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button style={actionButton} onClick={() => { setSavings(s => s + 3000); setFinished(true); }}>Save the bonus</button>
                <button style={secondaryButton} onClick={() => { setSpent(s => s + 3000); setFinished(true); }}>Spend the bonus</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ flex: 1, minWidth: 120, background: '#252820', padding: 14, borderRadius: 10 }}>
      <div style={{ fontSize: 11, color: muted }}>{label}</div>
      <strong style={{ color: '#fff0d1', fontSize: 17 }}>{value}</strong>
    </div>
  );
}

const listRow: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  padding: '11px 0',
  borderBottom: '1px solid #34372d',
  fontSize: 13,
};

const secondaryButton: React.CSSProperties = {
  ...actionButton,
  background: '#34372d',
  color: '#f5f0e6',
  border: '1px solid #55594a',
};

function PortfolioBuilder({ onBack }: { onBack: () => void }) {
  const [stocks, setStocks] = useState(40);
  const [bonds, setBonds] = useState(30);
  const [goldAllocation, setGoldAllocation] = useState(20);
  const [cash, setCash] = useState(10);
  const [submitted, setSubmitted] = useState(false);

  const total = stocks + bonds + goldAllocation + cash;
  const valid = total === 100;

  const restart = () => {
    setStocks(40);
    setBonds(30);
    setGoldAllocation(20);
    setCash(10);
    setSubmitted(false);
  };

  const allocation = [
    { name: 'Stocks', value: stocks, setter: setStocks, color: '#e4ad4e' },
    { name: 'Bonds', value: bonds, setter: setBonds, color: '#70c99a' },
    { name: 'Gold', value: goldAllocation, setter: setGoldAllocation, color: '#66b9dc' },
    { name: 'Cash', value: cash, setter: setCash, color: '#9e91ed' },
  ];

  return (
    <>
      <GameHeader title="Portfolio Builder" subtitle="Allocate your virtual ₹1,00,000 across different asset classes." onBack={onBack} />
      {submitted ? (
        <Result score={100 - Math.abs(stocks - 40) - Math.abs(bonds - 30) - Math.abs(goldAllocation - 20) - Math.abs(cash - 10)} label="Your portfolio allocation has been created. Remember: every asset has a different risk profile." onRestart={restart} />
      ) : (
        <div style={gamePanel}>
          <div style={{ fontSize: 12, color: muted }}>VIRTUAL INVESTMENT CAPITAL</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: gold }}>{money(100000)}</div>
          <p style={{ fontSize: 13, color: muted }}>Adjust the percentage of money assigned to each asset. Your allocation must total exactly 100%.</p>
          {allocation.map(item => (
            <div key={item.name} style={{ margin: '22px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong>{item.name}</strong><strong style={{ color: item.color }}>{item.value}%</strong>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={item.value}
                onChange={e => item.setter(Number(e.target.value))}
                style={{ width: '100%', accentColor: item.color }}
              />
              <div style={{ color: muted, fontSize: 12 }}>{money(item.value * 1000)}</div>
            </div>
          ))}
          <div style={{ padding: 14, background: '#29251c', borderRadius: 10, marginBottom: 18 }}>
            <strong style={{ color: valid ? '#83d69a' : '#ff8585' }}>Total allocation: {total}%</strong>
            <p style={{ fontSize: 12, color: muted, marginBottom: 0 }}>
              {valid ? 'Your portfolio is fully allocated.' : 'Adjust the sliders until the total equals 100%.'}
            </p>
          </div>
          <button style={{ ...actionButton, opacity: valid ? 1 : 0.5 }} disabled={!valid} onClick={() => setSubmitted(true)}>
            BUILD MY PORTFOLIO
          </button>
        </div>
      )}
    </>
  );
}

function BullVsBear({ onBack }: { onBack: () => void }) {
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [prediction, setPrediction] = useState<'bull' | 'bear' | null>(null);
  const [actual, setActual] = useState<'bull' | 'bear' | null>(null);
  const [finished, setFinished] = useState(false);

  const situations = [
    'A company announces better-than-expected earnings.',
    'Investors become worried about rising inflation.',
    'A company wins a major business contract.',
    'Global uncertainty creates selling pressure.',
    'The central bank announces a rate cut.',
  ];

  const [scenario] = useState(() => situations[Math.floor(Math.random() * situations.length)]);

  const play = (choice: 'bull' | 'bear') => {
    if (prediction) return;
    const result: 'bull' | 'bear' = Math.random() > 0.5 ? 'bull' : 'bear';
    setPrediction(choice);
    setActual(result);
    if (choice === result) setScore(s => s + 100);
  };

  const next = () => {
    if (round >= 5) {
      setFinished(true);
    } else {
      setRound(r => r + 1);
      setPrediction(null);
      setActual(null);
    }
  };

  const restart = () => {
    setRound(1);
    setScore(0);
    setPrediction(null);
    setActual(null);
    setFinished(false);
  };

  return (
    <>
      <GameHeader title="Bull vs Bear" subtitle="Can you predict the direction of a simulated market?" onBack={onBack} />
      {finished ? (
        <Result score={score} label={`${score / 100} correct predictions out of 5 rounds.`} onRestart={restart} />
      ) : (
        <div style={gamePanel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: muted }}>
            <span>ROUND {round} / 5</span><strong style={{ color: gold }}>{score} POINTS</strong>
          </div>
          <div style={{ margin: '22px 0', padding: 22, background: '#29251c', borderRadius: 12 }}>
            <div style={{ fontSize: 11, color: gold, letterSpacing: 1 }}>MARKET SCENARIO</div>
            <h3 style={{ lineHeight: 1.5 }}>{situations[(round - 1) % situations.length]}</h3>
            <p style={{ color: muted, fontSize: 12 }}>Based on this situation, choose a direction. The result is randomly simulated for gameplay and is not a real market forecast.</p>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={() => play('bull')} disabled={prediction !== null} style={{ ...actionButton, flex: 1, background: '#286b48', color: 'white' }}>
              <TrendingUp size={17} /> BULLISH
            </button>
            <button onClick={() => play('bear')} disabled={prediction !== null} style={{ ...actionButton, flex: 1, background: '#9c4841', color: 'white' }}>
              <TrendingUp size={17} style={{ transform: 'rotate(180deg)' }} /> BEARISH
            </button>
          </div>
          {actual && (
            <div style={{ marginTop: 20, padding: 16, background: '#252820', borderRadius: 10 }}>
              <strong style={{ color: prediction === actual ? '#83d69a' : '#ff8585' }}>
                {prediction === actual ? 'Correct prediction!' : 'Not quite!'}
              </strong>
              <p style={{ color: muted, fontSize: 13 }}>The simulated market moved {actual === 'bull' ? 'UPWARD' : 'DOWNWARD'}.</p>
              <button style={actionButton} onClick={next}>{round === 5 ? 'SEE RESULT' : 'NEXT ROUND'}</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export default function GameArena() {
  const [activeGame, setActiveGame] = useState<string | null>(null);

  const selectedGame = games.find(game => game.id === activeGame);

  return (
    <section style={{
      background: '#11130f',
      border: '1px solid #35372d',
      borderRadius: 22,
      padding: 'clamp(16px, 3vw, 28px)',
      color: '#f5f0e6',
      marginBottom: 28,
    }}>
      {!activeGame ? (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <div style={{ color: gold, fontSize: 11, fontWeight: 900, letterSpacing: 2 }}>FINQUEST ARCADE</div>
              <h2 style={{ fontSize: 'clamp(25px, 4vw, 34px)', margin: '8px 0', color: '#fff6e7' }}>Choose Your Challenge</h2>
              <p style={{ color: muted, fontSize: 13 }}>Learn money skills by playing. Every challenge teaches something new.</p>
            </div>
            <div style={{ background: '#29251c', padding: '12px 16px', borderRadius: 12, color: gold, fontWeight: 800 }}>
              <Gamepad2 size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />
              5 GAMES
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 14, marginTop: 24 }}>
            {games.map(game => {
              const Icon = game.icon;
              return (
                <button
                  key={game.id}
                  onClick={() => setActiveGame(game.id)}
                  style={{
                    textAlign: 'left',
                    padding: 19,
                    minHeight: 180,
                    borderRadius: 15,
                    border: '1px solid #393b31',
                    background: 'linear-gradient(145deg, #24271f, #191b16)',
                    color: '#f5f0e6',
                    cursor: 'pointer',
                    transition: 'transform 0.2s, border-color 0.2s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = game.color; e.currentTarget.style.transform = 'translateY(-3px)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = '#393b31'; e.currentTarget.style.transform = 'translateY(0)'; }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: 12, background: `${game.color}20`, color: game.color }}>
                      <Icon size={22} />
                    </div>
                    <span style={{ color: '#77796f', fontSize: 12, fontWeight: 800 }}>GAME {game.number}</span>
                  </div>
                  <div style={{ color: game.color, fontSize: 9, fontWeight: 900, letterSpacing: 1.2, marginTop: 18 }}>{game.category}</div>
                  <h3 style={{ margin: '6px 0', fontSize: 19 }}>{game.title}</h3>
                  <p style={{ color: muted, fontSize: 12, lineHeight: 1.6, margin: 0 }}>{game.description}</p>
                  <div style={{ color: game.color, fontSize: 11, fontWeight: 800, marginTop: 14 }}>PLAY NOW →</div>
                </button>
              );
            })}
          </div>
          <p style={{ color: '#77796f', fontSize: 11, marginTop: 18 }}>
            All games use virtual money and simulated outcomes for learning purposes.
          </p>
        </>
      ) : (
        <>
          {selectedGame && activeGame !== 'market' && (
            <div style={{ marginBottom: 8, color: selectedGame.color, fontSize: 11, fontWeight: 900, letterSpacing: 1 }}>
              GAME {selectedGame.number} / 05
            </div>
          )}
          {activeGame === 'market' && (
            <>
              <button onClick={() => setActiveGame(null)} style={backButton}>
                <ArrowLeft size={16} /> Back to Game Arena
              </button>
              <div style={{ height: 14 }} />
              <MarketRush />
            </>
          )}
          {activeGame === 'finance' && <FinanceFrenzy onBack={() => setActiveGame(null)} />}
          {activeGame === 'budget' && <BudgetBattle onBack={() => setActiveGame(null)} />}
          {activeGame === 'portfolio' && <PortfolioBuilder onBack={() => setActiveGame(null)} />}
          {activeGame === 'bull' && <BullVsBear onBack={() => setActiveGame(null)} />}
        </>
      )}
    </section>
  );
}
