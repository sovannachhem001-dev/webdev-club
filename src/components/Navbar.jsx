
import { useEffect, useState } from "react";
import logo from "../assets/icons/webdev-club-logo.svg";
import { Link, NavLink } from "react-router-dom";
import "./Navbar.css";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { name: "Home", path: "/" },
    { name: "About", path: "/about" },
    { name: "Members", path: "/members" },
    { name: "Gallery", path: "/gallery" },
    { name: "Contact", path: "/contact" },
  ];

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <header className="site-navbar">
      <div className="navbar-container">
        <Link to="/" className="navbar-logo">
          <img
            src={logo}
            alt="WebDev Club"
            className="navbar-logo-image"
          />
        </Link>

        <nav
          id="mobile-navigation"
          className={`navbar-menu ${menuOpen ? "menu-open" : ""}`}
        >
          {navLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.path === "/"}
              onClick={() => {
                if (menuOpen) setMenuOpen(false);
              }}
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
            >
              {link.name}
            </NavLink>
          ))}

          <Link
            to="/contact"
            className="mobile-join-btn"
            onClick={() => setMenuOpen(false)}
          >
            Join Our Club
            <span>↗</span>
          </Link>
        </nav>

        <Link to="/contact" className="navbar-cta">
          Join Our Club
          <span>↗</span>
        </Link>

        <button
          type="button"
          className={`navbar-toggle ${menuOpen ? "toggle-active" : ""}`}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>
    </header>
  );
}

export default Navbar;
