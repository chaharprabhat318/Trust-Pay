/**
 * TrustPay - Fraud Engine Service (In-Memory Store)
 */

const store = require('../store');

async function analyzeTransactionPattern(userId) {
  const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const recentTxns = store.transactions.filter(
    (t) => t.sender === userId && new Date(t.createdAt).getTime() >= oneWeekAgo
  );

  const last24h = recentTxns.filter(
    (t) => new Date(t.createdAt).getTime() >= twentyFourHoursAgo
  );

  const totalAmount24h = last24h.reduce((sum, t) => sum + t.amount, 0);
  const avgAmount =
    recentTxns.length > 0
      ? recentTxns.reduce((sum, t) => sum + t.amount, 0) / recentTxns.length
      : 0;

  const uniqueRecipients24h = new Set(last24h.map((t) => t.receiver)).size;
  const flaggedCount = recentTxns.filter((t) =>
    ['flagged', 'failed', 'held'].includes(t.status)
  ).length;
  const flaggedRatio = recentTxns.length > 0 ? flaggedCount / recentTxns.length : 0;

  const anomalies = [];
  if (last24h.length > 10) {
    anomalies.push({ type: 'high_volume', description: `${last24h.length} transactions in 24h`, severity: 'high' });
  }
  if (totalAmount24h > 50000) {
    anomalies.push({ type: 'high_total_amount', description: `₹${totalAmount24h} total in 24h`, severity: 'high' });
  }
  if (uniqueRecipients24h > 5) {
    anomalies.push({ type: 'many_recipients', description: `${uniqueRecipients24h} unique recipients in 24h`, severity: 'medium' });
  }
  if (flaggedRatio > 0.3) {
    anomalies.push({ type: 'high_flagged_ratio', description: `${Math.round(flaggedRatio * 100)}% flagged/held ratio`, severity: 'high' });
  }

  return {
    last24hCount: last24h.length,
    totalAmount24h,
    avgAmount: Math.round(avgAmount),
    uniqueRecipients24h,
    flaggedRatio: Number(flaggedRatio.toFixed(2)),
    anomalies
  };
}

async function generateFraudNetworkData(userId) {
  const nodes = [];
  const edges = [];
  const nodeIds = new Set();

  function addNode(id, label, type, extra = {}) {
    const key = String(id);
    if (!nodeIds.has(key)) {
      nodeIds.add(key);
      nodes.push({ id: key, label, type, ...extra });
    }
  }

  for (const txn of store.transactions) {
    const sender = store.findUserById(txn.sender);
    const receiver = store.findUserById(txn.receiver);
    if (sender) addNode(sender._id, sender.name, 'user', { securityScore: sender.securityScore });
    if (receiver) addNode(receiver._id, receiver.name, 'user', { securityScore: receiver.securityScore });

    edges.push({
      id: txn._id,
      source: txn.sender,
      target: txn.receiver,
      type: 'transaction',
      amount: txn.amount,
      status: txn.status,
      riskScore: txn.riskScore,
      createdAt: txn.createdAt
    });
  }

  for (const m of store.merchants) {
    addNode(m._id, m.name, 'merchant', { trustScore: m.trustScore, verified: m.verified });
  }

  for (const report of store.fraudReports) {
    if (report.reporter && report.reportedMerchant) {
      edges.push({
        id: `report_${report._id}`,
        source: report.reporter,
        target: report.reportedMerchant,
        type: 'report',
        reportType: report.type,
        status: report.status,
        createdAt: report.createdAt
      });
    }
  }

  return {
    nodes,
    edges,
    summary: { totalNodes: nodes.length, totalEdges: edges.length }
  };
}

module.exports = {
  analyzeTransactionPattern,
  generateFraudNetworkData
};
