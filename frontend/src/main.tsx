import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { App } from "./App";
import { ApprovalPage, parseApprovalHash } from "./approval/ApprovalPage";

/** The WhatsApp approval link opens a page of its own (phone-sized, no menu); everything else is the app. */
function Root() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const approval = parseApprovalHash(hash);
  return approval ? <ApprovalPage key={approval.token} token={approval.token} action={approval.action} /> : <App />;
}

render(<Root />, document.getElementById("app")!);
