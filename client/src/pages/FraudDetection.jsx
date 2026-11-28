import React, { useEffect, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { ShieldAlert, ShieldCheck, Activity, Ban, Network } from 'lucide-react';
import { getFraudStats, getFraudAlerts, getFraudNetwork } from '../services/api';
import { formatCurrency, formatRelativeDate } from '../utils/constants';
import StatusBadge from '../components/StatusBadge';

export default function FraudDetection() {
  const cyRef = useRef(null);
  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [selectedNode, setSelectedNode] = useState(null);

  useEffect(() => {
    let cyInstance = null;

    async function loadFraudData() {
      try {
        const [statsRes, alertsRes, netRes] = await Promise.all([
          getFraudStats(),
          getFraudAlerts(),
          getFraudNetwork(),
        ]);

        setStats(statsRes.data.stats);
        setAlerts(alertsRes.data.alerts || []);

        const { nodes = [], edges = [] } = netRes.data;

        if (cyRef.current && nodes.length > 0) {
          const elements = [
            ...nodes.map((n) => ({
              data: {
                id: String(n.id),
                label: n.label,
                type: n.type,
                flagged:
                  (n.trustScore !== undefined && n.trustScore < 30) ||
                  (n.securityScore !== undefined && n.securityScore < 40),
                trustScore: n.trustScore,
                securityScore: n.securityScore,
              },
            })),
            ...edges.map((e) => ({
              data: {
                id: String(e.id),
                source: String(e.source),
                target: String(e.target),
                type: e.type,
                amount: e.amount,
              },
            })),
          ];

          cyInstance = cytoscape({
            container: cyRef.current,
            elements,
            style: [
              {
                selector: 'node',
                style: {
                  label: 'data(label)',
                  color: '#0f172a',
                  'font-size': '11px',
                  'font-weight': '600',
                  'text-valign': 'bottom',
                  'text-margin-y': 6,
                  'background-color': '#2563eb',
                  width: 34,
                  height: 34,
                },
              },
              {
                selector: 'node[type="merchant"]',
                style: { shape: 'round-rectangle', 'background-color': '#0d9488' },
              },
              {
                selector: 'node[?flagged]',
                style: { 'background-color': '#e11d48', 'border-width': 3, 'border-color': '#fda4af' },
              },
              {
                selector: 'edge',
                style: {
                  width: 2,
                  'line-color': '#cbd5e1',
                  'target-arrow-color': '#94a3b8',
                  'target-arrow-shape': 'triangle',
                  'curve-style': 'bezier',
                },
              },
              {
                selector: 'edge[type="report"]',
                style: { 'line-color': '#e11d48', 'target-arrow-color': '#e11d48', 'line-style': 'dashed' },
              },
            ],
            layout: { name: 'cose', animate: true, padding: 30 },
          });

          cyInstance.on('tap', 'node', (evt) => setSelectedNode(evt.target.data()));
        }
      } catch (err) {
        console.error('FraudDetection load error:', err);
      }
    }

    loadFraudData();
    return () => { if (cyInstance) cyInstance.destroy(); };
  }, []);

  const barData = [
    { period: 'Wk 1', blocked: 1, flagged: 2 },
    { period: 'Wk 2', blocked: 0, flagged: 1 },
    { period: 'Wk 3', blocked: 2, flagged: 3 },
    { period: 'Wk 4', blocked: stats?.blockedCount || 1, flagged: stats?.totalAlerts || 2 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Real-Time Fraud Shield</h1>
        <p className="text-sm text-slate-500">
          Explainable risk scoring, behavioral anomaly detection & interactive fraud network graph
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl fintech-card">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Fraud Alerts</span>
            <ShieldAlert className="w-4 h-4 text-orange-500" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{stats?.totalAlerts || 0}</p>
        </div>
        <div className="p-5 rounded-3xl fintech-card">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Blocked Txns</span>
            <Ban className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-600 mt-2">{stats?.blockedCount || 0}</p>
        </div>
        <div className="p-5 rounded-3xl fintech-card">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Avg Risk Score</span>
            <Activity className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{stats?.avgRiskScore || 0} / 100</p>
        </div>
        <div className="p-5 rounded-3xl fintech-card">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Protected Amount</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 mt-2">
            {formatCurrency(stats?.protectedAmount || 0)}
          </p>
        </div>
      </div>

      <div className="rounded-3xl fintech-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Network className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Interactive Fraud Network Graph</h2>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-blue-600 inline-block" /> User
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-teal-600 inline-block" /> Verified Merchant
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-600 inline-block" /> Flagged / High Risk
            </span>
          </div>
        </div>

        <div ref={cyRef} className="w-full h-80 rounded-2xl bg-slate-50 border border-slate-200" />

        {selectedNode && (
          <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-slate-800 flex justify-between">
            <span>
              Selected: <strong>{selectedNode.label}</strong> ({selectedNode.type})
            </span>
            <span>
              {selectedNode.trustScore !== undefined
                ? `Trust Score: ${selectedNode.trustScore}/100`
                : selectedNode.securityScore !== undefined
                  ? `Security Score: ${selectedNode.securityScore}/100`
                  : ''}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl fintech-card p-5">
          <h3 className="text-base font-bold text-slate-900 mb-4">Risk Score Distribution</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={(stats?.distribution || []).filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {(stats?.distribution || []).map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    color: '#0f172a',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl fintech-card p-5">
          <h3 className="text-base font-bold text-slate-900 mb-4">Fraud Attempts (Last 30 Days)</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    color: '#0f172a',
                  }}
                />
                <Bar dataKey="flagged" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="blocked" fill="#e11d48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-3xl fintech-card p-5 space-y-3">
        <h3 className="text-base font-bold text-slate-900">Recent Fraud Alerts</h3>
        {alerts.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No fraud alerts detected.</p>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">{alert.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{alert.description}</p>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  {formatRelativeDate(alert.createdAt)} • Action: {alert.actionTaken}
                </span>
              </div>
              <StatusBadge status={alert.status} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
