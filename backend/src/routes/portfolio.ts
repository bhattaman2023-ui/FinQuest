import { Router } from 'express';
import { query } from '../db/pool';
import { requireAuth, AuthRequest } from '../middleware/auth';

export const portfolioRouter = Router();

// ── GET /api/portfolio/summary ────────────────────────────────────
portfolioRouter.get('/summary', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const userId = req.user!.id;

    // Cash
    type WalletRow = { balance: string };
    const wr = await query<WalletRow>(`SELECT balance FROM virtual_wallets WHERE user_id=$1`, [userId]);
    const cash = parseFloat(wr.rows[0]?.balance ?? '0');

    // Holdings
    type HoldRow = { symbol: string; quantity: number; avg_cost: string; close: string | null; data_source: string | null; trade_date: string | null; sector: string | null };
    const hr = await query<HoldRow>(
      `SELECT h.symbol, h.quantity, h.avg_cost, hp.close, hp.data_source, hp.trade_date, s.sector
       FROM holdings h
       LEFT JOIN (SELECT DISTINCT ON (symbol) symbol, close, data_source, trade_date FROM historical_prices WHERE data_source='YFINANCE_NS' ORDER BY symbol, trade_date DESC) hp ON hp.symbol=h.symbol
       LEFT JOIN stocks s ON s.symbol=h.symbol
       WHERE h.user_id=$1 AND h.quantity>0`,
      [userId]
    );

    let invested = 0, pricedCurrentVal = 0;
    const holdingsDetail = hr.rows.map(h => {
      const avgCost = parseFloat(h.avg_cost);
      const price   = h.close === null ? null : parseFloat(h.close);
      const inv     = avgCost * h.quantity;
      const cur     = price === null ? null : price * h.quantity;
      invested   += inv;
      if (cur !== null) pricedCurrentVal += cur;
      return {
        symbol:    h.symbol,
        quantity:  h.quantity,
        avgCost,
        price,
        invested:  Math.round(inv * 100) / 100,
        currentValue: cur === null ? null : Math.round(cur * 100) / 100,
        pnl:       cur === null ? null : Math.round((cur - inv) * 100) / 100,
        pnlPct:    cur === null ? null : inv > 0 ? Math.round(((cur - inv) / inv) * 10000) / 100 : 0,
        sector:    h.sector ?? 'Other',
        priceType: h.data_source === null ? 'UNAVAILABLE' : 'HISTORICAL',
        lastUpdated: h.trade_date === null ? null : new Date(h.trade_date).toISOString().slice(0, 10),
      };
    });

    const valuationComplete = holdingsDetail.every(h => h.price !== null);
    const currentValue = valuationComplete ? Math.round(pricedCurrentVal * 100) / 100 : null;
    const totalValue = valuationComplete ? Math.round((cash + pricedCurrentVal) * 100) / 100 : null;
    const unrealisedPnl = currentValue === null ? null : Math.round((currentValue - invested) * 100) / 100;
    const returnPct = unrealisedPnl === null ? null : invested > 0 ? Math.round((unrealisedPnl / invested) * 10000) / 100 : 0;

    // Realised P&L uses the weighted average cost available at each sale.
    type OrderRow = { symbol: string; side: 'BUY' | 'SELL'; quantity: number; total: string };
    const orderRows = await query<OrderRow>(
      `SELECT symbol, side, quantity, total FROM orders
       WHERE user_id=$1 AND status='FILLED' ORDER BY created_at, id`, [userId]
    );
    const basis = new Map<string, { quantity: number; cost: number }>();
    let realisedPnl = 0;
    for (const order of orderRows.rows) {
      const total = parseFloat(order.total);
      const current = basis.get(order.symbol) ?? { quantity: 0, cost: 0 };
      if (order.side === 'BUY') {
        current.quantity += order.quantity;
        current.cost += total;
      } else if (current.quantity > 0) {
        const sold = Math.min(order.quantity, current.quantity);
        const cost = current.cost * sold / current.quantity;
        realisedPnl += total * sold / order.quantity - cost;
        current.quantity -= sold;
        current.cost -= cost;
      }
      basis.set(order.symbol, current);
    }

    // Sector allocation
    const sectorMap: Record<string, number> = {};
    if (valuationComplete) for (const h of holdingsDetail) {
      sectorMap[h.sector] = (sectorMap[h.sector] ?? 0) + (h.currentValue ?? 0);
    }

    res.json({
      cash:         Math.round(cash * 100) / 100,
      invested:     Math.round(invested * 100) / 100,
      currentValue,
      totalValue,
      unrealisedPnl,
      realisedPnl:  Math.round(realisedPnl * 100) / 100,
      returnPct,
      valuationComplete,
      holdings:     holdingsDetail,
      sectorAllocation: Object.entries(sectorMap).map(([sector, value]) => ({
        sector, value: Math.round(value * 100) / 100,
        pct: totalValue !== null && totalValue > 0 ? Math.round((value / totalValue) * 10000) / 100 : 0,
      })),
    });
  } catch (err) { next(err); }
});

// ── GET /api/portfolio/snapshots ──────────────────────────────────
portfolioRouter.get('/snapshots', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    type SnapRow = { snapshot_date: string; total_value: string; cash_balance: string; invested_value: string; unrealised_pnl: string };
    const { rows } = await query<SnapRow>(
      `SELECT snapshot_date, total_value, cash_balance, invested_value, unrealised_pnl
       FROM portfolio_snapshots WHERE user_id=$1 ORDER BY snapshot_date ASC LIMIT 365`,
      [req.user!.id]
    );

    res.json(rows.map(r => ({
      date:         r.snapshot_date,
      totalValue:   parseFloat(r.total_value),
      cashBalance:  parseFloat(r.cash_balance),
      investedValue: parseFloat(r.invested_value),
      unrealisedPnl: parseFloat(r.unrealised_pnl),
    })));
  } catch (err) { next(err); }
});

// ── GET /api/portfolio/transactions ───────────────────────────────
portfolioRouter.get('/transactions', requireAuth, async (req: AuthRequest, res, next) => {
  try {
    const limit = Math.min(parseInt((req.query.limit as string) || '50', 10), 200);
    const offset = parseInt((req.query.offset as string) || '0', 10);
    type TxRow = { id: string; type: string; amount: string; balance_after: string; description: string; created_at: string };
    const { rows } = await query<TxRow>(
      `SELECT id, type, amount, balance_after, description, created_at
       FROM transactions WHERE user_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [req.user!.id, limit, offset]
    );
    res.json(rows.map(r => ({
      id:           r.id,
      type:         r.type,
      amount:       parseFloat(r.amount),
      balanceAfter: parseFloat(r.balance_after),
      description:  r.description,
      createdAt:    r.created_at,
    })));
  } catch (err) { next(err); }
});
