
import { useEffect, useState } from "react";
import { SUPABASE_CONFIG_ERROR, supabase } from "../services/supabase";
import { isGenerationSchemaMissing } from "../services/memberGenerations";
import "./Members.css";

const localMemberPhotos = import.meta.glob(
  "../assets/images/members/member*.png",
  { eager: true, import: "default" }
);

function MemberCard({ member }) {
  const [remotePhotoFailed, setRemotePhotoFailed] = useState(false);
  const [localPhotoFailed, setLocalPhotoFailed] = useState(false);
  const initials = (member.name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  const roleClass = (member.role || "member")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const remotePhotoUrl = member.photo_path && supabase
    ? supabase.storage.from("member-photos").getPublicUrl(member.photo_path).data.publicUrl
    : "";
  const localPhotoUrl = localMemberPhotos[
    `../assets/images/members/member${member.id}.png`
  ];
  const photoUrl = remotePhotoUrl && !remotePhotoFailed
    ? remotePhotoUrl
    : localPhotoUrl && !localPhotoFailed
      ? localPhotoUrl
      : "";

  return (
    <article className="member-card" key={member.id}>
      <div className={`member-card-art${photoUrl ? " has-photo" : ""}`}>
        {!photoUrl && (
          <>
            <span className="member-card-code" aria-hidden="true">&lt;/&gt;</span>
            <span className="member-avatar" aria-hidden="true">{initials}</span>
          </>
        )}
        {photoUrl && (
          <img
            className="member-photo"
            src={photoUrl}
            alt={`${member.name || "Member"} profile`}
            loading="lazy"
            onError={() => {
              if (remotePhotoUrl && !remotePhotoFailed) {
                setRemotePhotoFailed(true);
              } else {
                setLocalPhotoFailed(true);
              }
            }}
          />
        )}
      </div>

      <div className="member-card-content">
        <h2>{member.name}</h2>
        <span className={`member-role-badge role-${roleClass}`}>
          <span aria-hidden="true">✦</span>
          {member.role || "Member"}
        </span>
        {member.bio && <p className="member-bio">{member.bio}</p>}
        <div className="member-card-id">
          <span aria-hidden="true">▤</span>
          <span>WDC-{String(member.id).padStart(3, "0")}</span>
        </div>
      </div>
    </article>
  );
}

function Members() {
  const [members, setMembers] = useState([]);
  const [generation, setGeneration] = useState("2027");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [generations, setGenerations] = useState(["2026", "2027"]);

  useEffect(() => {
    let active = true;

    const request = supabase
      ? Promise.all([
          supabase
            .from("members")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("member_generations")
            .select("generation")
            .order("generation", { ascending: false }),
          supabase
            .from("member_generation_settings")
            .select("default_generation")
            .eq("id", 1)
            .maybeSingle(),
        ])
      : Promise.reject(new Error(SUPABASE_CONFIG_ERROR));

    request
      .then(([memberResult, generationResult, settingsResult]) => {
        if (memberResult.error) throw memberResult.error;
        if (generationResult.error && !isGenerationSchemaMissing(generationResult.error)) {
          throw generationResult.error;
        }
        if (settingsResult.error && !isGenerationSchemaMissing(settingsResult.error)) {
          throw settingsResult.error;
        }

        const loadedMembers = memberResult.data || [];
        const years = new Set(["2026", "2027"]);
        (generationResult.data || []).forEach(({ generation: year }) => {
          years.add(String(year));
        });
        loadedMembers.forEach((member) => {
          const year = member.generation || (
            member.created_at
              ? new Date(member.created_at).getUTCFullYear()
              : ""
          );
          if (year) years.add(String(year));
        });

        if (active) {
          const availableGenerations = [...years].sort(
            (first, second) => Number(second) - Number(first)
          );
          const preferredGeneration = String(
            settingsResult.data?.default_generation || "2027"
          );
          setMembers(loadedMembers);
          setGenerations(availableGenerations);
          setGeneration(
            availableGenerations.includes(preferredGeneration)
              ? preferredGeneration
              : availableGenerations.includes("2027")
                ? "2027"
                : availableGenerations[0]
          );
        }
      })
      .catch((error) => {
        if (!active) return;
        console.error("Error loading members:", error.message);
        setError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const getGeneration = (member) =>
    String(member.generation || (
      member.created_at
        ? new Date(member.created_at).getUTCFullYear()
        : ""
    ));
  const visibleMembers = members.filter((member) =>
    getGeneration(member) === generation
  );

  if (loading) {
    return (
      <section className="members-page">
        <div className="members-state" role="status">
          <span className="members-spinner" aria-hidden="true"></span>
          <p>Loading members...</p>
        </div>
      </section>
    );
  }

  return (
    <section className="members-page">
      <header className="members-heading">
        <div>
          <span className="members-eyebrow">OUR COMMUNITY</span>
          <h1>Meet the Members</h1>
          <p className="members-intro">
            Get to know the people learning, building, and growing together.
          </p>
        </div>
        {!error && (
          <div className="members-count">
            <strong>{members.length}</strong>
            <span>{members.length === 1 ? "Member" : "Members"}</span>
          </div>
        )}
      </header>

      <div className="members-generations" role="tablist" aria-label="Member generations">
        {generations.map((year) => {
          const count = members.filter((member) => getGeneration(member) === year).length;
          return (
            <button
              key={year}
              type="button"
              role="tab"
              aria-selected={generation === year}
              className={generation === year ? "active" : ""}
              onClick={() => setGeneration(year)}
            >
              <span>Generation {year}</span>
              <strong>{count}</strong>
            </button>
          );
        })}
      </div>

      {error && (
        <p className="members-error" role="alert">
          Unable to load members: {error}
        </p>
      )}

      <div className="members-container">
        {visibleMembers.length === 0 ? (
          <div className="members-empty">
            <span aria-hidden="true">&lt;/&gt;</span>
            <h2>No Generation {generation} members yet</h2>
            <p>Members assigned to Generation {generation} will appear here.</p>
          </div>
        ) : (
          visibleMembers.map((member) => (
            <MemberCard member={member} key={member.id} />
          ))
        )}
      </div>
    </section>
  );
}

export default Members;
