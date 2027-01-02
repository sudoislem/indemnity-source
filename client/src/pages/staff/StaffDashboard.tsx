import { useEffect, useState } from 'react';
import { Alert, Button, Skeleton } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import EmptyState from '../../components/EmptyState';
import { api, errorMessageKey } from '../../lib/api';
import { formatCurrency, formatNumber, formatShortMonth, localizedName } from '../../lib/format';
import { localeFor } from '../../i18n/index';

const STATUS_COLORS = {
  queued: '#FE5A1E',
  resolved: '#FF9A66',
  refused: '#8F2808'
};

const CATEGORY_COLORS = ['#FE5A1E', '#0284C7', '#FF9A66', '#C2410C', '#7C3AED', '#D97706'];

export default function StaffDashboard() {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'en';
  const rtl = i18n.dir() === 'rtl';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get('/api/staff/dashboard')
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((err) => {
        if (active) {
          setError(t(errorMessageKey(err)));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [reloadKey, t]);

  const currencyLabel = t('common.currency');
  const tooltipStyle = {
    backgroundColor: 'var(--bg)',
    border: '1px solid var(--border)',
    borderRadius: 12,
    color: 'var(--text)',
    fontFamily: "'Google Sans Flex', 'IBM Plex Sans Arabic', sans-serif",
    fontSize: 12,
    boxShadow: '0 18px 40px var(--shadow)'
  };
  const axisTick = { fill: 'var(--muted)', fontSize: 11, fontFamily: "'Google Sans Flex', 'IBM Plex Sans Arabic', sans-serif" };
  const compactNumber = (value) => new Intl.NumberFormat(localeFor(language), {
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(Number(value) || 0);

  const kpis = data?.kpis;
  const kpiCards = kpis ? [
    { key: 'total', label: t('staff.kpiTotal'), value: formatNumber(kpis.totalClaims, language), raw: kpis.totalClaims },
    { key: 'requested', label: t('staff.kpiRequested'), value: formatCurrency(kpis.totalRequested, language, currencyLabel), raw: kpis.totalRequested },
    { key: 'disbursed', label: t('staff.kpiDisbursed'), value: formatCurrency(kpis.totalDisbursed, language, currencyLabel), raw: kpis.totalDisbursed },
    { key: 'people', label: t('staff.kpiPeople'), value: formatNumber(kpis.peopleCompensated, language), raw: kpis.peopleCompensated }
  ] : [];

  const statusChart = (data?.byStatus || []).map((item) => ({
    key: item.status,
    name: t(`status.${item.status}`),
    value: item.count,
    requested: item.requestedAmount,
    disbursed: item.disbursedAmount
  }));
  const categoryChart = (data?.byCategory || []).map((item) => ({
    name: t(`categories.${item.category}`),
    count: item.count,
    requested: item.requestedAmount
  }));
  const wilayaChart = (data?.byWilaya || []).slice(0, 8).map((item) => ({
    name: `${item.wilayaCode} · ${localizedName(item.wilaya, language)}`,
    count: item.count,
    requested: item.requestedAmount
  }));
  const trendChart = (data?.trend || []).map((item) => ({
    name: formatShortMonth(item.month, language),
    count: item.count,
    requested: item.requestedAmount,
    disbursed: item.disbursedAmount
  }));
  const citizenTrendChart = (data?.citizenTrend || []).map((item) => ({
    name: formatShortMonth(item.month, language),
    count: item.count
  }));
  const citizensByWilayaChart = (data?.citizensByWilaya || []).slice(0, 8).map((item) => ({
    name: `${item.wilayaCode} · ${localizedName(item.wilaya, language)}`,
    count: item.count
  }));
  const hasClaims = (data?.kpis.totalClaims || 0) > 0;
  const hasCitizens = (data?.kpis.totalCitizens || 0) > 0;

  return (
    <div>
      <header className="page-head">
        <span className="eyebrow-pill"><span className="pill-dot" aria-hidden="true" />{t('nav.dashboard')}</span>
        <h1>{t('staff.dashboardTitle')}</h1>
        <p>{t('staff.dashboardSubtitle')}</p>
      </header>

      {error ? (
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} aria-hidden="true" />} role="alert" mb="lg">
          {error}
          <Button size="xs" variant="subtle" color="orange" ml="sm" onClick={() => setReloadKey((value) => value + 1)}>
            {t('common.retry')}
          </Button>
        </Alert>
      ) : null}

      {loading ? (
        <div aria-busy="true">
          <div className="kpi-grid">
            {[0, 1, 2, 3].map((item) => (
              <div className="kpi-card" key={item}>
                <Skeleton height={12} width="55%" mb="md" />
                <Skeleton height={34} width="75%" />
              </div>
            ))}
          </div>
          <div className="dashboard-charts">
            <div className="chart-card chart-card-wide"><Skeleton height={280} /></div>
            <div className="chart-card"><Skeleton height={260} /></div>
            <div className="chart-card"><Skeleton height={260} /></div>
            <div className="chart-card chart-card-wide"><Skeleton height={260} /></div>
            <div className="chart-card"><Skeleton height={260} /></div>
            <div className="chart-card"><Skeleton height={260} /></div>
          </div>
        </div>
      ) : null}

      {!loading && data && !hasClaims && !hasCitizens ? (
        <EmptyState title={t('staff.noChartData')} text={t('staff.dashboardSubtitle')} />
      ) : null}

      {!loading && data && (hasClaims || hasCitizens) ? (
        <>
          <div className="kpi-grid">
            {kpiCards.map((card) => (
              <div className="kpi-card" key={card.key}>
                <span className="kpi-label">{card.label}</span>
                <strong className="kpi-value tnum">{card.value}</strong>
                {card.key === 'total' ? (
                  <span className="kpi-meta tnum">
                    {t('staff.kpiApproval')}: {formatNumber(data.kpis.approvalRate, language)}%
                  </span>
                ) : null}
                {card.key === 'requested' ? (
                  <span className="kpi-meta tnum">
                    {t('staff.kpiResolved')}: {formatNumber(data.kpis.resolvedCount, language)} · {t('staff.kpiQueued')}: {formatNumber(data.kpis.queuedCount, language)}
                  </span>
                ) : null}
                {card.key === 'disbursed' ? (
                  <span className="kpi-meta tnum">
                    {t('staff.kpiRefused')}: {formatNumber(data.kpis.refusedCount, language)}
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          {hasClaims ? (
          <div className="dashboard-charts">
            <div className="chart-card chart-card-wide">
              <div className="chart-head">
                <h2>{t('staff.chartTrend')}</h2>
                <div className="chart-legend">
                  <span><i className="legend-dot dot-queued" aria-hidden="true" />{t('staff.seriesRequested')}</span>
                  <span><i className="legend-dot dot-resolved" aria-hidden="true" />{t('staff.seriesDisbursed')}</span>
                </div>
              </div>
              <div className="chart-box chart-box-tall">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendChart} margin={{ top: 10, right: rtl ? 8 : 16, left: rtl ? 16 : 8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="requestedFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FE5A1E" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#FE5A1E" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="disbursedFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FF9A66" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#FF9A66" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
                    <XAxis dataKey="name" reversed={rtl} tick={axisTick} axisLine={false} tickLine={false} tickMargin={10} />
                    <YAxis
                      orientation={rtl ? 'right' : 'left'}
                      tick={axisTick}
                      axisLine={false}
                      tickLine={false}
                      width={64}
                      tickFormatter={compactNumber}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelStyle={{ color: 'var(--text)', fontWeight: 600, marginBottom: 4 }}
                      formatter={(value, name) => [formatCurrency(value, language, currencyLabel), name]}
                    />
                    <Area
                      type="monotone"
                      dataKey="requested"
                      name={t('staff.seriesRequested')}
                      stroke="#FE5A1E"
                      strokeWidth={2}
                      fill="url(#requestedFill)"
                      activeDot={{ r: 4 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="disbursed"
                      name={t('staff.seriesDisbursed')}
                      stroke="#FF9A66"
                      strokeWidth={2}
                      fill="url(#disbursedFill)"
                      activeDot={{ r: 4 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="chart-card">
              <div className="chart-head">
                <h2>{t('staff.chartStatus')}</h2>
              </div>
              <div className="donut-layout">
                <div className="chart-box donut-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusChart}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={58}
                        outerRadius={88}
                        paddingAngle={4}
                        stroke="none"
                      >
                        {statusChart.map((entry) => (
                          <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value) => [formatNumber(value, language), t('staff.seriesCount')]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="status-legend">
                  {statusChart.map((item) => (
                    <div className="status-legend-row" key={item.key}>
                      <span className="status-legend-name">
                        <i className="legend-dot" style={{ background: STATUS_COLORS[item.key] }} aria-hidden="true" />
                        {item.name}
                      </span>
                      <span className="tnum">{formatNumber(item.value, language)}</span>
                      <span className="muted-text tnum">{formatCurrency(item.requested, language, currencyLabel)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="chart-card">
              <div className="chart-head">
                <h2>{t('staff.chartCategory')}</h2>
              </div>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryChart} layout="vertical" margin={{ top: 4, right: rtl ? 8 : 20, left: rtl ? 20 : 8, bottom: 4 }}>
                    <CartesianGrid stroke="#2E2E38" strokeDasharray="3 5" horizontal={false} />
                    <XAxis type="number" reversed={rtl} allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      orientation={rtl ? 'right' : 'left'}
                      width={148}
                      tick={axisTick}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(243,202,103,0.06)' }}
                      contentStyle={tooltipStyle}
                      formatter={(value, name, item) => [
                        `${formatNumber(value, language)} · ${formatCurrency(item.payload.requested, language, currencyLabel)}`,
                        t('staff.seriesCount')
                      ]}
                    />
                    <Bar dataKey="count" radius={rtl ? [6, 0, 0, 6] : [0, 6, 6, 0]} barSize={16}>
                      {categoryChart.map((entry, index) => (
                        <Cell key={entry.name} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="chart-card chart-card-wide">
              <div className="chart-head">
                <h2>{t('staff.chartWilaya')}</h2>
              </div>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wilayaChart} layout="vertical" margin={{ top: 4, right: rtl ? 8 : 24, left: rtl ? 24 : 8, bottom: 4 }}>
                    <CartesianGrid stroke="#2E2E38" strokeDasharray="3 5" horizontal={false} />
                    <XAxis type="number" reversed={rtl} allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      orientation={rtl ? 'right' : 'left'}
                      width={rtl ? 140 : 160}
                      tick={axisTick}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(243,202,103,0.06)' }}
                      contentStyle={tooltipStyle}
                      formatter={(value, name, item) => [
                        `${formatNumber(value, language)} · ${formatCurrency(item.payload.requested, language, currencyLabel)}`,
                        t('staff.seriesCount')
                      ]}
                    />
                    <Bar dataKey="count" fill="#F3CA67" radius={rtl ? [6, 0, 0, 6] : [0, 6, 6, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          ) : (
            <EmptyState title={t('staff.noChartData')} text={t('staff.dashboardSubtitle')} compact />
          )}

          {hasCitizens ? (
            <div className="dashboard-charts dashboard-charts-citizens">
              <div className="chart-card">
                <div className="chart-head">
                  <h2>{t('staff.chartCitizenTrend')}</h2>
                  <div className="chart-legend">
                    <span><i className="legend-dot dot-queued" aria-hidden="true" />{t('staff.seriesCitizenTotal')}: {formatNumber(data.kpis.totalCitizens, language)}</span>
                  </div>
                </div>
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={citizenTrendChart} margin={{ top: 10, right: rtl ? 8 : 16, left: rtl ? 16 : 8, bottom: 0 }}>
                      <defs>
                        <linearGradient id="citizenFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#FE5A1E" stopOpacity={0.3} />
                          <stop offset="100%" stopColor="#FE5A1E" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="name" reversed={rtl} tick={axisTick} axisLine={false} tickLine={false} tickMargin={10} />
                      <YAxis
                        orientation={rtl ? 'right' : 'left'}
                        allowDecimals={false}
                        tick={axisTick}
                        axisLine={false}
                        tickLine={false}
                        width={40}
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={{ color: 'var(--text)', fontWeight: 600, marginBottom: 4 }}
                        formatter={(value) => [formatNumber(value, language), t('staff.seriesNewCitizens')]}
                      />
                      <Area
                        type="monotone"
                        dataKey="count"
                        name={t('staff.seriesNewCitizens')}
                        stroke="#FE5A1E"
                        strokeWidth={2}
                        fill="url(#citizenFill)"
                        activeDot={{ r: 4 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-head">
                  <h2>{t('staff.chartCitizenWilaya')}</h2>
                </div>
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={citizensByWilayaChart} layout="vertical" margin={{ top: 4, right: rtl ? 8 : 20, left: rtl ? 20 : 8, bottom: 4 }}>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" horizontal={false} />
                      <XAxis type="number" reversed={rtl} allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        orientation={rtl ? 'right' : 'left'}
                        width={rtl ? 130 : 140}
                        tick={axisTick}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(243,202,103,0.06)' }}
                        contentStyle={tooltipStyle}
                        formatter={(value) => [formatNumber(value, language), t('staff.seriesCitizens')]}
                      />
                      <Bar dataKey="count" fill="#0284C7" radius={rtl ? [6, 0, 0, 6] : [0, 6, 6, 0]} barSize={14} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
