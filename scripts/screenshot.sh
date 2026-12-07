#!/usr/bin/env bash
# Saves preview.png from a throwaway Herdr (own home, own core session) filled with made-up data,
# so no real work ever lands in the picture. macOS only.
#   screenshot.sh [output.png]
set -euo pipefail

REPO=$(cd "$(dirname "$0")/.." && pwd -P)
OUT=${1:-$REPO/preview.png}
DEMO=/tmp/herdr-demo # kept short: the window's socket path has a length limit
PROJECT=$DEMO/acme-web
export HERDR_APP_HOME=$DEMO/home HC_SESSION=herdr-demo
unset HERDR_PANE_ID HC_TERMINAL_ID HC_TERMINAL_SOCKET

APP=""
for candidate in "${HERDR_APP:-}" "$HOME/Applications/Herdr.app" /Applications/Herdr.app; do
  [ -n "$candidate" ] && [ -x "$candidate/Contents/MacOS/Herdr" ] && { APP=$candidate; break; }
done
[ -n "$APP" ] || { echo "Herdr.app not found; set HERDR_APP" >&2; exit 1; }

app_pid=""
cleanup() {
  for terminal in $(hc ls --json 2>/dev/null | python3 -c 'import json,sys; print(" ".join(t["address"] for t in json.load(sys.stdin)["terminals"]))' 2>/dev/null); do
    hc kill "$terminal" >/dev/null 2>&1 || true
  done
  [ -n "$app_pid" ] && kill "$app_pid" 2>/dev/null || true
  hc server stop >/dev/null 2>&1 || true
  rm -rf "$DEMO"
}
trap cleanup EXIT

do_() { local args=${2:-'{}'}; herdr-app do "$1" "$args" >/dev/null; }

rm -rf "$DEMO" && mkdir -p "$HERDR_APP_HOME" "$PROJECT"

# A small made-up project with uncommitted changes, so the Changes panel has a diff to color.
git -C "$PROJECT" init --quiet
mkdir -p "$PROJECT/src/components"
cat > "$PROJECT/src/components/Checkout.tsx" <<'TSX'
import React, { useState } from "react";
import { Button } from "./Button";

// Checkout page: cart items and the order total.
export default function Checkout({ items, onPay }) {
  const [paying, setPaying] = useState(false);
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  const shipping = subtotal > 100 ? 0 : 9.9;

  return (
    <section className="checkout">
      <h2>Your order</h2>
      <p>Subtotal: {subtotal.toFixed(2)}</p>
      <p>Shipping: {shipping.toFixed(2)}</p>
      <Button disabled={paying} onClick={() => { setPaying(true); onPay(); }}>Pay now</Button>
    </section>
  );
}
TSX
git -C "$PROJECT" add -A && git -C "$PROJECT" -c user.name=Demo -c user.email=demo@example.com commit --quiet -m "feat: checkout page"
cat > "$PROJECT/src/components/Checkout.tsx" <<'TSX'
import React, { useState } from "react";
import { Button } from "./Button";
import OrderSummary from "./OrderSummary";
import { useOrderTotals } from "../hooks/useOrderTotals";

// Checkout page: cart items, an optional coupon and the order summary.
export default function Checkout({ items, onPay }) {
  const [paying, setPaying] = useState(false);
  const [coupon, setCoupon] = useState("");
  const { subtotal, discount, total } = useOrderTotals(items, coupon);

  return (
    <section className="checkout">
      <h2>Your order</h2>
      <input value={coupon} placeholder="Coupon code" onChange={(e) => setCoupon(e.target.value)} />
      <OrderSummary subtotal={subtotal} discount={discount} total={total} />
      <Button disabled={paying} onClick={() => { setPaying(true); onPay(total); }}>Pay {total.toFixed(2)}</Button>
    </section>
  );
}
TSX
cat > "$PROJECT/src/components/OrderSummary.tsx" <<'TSX'
type Props = { subtotal: number; discount: number; total: number };

export default function OrderSummary({ subtotal, discount, total }: Props) {
  return (
    <dl className="order-summary">
      <dt>Subtotal</dt><dd>{subtotal.toFixed(2)}</dd>
      {discount > 0 && (<><dt>Discount</dt><dd>-{discount.toFixed(2)}</dd></>)}
      <dt>Total</dt><dd>{total.toFixed(2)}</dd>
    </dl>
  );
}
TSX

# Skip the first-run welcome, start on this layout, and keep the demo quiet.
cat > "$HERDR_APP_HOME/shared.json" <<'JSON'
{ "frame.welcomed": "finished", "layout": "my-layout", "workspace.panels": ["files", "changes"] }
JSON
printf '{ "last_run": "%s", "presented": [] }\n' "$(plutil -extract CFBundleShortVersionString raw "$APP/Contents/Info.plist")" > "$HERDR_APP_HOME/update-notes.json"
cat > "$HERDR_APP_HOME/settings.json" <<'JSON'
{ "sounds": { "enabled": false } }
JSON
cat > "$HERDR_APP_HOME/my-herdr-layout.local.json" <<'JSON'
{ "sync": { "mode": "off" }, "prs": { "provider": "github", "org": "acme" } }
JSON

"$APP/Contents/MacOS/Herdr" >/dev/null 2>&1 &
app_pid=$!
for _ in $(seq 60); do herdr-app status >/dev/null 2>&1 && break; sleep 0.5; done
herdr-app status >/dev/null

"$REPO/scripts/sync.sh" apply --force >/dev/null
sleep 2
do_ layout.switch '{"name":"my-layout"}'

agent() { printf '["%s","%s","%s"]' "$REPO/scripts/demo/agent.sh" "$1" "$REPO/scripts/demo/$2"; }
do_ space.new "{\"name\":\"acme-web\",\"folder\":\"$PROJECT\",\"tab\":\"Release notes 2.4\",\"argv\":$(agent done notes.txt)}"
do_ tab.new "{\"name\":\"Fix flaky upload test\",\"folder\":\"$PROJECT\",\"argv\":$(agent blocked flaky.txt)}"
do_ tab.new "{\"name\":\"Checkout redesign\",\"folder\":\"$PROJECT\",\"argv\":$(agent working checkout.txt)}"
sleep 3
do_ layout.show '{"id":"panel"}'
do_ layout.select '{"stack":"panel-body","child":"changes"}'
sleep 12 # let the "needs you" toast time out

herdr-app shot "$OUT" >/dev/null
echo "saved $OUT"
