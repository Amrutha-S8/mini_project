import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { App } from "./App";
import { ApprovalPage, parseApprovalHash } from "./approval/ApprovalPage";
import { PairPage, parsePairHash } from "./approval/PairPage";

/** The WhatsApp approval link and one-time phone pairing link open phone-sized pages of their own; everything else is the app. */
function Root() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const approval = parseApprovalHash(hash);
  if (approval) return <ApprovalPage key={approval.token} token={approval.token} />;
  const pair = parsePairHash(hash);
  return pair ? <PairPage key={pair.code} code={pair.code} /> : <App />;
}

render(<Root />, document.getElementById("app")!);
