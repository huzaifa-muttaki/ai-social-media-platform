import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Send,
  Sparkles,
  Share2,
  ArrowRight,
  RefreshCw,
  Instagram,
  Facebook,
  Plus,
  Image as ImageIcon,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import Reveal from '../../components/ui/Reveal';
import { useState, useEffect, useCallback, useRef } from 'react';
import './Dashboard.css';

/* ── Static presentation data ── */
const defaultStats = [
  { id: 'total-scheduled', label: 'Scheduled', value: '0', badge: '—', icon: <CalendarClock size={18} />, ai: false },
  { id: 'total-published', label: 'Published', value: '0', badge: '—', icon: <Send size={18} />, ai: false },
  { id: 'ai-usage', label: 'AI Usage', value: '0 tokens', badge: '—', icon: <Sparkles size={18} />, ai: true },
  { id: 'active-accounts', label: 'Accounts', value: '0', badge: 'None', icon: <Share2 size={18} />, ai: false },
];

const chartData = [
  { platform: 'Instagram', current: 75, previous: 50 },
  { platform: 'Facebook', current: 90, previous: 65 },
  { platform: 'Other', current: 60, previous: 45 },
];

/* ── Types ── */
interface DashboardPost {
  id: string;
  time: string;
  status: string;
  description: string;
  hasImage: boolean;
  imagePreview: string | null;
}
interface ConnectedAccount {
  id: string;
  platform: string;
  username: string | null;
  profile_picture: string | null;
}
interface InsightData {
  insight: string;
  recommendation: string;
  hashtags: string[];
  best_platform: string | null;
  cached: boolean;
}

/* ── Helpers ── */
function platformIconClass(platform: string) {
  const p = (platform || '').toLowerCase();
  if (p === 'instagram') return 'plat-icon--instagram';
  if (p === 'facebook') return 'plat-icon--facebook';
  return 'plat-icon--default';
}
function platformIcon(platform: string) {
  const p = (platform || '').toLowerCase();
  if (p === 'instagram') return <Instagram size={18} />;
  if (p === 'facebook') return <Facebook size={18} />;
  return <Share2 size={18} />;
}
function statusBadgeClass(status: string) {
  const s = status.toLowerCase();
  if (s === 'published') return 'badge--success';
  if (s === 'failed') return 'badge--danger';
  return '';
}

/* ── Component ── */
export default function Dashboard() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const [recentPosts, setRecentPosts] = useState<DashboardPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [dashboardStats, setDashboardStats] = useState(defaultStats);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);

  const [insightData, setInsightData] = useState<InsightData | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);
  // Guards against duplicate in-flight requests from the same mount — e.g.
  // React StrictMode's dev-mode double effect invocation. A ref (not state)
  // so the check is synchronous and immediate, with no render/batching delay.
  const insightFetchInFlightRef = useRef(false);

  const firstName =
    user?.user_metadata?.full_name?.split(' ')[0] ||
    user?.email?.split('@')[0] ||
    'there';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const fetchInsight = useCallback(async (force = false) => {
    if (!user) return;
    // Skip if a request is already in flight for this mount — prevents
    // StrictMode's double-invoke (and any other rapid double-call) from
    // issuing two overlapping dashboard-insight requests.
    if (insightFetchInFlightRef.current) return;
    insightFetchInFlightRef.current = true;
    setInsightLoading(true);
    setInsightError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
      const url = `${apiUrl}/api/ai/dashboard-insight${force ? '?force=true' : ''}`;
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to fetch insight');
      if (data.error) {
        setInsightError(data.error);
        setInsightData(null);
      } else {
        setInsightData(data);
      }
    } catch {
      setInsightError('Could not load insights. Try refreshing.');
      setInsightData(null);
    } finally {
      setInsightLoading(false);
      insightFetchInFlightRef.current = false;
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const fetchPosts = async () => {
      setLoadingPosts(true);
      const { data, error } = await supabase
        .from('posts')
        .select('*, media(*)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      if (!error && data) {
        const mapped: DashboardPost[] = data.map((post: any) => {
          const displayTime = post.scheduled_at
            ? new Date(post.scheduled_at).toLocaleString()
            : new Date(post.created_at).toLocaleString();
          const postMedia = post.media && post.media.length > 0 ? post.media[0].url : null;
          return {
            id: post.id,
            time: displayTime,
            status: post.status.toUpperCase(),
            description: post.content || (postMedia ? '[Media Only]' : 'Empty Post'),
            hasImage: !!postMedia,
            imagePreview: postMedia,
          };
        });
        setRecentPosts(mapped);
      }
      setLoadingPosts(false);
    };

    const fetchDashboardData = async () => {
      try {
        const { data: postsData, error: postsError } = await supabase
          .from('posts')
          .select('id, status')
          .eq('user_id', user.id);

        const { data: accountsData, error: accountsError } = await supabase
          .from('social_accounts')
          .select('id, platform, username, profile_picture')
          .eq('user_id', user.id);

        const { data: usageData } = await supabase
          .from('ai_usage')
          .select('tokens_used')
          .eq('user_id', user.id);

        const totalTokensUsed = usageData
          ? usageData.reduce((sum: number, row: any) => sum + (row.tokens_used || 0), 0)
          : 0;

        if (!accountsError && accountsData) setAccounts(accountsData as ConnectedAccount[]);

        if (!postsError && postsData) {
          const totalScheduled = postsData.filter((p: any) => p.status === 'scheduled').length;
          const totalPublished = postsData.filter((p: any) => p.status === 'published').length;
          const activeAccounts = !accountsError && accountsData ? accountsData.length : 0;

          setDashboardStats((prev) =>
            prev.map((item) => {
              if (item.id === 'total-scheduled')
                return { ...item, value: totalScheduled.toLocaleString(), badge: totalScheduled > 0 ? `${totalScheduled} pending` : 'None' };
              if (item.id === 'total-published')
                return { ...item, value: totalPublished.toLocaleString(), badge: totalPublished > 0 ? `+${totalPublished}` : '—' };
              if (item.id === 'ai-usage')
                return { ...item, value: `${totalTokensUsed.toLocaleString()} tokens`, badge: totalTokensUsed > 0 ? 'Used' : '—' };
              if (item.id === 'active-accounts')
                return { ...item, value: activeAccounts.toString(), badge: activeAccounts > 0 ? 'Active' : 'None' };
              return item;
            })
          );
        }
      } catch (error) {
        console.error('Dashboard fetch error:', error);
      }
    };

    fetchDashboardData();
    fetchPosts();
    fetchInsight(false);
  }, [user, fetchInsight]);

  const chartCurrent = theme === 'dark' ? '#FFFFFF' : '#111111';
  const chartPrevious = theme === 'dark' ? '#3A3A3A' : '#D4D4D4';
  const axisColor = theme === 'dark' ? '#808080' : '#8A8A8A';
  const gridColor = theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';

  return (
    <div className="dashboard" id="dashboard-page">
      {/* ── Welcome ── */}
      <Reveal className="dash-welcome">
        <div>
          <h1 className="dash-welcome__title">{greeting}, {firstName}</h1>
          <p className="dash-welcome__subtitle">Here's what's happening across your channels.</p>
        </div>
        <Link to="/publish" className="btn btn--filled">
          <Plus size={16} /> Compose
        </Link>
      </Reveal>

      {/* ── Analytics overview ── */}
      <section className="dash-stats" aria-label="Overview">
        {dashboardStats.map((stat, i) => (
          <Reveal key={stat.id} delay={((i % 4) + 1) as 1 | 2 | 3 | 4} className={`card card--interactive stat-card ${stat.ai ? 'stat-card--ai' : ''}`}>
            <div className="stat-card__top">
              <span className={`stat-card__icon ${stat.ai ? 'stat-card__icon--ai' : ''}`}>{stat.icon}</span>
              <span className="stat-card__badge">{stat.badge}</span>
            </div>
            <p className="stat-card__value">{stat.value}</p>
            <p className="stat-card__label">{stat.label}</p>
          </Reveal>
        ))}
      </section>

      {/* ── Connected accounts + Upcoming posts ── */}
      <section className="dash-row">
        <Reveal className="card dash-accounts">
          <div className="dash-section__head">
            <h2 className="dash-section__title">Connected Accounts</h2>
            <Link to="/accounts" className="dash-section__link">Manage <ArrowRight size={13} /></Link>
          </div>
          {accounts.length === 0 ? (
            <div className="dash-empty">
              <Share2 size={22} />
              <p>No accounts connected yet.</p>
              <Link to="/accounts" className="btn btn--outline btn--sm">Connect an account</Link>
            </div>
          ) : (
            <div className="dash-accounts__list">
              {accounts.slice(0, 5).map((acc) => (
                <div className="dash-account" key={acc.id}>
                  <span className={`plat-icon ${platformIconClass(acc.platform)}`}>{platformIcon(acc.platform)}</span>
                  <div className="dash-account__info">
                    <span className="dash-account__name">{acc.username || 'Account'}</span>
                    <span className="dash-account__platform">{acc.platform}</span>
                  </div>
                  <span className="badge badge--success">Active</span>
                </div>
              ))}
            </div>
          )}
        </Reveal>

        <Reveal delay={1} className="card dash-posts">
          <div className="dash-section__head">
            <h2 className="dash-section__title">Upcoming &amp; Recent</h2>
            <Link to="/calendar" className="dash-section__link">Calendar <ArrowRight size={13} /></Link>
          </div>
          {loadingPosts ? (
            <div className="dash-posts__list">
              {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 56 }} />)}
            </div>
          ) : recentPosts.length === 0 ? (
            <div className="dash-empty">
              <CalendarClock size={22} />
              <p>No posts yet.</p>
              <Link to="/publish" className="btn btn--outline btn--sm">Schedule content</Link>
            </div>
          ) : (
            <div className="dash-posts__list">
              {recentPosts.map((post) => (
                <div className="dash-post" key={post.id}>
                  {post.hasImage ? (
                    <img className="dash-post__thumb" src={post.imagePreview || ''} alt="" />
                  ) : (
                    <span className="dash-post__thumb dash-post__thumb--empty"><ImageIcon size={16} /></span>
                  )}
                  <div className="dash-post__body">
                    <p className="dash-post__desc">{post.description}</p>
                    <span className="dash-post__time">{post.time}</span>
                  </div>
                  <span className={`badge ${statusBadgeClass(post.status)}`}>{post.status}</span>
                </div>
              ))}
            </div>
          )}
          <Link to="/publish" className="dash-posts__add">+ Schedule new content</Link>
        </Reveal>
      </section>

      {/* ── AI Assistant ── */}
      <Reveal className="card ai-panel">
        <div className="ai-panel__head">
          <span className="ai-panel__badge"><Sparkles size={14} /> AI Assistant</span>
          <button className="ai-panel__refresh" onClick={() => fetchInsight(true)} disabled={insightLoading} title="Refresh insight">
            <RefreshCw size={13} className={insightLoading ? 'spin' : ''} /> Refresh
          </button>
        </div>

        {insightLoading && !insightData && <p className="ai-panel__text ai-panel__text--muted">Generating insight…</p>}
        {!insightLoading && insightError && (
          <p className="ai-panel__text ai-panel__text--muted">
            {insightError.includes('sync') || insightError.includes('No analytics')
              ? 'Connect and sync your accounts to see AI insights.'
              : 'Could not load insights. Try refreshing.'}
          </p>
        )}
        {!insightLoading && insightData && (
          <>
            <p className="ai-panel__text">
              {insightData.insight} <strong>{insightData.recommendation}</strong>
            </p>
            <div className="ai-panel__tags">
              {insightData.hashtags.map((tag, i) => (
                <span className="badge badge--ai" key={`${tag}-${i}`}>{tag}</span>
              ))}
              <span className={`badge ${insightData.cached ? '' : 'badge--success'}`}>
                {insightData.cached ? 'Cached' : 'Fresh'}
              </span>
            </div>
          </>
        )}
        {!insightLoading && !insightData && !insightError && (
          <p className="ai-panel__text ai-panel__text--muted">Connect and sync your accounts to see AI insights.</p>
        )}

        <Link to="/analytics" className="ai-panel__link">View detailed analysis <ArrowRight size={14} /></Link>
      </Reveal>

      {/* ── Engagement chart ── */}
      <Reveal className="card dash-chart">
        <div className="dash-section__head">
          <h2 className="dash-section__title">Engagement by Platform</h2>
          <div className="dash-chart__legend">
            <span><span className="dot" style={{ background: chartCurrent }} /> This week</span>
            <span><span className="dot" style={{ background: chartPrevious }} /> Last week</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData} barGap={6} barCategoryGap="32%">
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
            <XAxis dataKey="platform" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis hide />
            <Tooltip
              cursor={{ fill: gridColor }}
              contentStyle={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                color: 'var(--text-primary)',
                fontSize: '12px',
                boxShadow: 'var(--shadow-md)',
              }}
            />
            <Bar dataKey="current" fill={chartCurrent} radius={[6, 6, 0, 0]} name="This week" />
            <Bar dataKey="previous" fill={chartPrevious} radius={[6, 6, 0, 0]} name="Last week" />
          </BarChart>
        </ResponsiveContainer>
      </Reveal>
    </div>
  );
}
