import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUPABASE_CONFIG_ERROR, supabase } from "../services/supabase";
import "./Admin.css";

function Admin() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const checkAdmin = useCallback(async () => {
    if (!supabase) {
      setError(SUPABASE_CONFIG_ERROR);
      setLoading(false);
      return;
    }

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      const user = sessionData.session?.user;
      if (!user) {
        navigate("/login", { replace: true });
        return;
      }

      const { data: admin, error: adminError } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (adminError) throw adminError;

      if (!admin) {
        navigate("/", { replace: true });
        return;
      }

      const [memberResult, messageResult, galleryResult] = await Promise.all([
        supabase.from("members").select("id, role, created_at"),
        supabase
          .from("contact_messages")
          .select("id, name, email, message, created_at")
          .order("created_at", { ascending: false }),
        supabase.storage
          .from("gallery")
          .list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } }),
      ]);

      if (memberResult.error) throw memberResult.error;
      if (messageResult.error) throw messageResult.error;
      if (galleryResult.error) throw galleryResult.error;

      const members = memberResult.data || [];
      const messages = messageResult.data || [];
      const galleryImages = (galleryResult.data || []).filter(
        (item) =>
          item.name &&
          item.name !== ".emptyFolderPlaceholder" &&
          /\.(jpg|jpeg|png|gif|webp|avif)$/i.test(item.name)
      );
      const monthCounts = new Map();
      const hasMemberJoinDates = members.some((member) => {
        return member.created_at && !Number.isNaN(new Date(member.created_at).getTime());
      });
      members.forEach((member) => {
        if (!member.created_at) return;
        const joinedAt = new Date(member.created_at);
        if (Number.isNaN(joinedAt.getTime())) return;
        const key = `${joinedAt.getUTCFullYear()}-${String(joinedAt.getUTCMonth() + 1).padStart(2, "0")}`;
        monthCounts.set(key, (monthCounts.get(key) || 0) + 1);
      });
      const memberGrowth = Array.from({ length: 7 }, (_, index) => {
        const month = new Date(
          Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 6 + index, 1)
        );
        const key = `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, "0")}`;

        return {
          key,
          label: new Intl.DateTimeFormat("en-US", {
            month: "short",
            timeZone: "UTC",
          }).format(month),
          count: monthCounts.get(key) || 0,
        };
      });
      const roleColors = ["#a855f7", "#3b82f6", "#06b6d4", "#f59e0b"];
      const roleCounts = [...members.reduce((counts, member) => {
        const role = member.role?.trim() || "Member";
        counts.set(role, (counts.get(role) || 0) + 1);
        return counts;
      }, new Map())]
        .sort((first, second) => second[1] - first[1]);
      const visibleRoleCounts = roleCounts.length > 4
        ? [
            ...roleCounts.slice(0, 3),
            ["Other", roleCounts.slice(3).reduce((total, role) => total + role[1], 0)],
          ]
        : roleCounts;
      const roleBreakdown = visibleRoleCounts.map(([name, count], index) => ({
        name,
        count,
        color: roleColors[index],
      }));

      setDashboard({
        memberCount: members.length,
        messageCount: messages.length,
        galleryCount: galleryImages.length,
        roles: roleBreakdown,
        memberGrowth,
        hasMemberJoinDates,
        recentMessages: messages.slice(0, 4),
      });
      setError("");
    } catch (requestError) {
      setDashboard(null);
      setError(requestError.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    Promise.resolve().then(checkAdmin);
  }, [checkAdmin]);

  if (loading) {
    return (
      <div className="admin-loading" role="status">
        <span className="admin-loading-spinner" aria-hidden="true"></span>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  const growth = dashboard?.memberGrowth || [];
  const chartMax = Math.max(
    4,
    Math.ceil(Math.max(0, ...growth.map((month) => month.count)) / 4) * 4
  );
  const chartPoints = growth.map((month, index) => ({
    ...month,
    x: 54 + index * 90,
    y: 145 - (month.count / chartMax) * 120,
  }));
  const chartLine = chartPoints
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const chartArea = chartPoints.length
    ? `${chartLine} L ${chartPoints[chartPoints.length - 1].x} 145 L ${chartPoints[0].x} 145 Z`
    : "";
  const roleTotal = dashboard?.roles.reduce((total, role) => total + role.count, 0) || 0;
  let roleAngle = 0;
  const roleGradient = roleTotal
    ? `conic-gradient(${dashboard.roles.map((role) => {
        const start = roleAngle;
        roleAngle += (role.count / roleTotal) * 360;
        return `${role.color} ${start}deg ${roleAngle}deg`;
      }).join(", ")})`
    : "conic-gradient(#252b43 0deg 360deg)";

  return (
      <main className="admin-page">
        <header className="admin-header">
          <div>
            <p className="admin-eyebrow">CLUB ADMINISTRATION</p>
            <h1>Welcome back, Admin <span aria-hidden="true">👋</span></h1>
            <p>Manage your club, members, and activities in one place.</p>
          </div>
          <button
            type="button"
            className="admin-profile"
            onClick={() => navigate("/admin/members")}
          >
            <span className="admin-profile-avatar">A</span>
            <span><strong>Admin</strong><small>WebDev Club</small></span>
            <span aria-hidden="true">⌄</span>
          </button>
        </header>

        {error && (
          <div className="admin-error" role="alert">
            <strong>Dashboard data is unavailable.</strong>
            <p>{error}</p>
            {!supabase && (
              <p>
                Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel,
                then redeploy.
              </p>
            )}
          </div>
        )}

        <section className="admin-stats" aria-label="Club overview">
          <article className="admin-card">
            <span className="admin-stat-icon admin-stat-blue" aria-hidden="true">♟</span>
            <div><p>Total Members</p><strong>{dashboard?.memberCount ?? "—"}</strong></div>
          </article>
          <article className="admin-card">
            <span className="admin-stat-icon admin-stat-green" aria-hidden="true">✉</span>
            <div><p>Contact Messages</p><strong>{dashboard?.messageCount ?? "—"}</strong></div>
          </article>
          <article className="admin-card">
            <span className="admin-stat-icon admin-stat-purple" aria-hidden="true">▧</span>
            <div><p>Gallery Images</p><strong>{dashboard?.galleryCount ?? "—"}</strong></div>
          </article>
          <article className="admin-card">
            <span className="admin-stat-icon admin-stat-orange" aria-hidden="true">◆</span>
            <div><p>Member Roles</p><strong>{dashboard?.roles.length ?? "—"}</strong></div>
          </article>
        </section>

        <section className="admin-analytics-grid">
          <section className="admin-panel admin-growth-panel">
            <div className="admin-panel-heading">
              <div>
                <h2><span className="admin-panel-icon" aria-hidden="true">↗</span> Member Growth</h2>
                <p>New members by month · last 7 months</p>
              </div>
            </div>
            {dashboard?.hasMemberJoinDates ? (
              <div className="admin-growth-chart">
                <svg
                  viewBox="0 0 640 182"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="New member registrations by month for the last seven months"
                >
                  <defs>
                    <linearGradient id="member-growth-fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#913cff" stopOpacity="0.62" />
                      <stop offset="100%" stopColor="#913cff" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {[0, 1, 2, 3, 4].map((tick) => {
                    const y = 145 - tick * 30;
                    const value = Math.round((chartMax / 4) * tick);
                    return (
                      <g key={tick}>
                        <line x1="48" y1={y} x2="620" y2={y} className="admin-chart-gridline" />
                        <text x="38" y={y + 4} textAnchor="end" className="admin-chart-axis">
                          {value}
                        </text>
                      </g>
                    );
                  })}
                  <path d={chartArea} className="admin-chart-area" />
                  <path d={chartLine} className="admin-chart-line" />
                  {chartPoints.map((point) => (
                    <g key={point.key}>
                      <circle cx={point.x} cy={point.y} r="4" className="admin-chart-point" />
                      <text x={point.x} y="169" textAnchor="middle" className="admin-chart-month">
                        {point.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            ) : (
              <div className="admin-empty-state">
                <span aria-hidden="true">↗</span>
                <p>Member join dates are not available yet.</p>
              </div>
            )}
          </section>

          <section className="admin-panel admin-roles-panel">
            <div className="admin-panel-heading">
              <div>
                <h2><span className="admin-panel-icon" aria-hidden="true">◇</span> Member Roles</h2>
                <p>Current member distribution</p>
              </div>
            </div>
            {dashboard?.memberCount ? (
              <div className="admin-role-overview">
                <div className="admin-role-chart" style={{ background: roleGradient }}>
                  <div>
                    <strong>{dashboard.memberCount}</strong>
                    <span>Members</span>
                  </div>
                </div>
                <ul className="admin-role-legend">
                  {dashboard.roles.map((role) => (
                    <li key={role.name}>
                      <span className="admin-role-name">
                        <i style={{ background: role.color }} />
                        <span>{role.name}</span>
                      </span>
                      <span className="admin-role-count">
                        {role.count} ({Math.round((role.count / roleTotal) * 100)}%)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="admin-empty-state">
                <span aria-hidden="true">◇</span>
                <p>Member roles will appear here when members are added.</p>
              </div>
            )}
          </section>
        </section>

        <section className="admin-dashboard-grid">
          <section className="admin-panel admin-recent-panel">
            <div className="admin-panel-heading">
              <div>
                <h2><span className="admin-panel-icon" aria-hidden="true">✉</span> Recent Messages</h2>
                <p>The latest notes from your community.</p>
              </div>
              <button type="button" onClick={() => navigate("/admin/messages")}>
                View all
              </button>
            </div>

            {dashboard?.recentMessages.length ? (
              <div className="admin-recent-list">
                {dashboard.recentMessages.map((message) => (
                  <article className="admin-recent-message" key={message.id}>
                    <span className="admin-message-avatar">
                      {(message.name || "?").charAt(0).toUpperCase()}
                    </span>
                    <div className="admin-recent-message-copy">
                      <div>
                        <strong>{message.name || "Website visitor"}</strong>
                        <time>
                          {message.created_at
                            ? new Date(message.created_at).toLocaleDateString()
                            : "Date unavailable"}
                        </time>
                      </div>
                      <p>{message.message}</p>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="admin-empty-state">
                <span aria-hidden="true">✉</span>
                <p>{dashboard ? "No messages yet." : "Messages can’t be loaded right now."}</p>
              </div>
            )}
          </section>

          <section className="admin-panel admin-actions-panel">
            <div className="admin-panel-heading">
              <div>
                <h2><span className="admin-panel-icon" aria-hidden="true">⚡</span> Quick Actions</h2>
                <p>Jump to a common task.</p>
              </div>
            </div>
            <div className="admin-actions-grid">
              <button type="button" onClick={() => navigate("/admin/members")}>
                <span className="admin-action-purple" aria-hidden="true">＋</span>
                <span><strong>Manage members</strong><small>Add or update club profiles</small></span>
                <b aria-hidden="true">›</b>
              </button>
              <button type="button" onClick={() => navigate("/admin/gallery")}>
                <span className="admin-action-orange" aria-hidden="true">▧</span>
                <span><strong>Manage gallery</strong><small>Upload and organize photos</small></span>
                <b aria-hidden="true">›</b>
              </button>
              <button type="button" onClick={() => navigate("/admin/messages")}>
                <span className="admin-action-green" aria-hidden="true">✉</span>
                <span><strong>Open messages</strong><small>Review contact requests</small></span>
                <b aria-hidden="true">›</b>
              </button>
              <button type="button" onClick={() => navigate("/")}>
                <span className="admin-action-blue" aria-hidden="true">↗</span>
                <span><strong>View website</strong><small>Open the public club site</small></span>
                <b aria-hidden="true">›</b>
              </button>
            </div>
          </section>
        </section>
      </main>
  );
}

export default Admin;
