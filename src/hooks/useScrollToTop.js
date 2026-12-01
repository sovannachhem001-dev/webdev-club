import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

function useScrollToTop() {
  const { pathname, search } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (navigationType !== "POP") {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [pathname, search, navigationType]);
}

export default useScrollToTop;
