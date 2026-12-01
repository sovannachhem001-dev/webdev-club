import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUPABASE_CONFIG_ERROR, supabase } from "../services/supabase";
import { isGenerationSchemaMissing } from "../services/memberGenerations";
import "./Admin.css";

function Admin() {
  const [dashboard, setDashboard] = useState(null);
  const [generations, setGenerations] = useState([]);
  const [defaultGeneration, setDefaultGeneration] = useState(2027);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [generationSchemaMissing, setGenerationSchemaMissing] = useState(false);
  const [showGenerationForm, setShowGenerationForm] = useState(false);
  const [generationValue, setGenerationValue] = useState("");
  const [editingGeneration, setEditingGeneration] = useState(null);
  const [generationError, setGenerationError] = useState("");
  const [savingGeneration, setSavingGeneration] = useState(false);
  const [deletingGeneration, setDeletingGeneration] = useState(null);
  const [updatingDefaultGeneration, setUpdatingDefaultGeneration] = useState(null);
  const [generationActionError, setGenerationActionError] = useState("");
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

      const [
        initialMemberResult,
        generationResult,
        generationSettingsResult,
        messageResult,
        galleryResult,
      ] = await Promise.all([
        supabase.from("members").select("id, role, generation, created_at"),
        supabase
          .from("member_generations")
          .select("generation")
          .order("generation", { ascending: false }),
        supabase
          .from("member_generation_settings")
          .select("default_generation")
          .eq("id", 1)
          .maybeSingle(),
        supabase
          .from("contact_messages")
          .select("id, name, email, message, created_at")
          .order("created_at", { ascending: false }),
        supabase.storage
          .from("gallery")
          .list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } }),
      ]);

      let memberResult = initialMemberResult;
      let missingGenerationSchema = false;
      if (memberResult.error && isGenerationSchemaMissing(memberResult.error)) {
        memberResult = await supabase
          .from("members")
          .select("id, role, created_at");
        if (memberResult.error) throw memberResult.error;
        missingGenerationSchema = true;
      } else if (memberResult.error) {
        throw memberResult.error;
      }
      if (generationResult.error) {
        if (isGenerationSchemaMissing(generationResult.error)) {
          missingGenerationSchema = true;
        } else {
          throw generationResult.error;
        }
      }
      if (generationSettingsResult.error) {
        if (isGenerationSchemaMissing(generationSettingsResult.error)) {
          missingGenerationSchema = true;
        } else {
          throw generationSettingsResult.error;
        }
      }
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
      const generationYears = new Set([2026, 2027]);
      (generationResult.data || []).forEach(({ generation: year }) => {
        const numericYear = Number(year);
        if (Number.isInteger(numericYear)) generationYears.add(numericYear);
      });
      members.forEach((member) => {
        const year = Number(member.generation || (
          member.created_at ? new Date(member.created_at).getUTCFullYear() : 0
        ));
        if (Number.isInteger(year) && year >= 2000 && year <= 9999) {
          generationYears.add(year);
        }
      });
      const generationCounts = [...generationYears]
        .sort((first, second) => second - first)
        .map((year) => ({
          year,
          count: members.filter((member) => Number(member.generation || (
            member.created_at ? new Date(member.created_at).getUTCFullYear() : 0
          )) === year).length,
        }));

      setDashboard({
        memberCount: members.length,
        generationCounts,
        messageCount: messages.length,
        galleryCount: galleryImages.length,
        roles: roleBreakdown,
        memberGrowth,
        hasMemberJoinDates,
        recentMessages: messages.slice(0, 4),
      });
      setGenerations(generationCounts.map(({ year }) => year));
      setDefaultGeneration(
        Number(generationSettingsResult.data?.default_generation) || 2027
      );
      setGenerationSchemaMissing(missingGenerationSchema);
      setError("");
    } catch (requestError) {
      setDashboard(null);
      setGenerationSchemaMissing(false);
      setError(requestError.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    Promise.resolve().then(checkAdmin);
  }, [checkAdmin]);

  async function handleAddGeneration(event) {
    event.preventDefault();
    setGenerationError("");
    const year = Number(generationValue);

    if (!Number.isInteger(year) || year < 2000 || year > 9999) {
      setGenerationError("Enter a valid generation year between 2000 and 9999.");
      return;
    }

    if (year === editingGeneration) {
      setShowGenerationForm(false);
      setEditingGeneration(null);
      return;
    }

    if (generations.includes(year)) {
      setGenerationError(`Generation ${year} already exists.`);
      return;
    }

    setSavingGeneration(true);
    try {
      if (editingGeneration !== null) {
        const { error: renameError } = await supabase.rpc(
          "rename_member_generation",
          {
            old_generation: editingGeneration,
            new_generation: year,
          }
        );
        if (renameError) throw renameError;
      } else {
        const { error: insertError } = await supabase
          .from("member_generations")
          .insert({ generation: year });
        if (insertError) throw insertError;
      }

      setShowGenerationForm(false);
      setGenerationValue("");
      setEditingGeneration(null);
      await checkAdmin();
    } catch (requestError) {
      setGenerationError(requestError.message || "Unable to save generation.");
    } finally {
      setSavingGeneration(false);
    }
  }

  async function handleDeleteGeneration(year) {
    const generation = dashboard?.generationCounts.find((item) => item.year === year);
    if (
      generationSchemaMissing ||
      savingGeneration ||
      updatingDefaultGeneration !== null ||
      !generation ||
      year === defaultGeneration ||
      generation.count > 0
    ) return;

    const confirmed = window.confirm(
      `Delete Generation ${year}? This cannot be undone.`
    );
    if (!confirmed) return;

    setGenerationActionError("");
    setDeletingGeneration(year);
    try {
      const { data, error: deleteError } = await supabase
        .from("member_generations")
        .delete()
        .eq("generation", year)
        .select("generation");
      if (deleteError) throw deleteError;
      if (!data?.length) {
        throw new Error("Generation was not deleted. It may have members assigned.");
      }

      await checkAdmin();
    } catch (requestError) {
      setGenerationActionError(requestError.message || "Unable to delete generation.");
    } finally {
      setDeletingGeneration(null);
    }
  }

  async function handleSetDefaultGeneration(year) {
    if (generationSchemaMissing || year === defaultGeneration) return;

    setGenerationActionError("");
    setUpdatingDefaultGeneration(year);
    try {
      const { data, error: updateError } = await supabase
        .from("member_generation_settings")
        .update({ default_generation: year })
        .eq("id", 1)
        .select("id");
      if (updateError) throw updateError;
      if (!data?.length) {
        throw new Error("Default generation was not updated. Check admin permissions.");
      }

      await checkAdmin();
    } catch (requestError) {
      setGenerationActionError(requestError.message || "Unable to set default generation.");
    } finally {
      setUpdatingDefaultGeneration(null);
    }
  }

  function openGenerationEditor(year) {
    setGenerationError("");
    setEditingGeneration(year);
    setGenerationValue(String(year));
    setShowGenerationForm(true);
  }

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

        {generationSchemaMissing && (
          <div className="admin-schema-warning" role="status">
            <strong>Generation setup is incomplete.</strong>
            <p>
              Run <code>src/supabase/member-generation-settings.sql</code> in
              the Supabase SQL Editor if generation setup already exists, or
              run <code>src/supabase/member-generations.sql</code> for a new
              setup. Generation controls are disabled until the SQL is applied.
            </p>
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

        <section className="admin-panel admin-generations-panel">
          <div className="admin-panel-heading">
            <div>
              <h2><span className="admin-panel-icon" aria-hidden="true">♟</span> Member Generations</h2>
              <p>Manage cohorts and see how many members belong to each year.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setGenerationError("");
                setEditingGeneration(null);
                setGenerationValue("");
                setShowGenerationForm(true);
              }}
              disabled={generationSchemaMissing}
            >
              ＋ Add Generation
            </button>
          </div>
          <p className="admin-generation-note">
            Generation {defaultGeneration} is the public default. Generations
            can be renamed, and only empty, non-default generations can be deleted.
          </p>
          {generationActionError && (
            <p className="admin-generation-action-error" role="alert">
              {generationActionError}
            </p>
          )}
          <div className="admin-generation-list">
            {(dashboard?.generationCounts || []).map(({ year, count }) => (
              <article className="admin-generation-card" key={year}>
                <div>
                  <span>Generation {year}</span>
                  <strong>{count} {count === 1 ? "Member" : "Members"}</strong>
                </div>
                <div className="admin-generation-actions">
                  {year === defaultGeneration ? (
                    <span className="admin-generation-default">Default</span>
                  ) : (
                    <button
                      type="button"
                      className="admin-generation-set-default"
                      onClick={() => handleSetDefaultGeneration(year)}
                      disabled={
                        generationSchemaMissing ||
                        updatingDefaultGeneration !== null ||
                        deletingGeneration !== null ||
                        savingGeneration
                      }
                    >
                      {updatingDefaultGeneration === year ? "Saving..." : "Set default"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="admin-generation-edit"
                    onClick={() => openGenerationEditor(year)}
                    disabled={generationSchemaMissing || savingGeneration || deletingGeneration !== null}
                    aria-label={`Edit Generation ${year}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="admin-generation-delete"
                    onClick={() => handleDeleteGeneration(year)}
                    disabled={
                      generationSchemaMissing ||
                      year === defaultGeneration ||
                      count > 0 ||
                      deletingGeneration !== null ||
                      updatingDefaultGeneration !== null ||
                      savingGeneration
                    }
                    title={
                      year === defaultGeneration
                        ? "Set another default before deleting this generation"
                        : count > 0
                          ? "Move or delete its members before deleting this generation"
                          : `Delete Generation ${year}`
                    }
                    aria-label={`Delete Generation ${year}`}
                  >
                    {deletingGeneration === year ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </article>
            ))}
          </div>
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

        {showGenerationForm && (
          <div
            className="admin-generation-modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !savingGeneration) {
                setShowGenerationForm(false);
              }
            }}
          >
            <section
              className="admin-generation-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="generation-form-title"
            >
              <div className="admin-generation-modal-heading">
                <div>
                  <h2 id="generation-form-title">
                    {editingGeneration === null ? "Add a generation" : "Edit generation"}
                  </h2>
                  <p>
                    {editingGeneration === null
                      ? "This year will be available on the Members page and member form."
                      : "Changing the year also updates members assigned to this generation."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowGenerationForm(false);
                    setEditingGeneration(null);
                  }}
                  disabled={savingGeneration}
                  aria-label="Close generation form"
                >
                  ×
                </button>
              </div>
              <form onSubmit={handleAddGeneration}>
                <label htmlFor="generation-year">Generation year</label>
                <input
                  id="generation-year"
                  type="number"
                  min="2000"
                  max="9999"
                  step="1"
                  placeholder="For example, 2028"
                  value={generationValue}
                  onChange={(event) => setGenerationValue(event.target.value)}
                  required
                />
                {generationError && <p className="admin-generation-form-error" role="alert">{generationError}</p>}
                <div className="admin-generation-form-actions">
                  <button type="submit" disabled={savingGeneration}>
                    {savingGeneration
                      ? editingGeneration === null ? "Adding..." : "Saving..."
                      : editingGeneration === null ? "Add Generation" : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowGenerationForm(false);
                      setEditingGeneration(null);
                    }}
                    disabled={savingGeneration}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </main>
  );
}

export default Admin;
