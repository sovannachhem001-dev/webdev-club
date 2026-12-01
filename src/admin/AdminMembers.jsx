
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUPABASE_CONFIG_ERROR, supabase } from "../services/supabase";
import { isGenerationSchemaMissing } from "../services/memberGenerations";
import "./AdminMembers.css";

function getMemberSaveError(error) {
  const message = error?.message || "";
  if (
    error?.code === "42703" ||
    (
      /generation/i.test(message) &&
      /column/i.test(message) &&
      /(does not exist|not found|could not find|schema cache)/i.test(message)
    )
  ) {
    return "The members table is missing the generation column. Run src/supabase/member-generations.sql in your Supabase SQL Editor, then try again.";
  }

  return error?.message || "Unable to save member.";
}

function AdminMembers() {
  const navigate = useNavigate();

  const [members, setMembers] = useState([]);
  const [generations, setGenerations] = useState([2026, 2027]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [generationSchemaMissing, setGenerationSchemaMissing] = useState(false);
  const [defaultGeneration, setDefaultGeneration] = useState(2027);

  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [bio, setBio] = useState("");
  const [generation, setGeneration] = useState("2027");
  const [photoPath, setPhotoPath] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [generationFilter, setGenerationFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [viewMode, setViewMode] = useState("list");

  const membersPerPage = 5;

  const fetchMembers = useCallback(async () => {
    try {
      const [memberResult, generationResult, settingsResult] = await Promise.all([
        supabase
          .from("members")
          .select("*")
          .order("id", { ascending: true }),
        supabase
          .from("member_generations")
          .select("generation")
          .order("generation", { ascending: false }),
        supabase
          .from("member_generation_settings")
          .select("default_generation")
          .eq("id", 1)
          .maybeSingle(),
      ]);

      if (memberResult.error) throw memberResult.error;
      if (generationResult.error && !isGenerationSchemaMissing(generationResult.error)) {
        throw generationResult.error;
      }
      if (settingsResult.error && !isGenerationSchemaMissing(settingsResult.error)) {
        throw settingsResult.error;
      }

      const loadedMembers = memberResult.data || [];
      const years = new Set([2026, 2027]);
      (generationResult.data || []).forEach(({ generation: year }) => {
        if (Number.isInteger(Number(year))) years.add(Number(year));
      });
      loadedMembers.forEach((member) => {
        const year = Number(member.generation || (
          member.created_at ? new Date(member.created_at).getUTCFullYear() : 0
        ));
        if (Number.isInteger(year) && year >= 2000 && year <= 9999) years.add(year);
      });

      setMembers(loadedMembers);
      setGenerations([...years].sort((first, second) => second - first));
      const loadedDefault = Number(settingsResult.data?.default_generation) || 2027;
      setDefaultGeneration(loadedDefault);
      setGenerationSchemaMissing(Boolean(generationResult.error || settingsResult.error));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const checkAdmin = useCallback(async () => {
    if (!supabase) {
      setError(SUPABASE_CONFIG_ERROR);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;

      const user = data.session?.user;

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

      await fetchMembers();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }, [fetchMembers, navigate]);

  useEffect(() => {
    Promise.resolve().then(checkAdmin);
  }, [checkAdmin]);

  useEffect(() => {
    if (!photoPreview.startsWith("blob:")) return undefined;
    return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  function clearForm() {
    setName("");
    setRole("");
    setEmail("");
    setBio("");
    setGeneration(String(defaultGeneration));
    setPhotoPath("");
    setPhotoFile(null);
    setPhotoPreview("");
    setEditingId(null);
    setShowMemberForm(false);
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const supportedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!supportedTypes.includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Member photos must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    setError("");
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const memberData = {
      name: name.trim(),
      role: role.trim(),
      email: email.trim() || null,
      bio: bio.trim(),
      generation: Number(generation),
      photo_path: photoPath || null,
    };
    let uploadedPhotoPath = "";

    try {
      if (photoFile) {
        const extension = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
        }[photoFile.type];
        uploadedPhotoPath = `members/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("member-photos")
          .upload(uploadedPhotoPath, photoFile, {
            cacheControl: "3600",
            upsert: false,
            contentType: photoFile.type,
          });
        if (uploadError) throw uploadError;
        memberData.photo_path = uploadedPhotoPath;
      }

      let result;

      if (editingId !== null) {
        result = await supabase
          .from("members")
          .update(memberData)
          .eq("id", editingId);
      } else {
        result = await supabase
          .from("members")
          .insert([memberData]);
      }

      if (result.error) throw result.error;

      if (photoPath && photoPath !== memberData.photo_path) {
        const { error: removeError } = await supabase.storage
          .from("member-photos")
          .remove([photoPath]);
        if (removeError) {
          setError(`Member saved, but the previous photo could not be removed: ${removeError.message}`);
        }
      }

      clearForm();
      setCurrentPage(1);
      await fetchMembers();
    } catch (err) {
      const errorMessage = getMemberSaveError(err);
      if (uploadedPhotoPath) {
        const { error: cleanupError } = await supabase.storage
          .from("member-photos")
          .remove([uploadedPhotoPath]);
        if (cleanupError) {
          console.error("Could not clean up uploaded member photo:", cleanupError.message);
          setError(`${errorMessage} The uploaded photo also could not be removed.`);
        } else {
          setError(errorMessage);
        }
      } else {
        setError(errorMessage);
      }
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(member) {
    setEditingId(member.id);
    setName(member.name);
    setRole(member.role);
    setEmail(member.email || "");
    setBio(member.bio || "");
    setGeneration(String(member.generation || 2027));
    setPhotoPath(member.photo_path || "");
    setPhotoFile(null);
    setPhotoPreview(
      member.photo_path
        ? supabase.storage.from("member-photos").getPublicUrl(member.photo_path).data.publicUrl
        : ""
    );
    setShowMemberForm(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this member?"
    );

    if (!confirmed) return;

    setError("");

    try {
      const { data, error } = await supabase
        .from("members")
        .delete()
        .eq("id", id)
        .select();

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error("Member was not deleted. Check your permissions.");
      }

      const member = members.find((item) => item.id === id);
      if (member?.photo_path) {
        const { error: photoError } = await supabase.storage
          .from("member-photos")
          .remove([member.photo_path]);
        if (photoError) {
          setError(`Member deleted, but their photo could not be removed: ${photoError.message}`);
        }
      }

      if (editingId === id) clearForm();

      await fetchMembers();
    } catch (err) {
      setError(err.message);
    }
  }

  const filteredMembers = members.filter((member) => {
    const search = searchTerm.trim().toLowerCase();

    const matchesSearch =
      (member.name || "").toLowerCase().includes(search) ||
      (member.email || "").toLowerCase().includes(search);

    const matchesRole =
      roleFilter === "All" || member.role === roleFilter;

    const memberStatus = member.status || "Active";
    const matchesStatus =
      statusFilter === "All" || memberStatus === statusFilter;
    const memberGeneration = String(member.generation || (
      member.created_at ? new Date(member.created_at).getUTCFullYear() : ""
    ));
    const matchesGeneration =
      generationFilter === "All" || memberGeneration === generationFilter;

    return matchesSearch && matchesRole && matchesStatus && matchesGeneration;
  });

  const totalPages = Math.ceil(
    filteredMembers.length / membersPerPage
  );

  const startIndex = (currentPage - 1) * membersPerPage;

  const currentMembers = filteredMembers.slice(
    startIndex,
    startIndex + membersPerPage
  );

  const availableRoles = [
    "All",
    ...new Set(members.map((member) => member.role).filter(Boolean)),
  ];

  function handleSearch(value) {
    setSearchTerm(value);
    setCurrentPage(1);
  }

  function handleFilter(value) {
    setRoleFilter(value);
    setCurrentPage(1);
  }

  if (loading) {
    return (
      <div className="members-admin-loading">
        <span aria-hidden="true"></span>
        <p>Loading members...</p>
      </div>
    );
  }

  return (
      <main className="admin-members-page">
        <header className="members-header">
          <div>
            <span className="admin-page-kicker">COMMUNITY MANAGEMENT</span>
            <h1><span className="members-header-icon" aria-hidden="true">♟</span>Members Management</h1>
            <p>Manage all club members, roles, and their information.</p>
          </div>

          <div className="members-header-tools">
            <button
              type="button"
              className="members-bell"
              onClick={() => navigate("/admin/messages")}
              aria-label="Open messages"
            >
              ♢
            </button>
            <button type="button" className="members-profile">
              <span>A</span>
              <strong>Admin</strong>
              <b>⌄</b>
            </button>
          </div>
        </header>

        {error && <p className="members-error">{error}</p>}
        {generationSchemaMissing && (
          <p className="members-schema-warning" role="status">
            Run src/supabase/member-generations.sql for initial setup, or
            src/supabase/member-generation-settings.sql if generation setup
            already exists.
          </p>
        )}

        <section className="members-stat-grid">
          <article className="members-stat-card">
            <span className="members-stat-icon purple">♟</span>
            <div><p>Total Members</p><strong>{members.length}</strong></div>
          </article>
          <article className="members-stat-card">
            <span className="members-stat-icon blue">▱</span>
            <div><p>Students</p><strong>{members.filter((member) => /student/i.test(member.role || "")).length}</strong></div>
          </article>
          {generations.map((year, index) => (
            <article className="members-stat-card" key={year}>
              <span className={`members-stat-icon ${index % 2 ? "violet" : "orange"}`}>
                {String(year).slice(-2)}
              </span>
              <div>
                <p>Generation {year}</p>
                <strong>
                  {members.filter((member) => Number(member.generation || (
                    member.created_at ? new Date(member.created_at).getUTCFullYear() : 0
                  )) === year).length}
                </strong>
              </div>
            </article>
          ))}
        </section>

        <div className="members-toolbar">
          <label className="members-top-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search member by name or email..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </label>
          <div className="members-filters">
            <select
              value={roleFilter}
              onChange={(e) => handleFilter(e.target.value)}
              aria-label="Filter by role"
            >
              {availableRoles.map((item) => (
                <option key={item} value={item}>
                  {item === "All" ? "All Roles" : item}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
            </select>
            <select
              value={generationFilter}
              onChange={(e) => {
                setGenerationFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by generation"
            >
              <option value="All">All Generations</option>
              {generations.map((year) => (
                <option key={year} value={String(year)}>Generation {year}</option>
              ))}
            </select>
            <div className="members-view-toggle">
              <button
                type="button"
                className={viewMode === "list" ? "active" : ""}
                onClick={() => setViewMode("list")}
                aria-label="List view"
              >≡</button>
              <button
                type="button"
                className={viewMode === "grid" ? "active" : ""}
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
              >▦</button>
            </div>
            <button
              type="button"
              className="members-add-button"
              onClick={() => {
                clearForm();
                setShowMemberForm(true);
              }}
            >
              <span aria-hidden="true">＋</span> Add Member
            </button>
          </div>
        </div>

        <section className="members-list-section">
          <div className="members-list-header">
            <div className="members-list-title">
              <span>♟</span>
              <h2>Member Directory</h2>
            </div>
          </div>

          <div className={`members-table ${viewMode === "grid" ? "members-table-grid" : ""}`}>
            {viewMode === "list" && (
              <div className="members-table-head">
                <span>#</span>
                <span>Member</span>
                <span>Role</span>
                <span>Generation</span>
                <span>Joined Date</span>
                <span>Status</span>
                <span>Actions</span>
              </div>
            )}

            {currentMembers.length === 0 ? (
              <p className="members-empty">No matching members found.</p>
            ) : (
              currentMembers.map((member, index) => {
                const status = member.status || "Active";
                const joinedDate = member.created_at
                  ? new Date(member.created_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "2-digit",
                      year: "numeric",
                    })
                  : "Not available";
                const photoUrl = member.photo_path
                  ? supabase.storage.from("member-photos").getPublicUrl(member.photo_path).data.publicUrl
                  : "";

                return (
                  <article className="member-item" key={member.id}>
                    {viewMode === "list" && (
                      <span className="member-index">{startIndex + index + 1}</span>
                    )}
                    <div className="member-identity">
                      {photoUrl ? (
                        <>
                          <img
                            className="member-avatar member-avatar-image"
                            src={photoUrl}
                            alt={`${member.name || "Member"} profile`}
                            onError={(event) => {
                              event.currentTarget.hidden = true;
                              event.currentTarget.nextElementSibling.hidden = false;
                            }}
                          />
                          <span className="member-avatar member-avatar-fallback" hidden>
                            {(member.name || "?").charAt(0).toUpperCase()}
                          </span>
                        </>
                      ) : (
                        <span className="member-avatar">
                          {(member.name || "?").charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="member-identity-copy">
                        <strong className="member-name">{member.name}</strong>
                        <span className="member-email">{member.email || "No email"}</span>
                      </span>
                    </div>
                    <span className={`member-role role-${(member.role || "").toLowerCase().replace(/\s+/g, "-")}`}>
                      {member.role}
                    </span>
                    <span className="member-generation">
                      Generation {member.generation || "2026"}
                    </span>
                    <span className="member-date">{joinedDate}</span>
                    <span className={`member-status ${status === "Pending" ? "pending" : "active"}`}>
                      <i></i>{status}
                    </span>
                    <div className="member-item-actions">
                      <button
                        className="member-edit-btn"
                        onClick={() => handleEdit(member)}
                        aria-label={`Edit ${member.name}`}
                      >✎</button>
                      <button
                        className="member-delete-btn"
                        onClick={() => handleDelete(member.id)}
                        aria-label={`Delete ${member.name}`}
                      >🗑</button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {filteredMembers.length > 0 && (
            <div className="members-table-footer">
              <p className="members-pagination-info">
                Showing {startIndex + 1}–
                {Math.min(
                  startIndex + membersPerPage,
                  filteredMembers.length
                )}{" "}
                of {filteredMembers.length} members
              </p>
              {totalPages > 1 && (
                <div className="members-pagination">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((page) => page - 1)}
                    aria-label="Previous page"
                  >
                    ‹
                  </button>
                  {Array.from({ length: totalPages }, (_, index) => (
                    <button
                      key={index + 1}
                      className={currentPage === index + 1 ? "active" : ""}
                      onClick={() => setCurrentPage(index + 1)}
                      aria-label={`Page ${index + 1}`}
                      aria-current={currentPage === index + 1 ? "page" : undefined}
                    >
                      {index + 1}
                    </button>
                  ))}
                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((page) => page + 1)}
                    aria-label="Next page"
                  >
                    ›
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {showMemberForm && (
          <div
            className="members-modal-overlay"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) clearForm();
            }}
          >
            <section
              className="members-form-section members-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="member-form-title"
            >
              <div className="members-modal-heading">
                <div>
                  <h2 id="member-form-title">
                    {editingId !== null ? "Edit Member" : "Add New Member"}
                  </h2>
                  <p>Manage the member profile shown on the public website.</p>
                </div>
                <button type="button" onClick={clearForm} aria-label="Close member form">×</button>
              </div>

              <form className="members-form" onSubmit={handleSubmit}>
                <div className="members-form-grid">
                  <label>
                    <span>Name</span>
                    <input
                      type="text"
                      placeholder="Member name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    <span>Role</span>
                    <input
                      type="text"
                      placeholder="Student, Core Team, Advisor..."
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      required
                    />
                  </label>
                </div>

                <label>
                  <span>Generation</span>
                  <select
                    value={generation}
                    onChange={(e) => setGeneration(e.target.value)}
                    required
                  >
                    {generations.map((year) => (
                      <option key={year} value={String(year)}>
                        Generation {year}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Email</span>
                  <input
                    type="email"
                    placeholder="Member email (optional)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>

                <label>
                  <span>Bio</span>
                  <textarea
                    placeholder="Short member bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </label>

                <div className="member-photo-field">
                  <span className="member-photo-label">Profile photo</span>
                  <div className="member-photo-picker">
                    {photoPreview ? (
                      <img src={photoPreview} alt="Member profile preview" />
                    ) : (
                      <span className="member-photo-placeholder" aria-hidden="true">
                        {(name || "?").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <label className="member-photo-select">
                      <span>{photoPreview ? "Change photo" : "Choose photo"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoChange}
                      />
                    </label>
                    {photoPreview && (
                      <button
                        type="button"
                        className="member-photo-remove"
                        onClick={() => {
                          setPhotoPath("");
                          setPhotoFile(null);
                          setPhotoPreview("");
                        }}
                      >
                        Remove photo
                      </button>
                    )}
                  </div>
                  <small>JPG, PNG, or WebP. Maximum file size: 5 MB.</small>
                </div>

                <div className="members-form-actions">
                  <button type="submit" disabled={saving}>
                    {saving
                      ? "Saving..."
                      : editingId !== null
                        ? "Update Member"
                        : "Add Member"}
                  </button>
                  <button
                    type="button"
                    className="cancel-member-btn"
                    onClick={clearForm}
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

export default AdminMembers;
