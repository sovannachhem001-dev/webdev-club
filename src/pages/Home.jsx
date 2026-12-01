
import { Link } from "react-router-dom";
import PhotoSlideshow from "../components/PhotoSlideshow";
import "./Home.css";

function Home() {
  return (
    <div className="home">

      {/* Hero Section */}
      <section className="hero">
        <PhotoSlideshow />
        <div className="hero-content">
          <h1>
            WebDev <span>Club</span>
          </h1>

          <p className="hero-tagline">Learn <span>•</span> Build <span>•</span> Share <span>•</span> Grow</p>
          <p className="hero-description">
            A student club for web development, technology, and innovation.
          </p>

          <div className="hero-actions">
            {/* <a href="#activities" className="hero-btn">
              Explore Activities
            </a> */}
            <Link to="/contact" className="hero-btn hero-btn-secondary">
              Join Us
            </Link>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section className="section" id="activities">
        <span className="section-eyebrow">Why join us</span>
        <h2>About Our Club</h2>

        <p>
          WebDev Club is a community where students
          learn web development, share knowledge,
          collaborate, and create real-world projects.
        </p>

        <div className="club-values">
          <div>
            <span>01</span>
            <h3>Practical Learning</h3>
            <p>Learn through hands-on sessions, challenges, and guided projects.</p>
          </div>
          <div>
            <span>02</span>
            <h3>Team Collaboration</h3>
            <p>Work with peers, exchange ideas, and experience real development workflows.</p>
          </div>
          <div>
            <span>03</span>
            <h3>Career Growth</h3>
            <p>Build confidence and a portfolio that demonstrates what you can create.</p>
          </div>
        </div>
      </section>

      {/* Activities Section */}
      <section className="section">
        <h2>What We Do</h2>

        <p>Explore our activities and opportunities.</p>

        <div className="activity-grid">

          <div className="activity-card">
            <h3>💻 Web Development</h3>
            <p>
              Learn HTML, CSS, JavaScript, React,
              and modern web technologies.
            </p>
          </div>

          <div className="activity-card">
            <h3>🚀 Team Projects</h3>
            <p>
              Work together and build real-world
              websites and applications.
            </p>
          </div>

          <div className="activity-card">
            <h3>🎓 Workshops</h3>
            <p>
              Join workshops, share knowledge,
              and improve your technical skills.
            </p>
          </div>

        </div>
      </section>

    </div>
  );
}

export default Home;
