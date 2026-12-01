import { useEffect, useRef } from "react";

const marker = "dairyflow-navigation";

export function initialNavigation() {
  const state = window.history.state;
  return state?.type === marker ? state : { page: "Home", customer: null, module: "", index: 0 };
}

export function useNavigationHistory({ page, customer, module, loggedIn, setPage, setCustomer, setModule }) {
  const restoring = useRef(false);
  const last = useRef(null);
  const key = JSON.stringify([loggedIn, page, customer?.id, module]);

  useEffect(() => {
    function restore(event) {
      if (event.state?.type !== marker || !loggedIn) return;
      const state = event.state;
      const nextKey = JSON.stringify([loggedIn, state.page, state.customer?.id, state.module]);
      if (nextKey === last.current) return;
      restoring.current = true;
      setPage(state.page);
      setCustomer(state.customer);
      setModule(state.module);
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [loggedIn, setPage, setCustomer, setModule]);

  useEffect(() => {
    if (restoring.current) {
      restoring.current = false;
      last.current = key;
      return;
    }
    if (last.current === key) return;
    const current = window.history.state;
    const state = { type: marker, page, customer, module, index: current?.type === marker ? current.index : 0 };
    const url = loggedIn ? `#/${page.toLowerCase()}${customer ? "/" + customer.id : ""}${page === "Module" ? "/" + encodeURIComponent(module) : ""}` : "#/login";
    if (last.current === null || !loggedIn || current?.page === "Home" && window.location.hash === "#/login") {
      window.history.replaceState(state, "", url);
    } else {
      window.history.pushState({ ...state, index: state.index + 1 }, "", url);
    }
    last.current = key;
  }, [key, page, customer, module, loggedIn]);
}

export function returnToPreviousScreen() {
  if (window.history.state?.type === marker && window.history.state.index > 0) {
    window.history.back();
    return true;
  }
  return false;
}
