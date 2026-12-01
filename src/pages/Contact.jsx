import { useState } from "react";
import { SUPABASE_CONFIG_ERROR, supabase } from "../services/supabase";
import "./Contact.css";

const contactItems = [
  {
    icon: "mail",
    title: "Email",
    text: "webdevclub@example.com",
    href: "mailto:webdevclub@example.com",
  },
  {
    icon: "clock",
    title: "Response time",
    text: "Usually within 1–2 days",
  },
  {
    icon: "people",
    title: "Community",
    text: "Learn, build, and grow together",
  },
];

const highlights = [
  { icon: "</>", title: "Collaboration", text: "Build projects together" },
  { icon: "✧", title: "Learning", text: "Share knowledge and skills" },
  { icon: "●●●", title: "Community", text: "Grow with fellow developers" },
  { icon: "↗", title: "Innovation", text: "Bring your ideas to life" },
];

function ContactIcon({ name }) {
  const icons = {
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m4 7 8 6 8-6" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    people: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="10" cy="7" r="4" />
        <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    send: (
      <>
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      className="contact-icon-svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}

function Contact() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");

  function handleChange(e) {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!supabase) {
      setStatus(`Error: ${SUPABASE_CONFIG_ERROR}`);
      return;
    }

    setLoading(true);
    setStatus("");

    try {
      const { error } = await supabase
        .from("contact_messages")
        .insert([formData]);

      if (error) throw error;

      setStatus("Message sent successfully!");
      setFormData({ name: "", email: "", message: "" });
    } catch (error) {
      setStatus(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="contact-page">
      <header className="contact-heading">
        <span className="contact-eyebrow">
          <ContactIcon name="mail" />
          Contact us
        </span>
        <h1>
          Get in Touch <span>With Us</span>
        </h1>
        <p>
          Have a question, idea, or want to collaborate? We’d love to hear from
          you.
        </p>
        <span className="contact-heading-accent" aria-hidden="true" />
      </header>

      <div className="contact-layout">
        <aside className="contact-information">
          <h2>Contact Information</h2>
          <p className="contact-card-intro">
            Reach out through any of the following channels.
          </p>

          <div className="contact-details">
            {contactItems.map((item) => {
              const content = (
                <>
                  <span className="contact-detail-icon">
                    <ContactIcon name={item.icon} />
                  </span>
                  <span className="contact-detail-copy">
                    <strong>{item.title}</strong>
                    <span>{item.text}</span>
                  </span>
                </>
              );

              return item.href ? (
                <a className="contact-detail" href={item.href} key={item.title}>
                  {content}
                </a>
              ) : (
                <div className="contact-detail" key={item.title}>
                  {content}
                </div>
              );
            })}
          </div>

          <div className="contact-follow">
            <h3>Let’s build something together</h3>
            <p>
              From learning web development to launching a team project, there’s
              a place for you in our community.
            </p>
          </div>
        </aside>

        <form className="contact-form" onSubmit={handleSubmit}>
          <div className="contact-form-heading">
            <span className="contact-form-icon">
              <ContactIcon name="send" />
            </span>
            <div>
              <h2>Send Us a Message</h2>
              <p>Fill in the form and our team will get back to you.</p>
            </div>
          </div>

          <div className="contact-fields">
            <label className="contact-field">
              <span>
                Full Name <b>*</b>
              </span>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Your full name"
                autoComplete="name"
                required
              />
            </label>

            <label className="contact-field">
              <span>
                Email Address <b>*</b>
              </span>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label className="contact-field contact-field-message">
              <span>
                Message <b>*</b>
              </span>
              <textarea
                name="message"
                value={formData.message}
                onChange={handleChange}
                placeholder="Write your message here..."
                rows="5"
                required
              />
            </label>
          </div>

          <div className="contact-form-actions">
            {status && (
              <p
                className={`contact-status ${
                  status.startsWith("Error:")
                    ? "contact-status-error"
                    : "contact-status-success"
                }`}
                role="status"
              >
                {status}
              </p>
            )}
            <button type="submit" disabled={loading}>
              <ContactIcon name="send" />
              {loading ? "Sending..." : "Send Message"}
            </button>
          </div>
        </form>
      </div>

      <div className="contact-highlights" aria-label="What our community values">
        {highlights.map((item) => (
          <div className="contact-highlight" key={item.title}>
            <span className="contact-highlight-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span>
              <strong>{item.title}</strong>
              <small>{item.text}</small>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default Contact;
