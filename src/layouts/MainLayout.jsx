
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

function MainLayout({ children }) {
  return (
    <div className="public-site">
      <div className="site-cosmic-background" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <Navbar />

      <main className="site-route-content">
        {children}
      </main>

      <Footer />
    </div>
  );
}

export default MainLayout;
