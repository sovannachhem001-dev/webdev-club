import { useLayoutEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import AdminSidebar from "./AdminSidebar";
import "./AdminLayout.css";
import "./AdminPages.css";

function AdminLayout() {
  const location = useLocation();

  useLayoutEffect(() => {
    document.body.classList.add("admin-dashboard-body");
    return () => document.body.classList.remove("admin-dashboard-body");
  }, []);

  return (
    <div className="admin-dashboard-layout">
      <AdminSidebar />
      <div className="admin-route-content" key={location.pathname}>
        <Outlet />
      </div>
    </div>
  );
}

export default AdminLayout;
