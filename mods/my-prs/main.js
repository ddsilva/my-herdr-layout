import { View, div } from "gpui-kit";
import { v_flex, h_flex, Scrollbar } from "gpui-base";
import { exec, theme, props, window, checking, appHome, readTextFile } from "herdr";

// Per-machine settings live outside the repo; see config.example.json.
const CONFIG = "my-herdr-layout.local.json";

const openExternal = (target) => exec("sh", ["-c", 'command -v open >/dev/null && open "$1" || xdg-open "$1"', "open", target]);

const ago = (iso) => {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)}h`;
  return `${Math.round(minutes / 1440)}d`;
};

const base64 = (text) => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = Array.from(unescape(encodeURIComponent(text)), (c) => c.charCodeAt(0));
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b = 0, c = 0] = bytes.slice(i, i + 3);
    const n = (a << 16) | (b << 8) | c;
    out += chars[(n >> 18) & 63] + chars[(n >> 12) & 63] + (i + 1 < bytes.length ? chars[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? chars[n & 63] : "=");
  }
  return out;
};

async function readConfig() {
  const text = await readTextFile(`${appHome()}/${CONFIG}`).catch(() => null);
  return text ? JSON.parse(text) : {};
}

async function githubPullRequests({ org }) {
  const filter = org ? ` org:${org}` : "";
  const query = `query { search(query: "is:pr is:open author:@me${filter} sort:updated-desc", type: ISSUE, first: 50) {
    nodes { ... on PullRequest { number title url isDraft updatedAt reviewDecision repository { name }
      commits(last: 1) { nodes { commit { statusCheckRollup { state } } } } } } } }`;
  const result = await exec("gh", ["api", "graphql", "-f", `query=${query}`], { timeout: 30000 });
  if (result.code !== 0) throw new Error(result.stderr.trim() || "gh failed (is it installed and logged in?)");
  const checks = { SUCCESS: "success", FAILURE: "failure", ERROR: "failure", PENDING: "pending", EXPECTED: "pending" };
  const reviews = { APPROVED: "approved", CHANGES_REQUESTED: "changes" };
  return JSON.parse(result.stdout).data.search.nodes.filter((pr) => pr.number).map((pr) => ({
    key: `${pr.repository.name}#${pr.number}`, title: pr.title, url: pr.url, updatedAt: pr.updatedAt,
    review: pr.isDraft ? "draft" : reviews[pr.reviewDecision] ?? "pending",
    ci: checks[pr.commits?.nodes?.[0]?.commit?.statusCheckRollup?.state] ?? null,
  }));
}

async function bitbucketPullRequests({ workspace, email, tokenCommand }) {
  if (!workspace || !email || !tokenCommand) throw new Error("Bitbucket needs workspace, email and tokenCommand in the local config");
  const token = await exec("sh", ["-c", tokenCommand]);
  if (token.code !== 0 || !token.stdout.trim()) throw new Error("tokenCommand printed no token");
  const headers = { Authorization: `Basic ${base64(`${email}:${token.stdout.trim()}`)}`, Accept: "application/json" };
  const get = async (url) => {
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error(`Bitbucket ${response.status} for ${url}`);
    return response.json();
  };
  const user = await get("https://api.bitbucket.org/2.0/user");
  const page = await get(`https://api.bitbucket.org/2.0/workspaces/${encodeURIComponent(workspace)}/pullrequests/${encodeURIComponent(user.uuid)}?state=OPEN&pagelen=50`);
  return page.values.map((pr) => {
    const states = (pr.participants ?? []).map((p) => p.state);
    return {
      key: `${pr.destination?.repository?.name ?? "?"}#${pr.id}`, title: pr.title, url: pr.links.html.href, updatedAt: pr.updated_on,
      review: pr.draft ? "draft" : states.includes("changes_requested") ? "changes" : states.includes("approved") ? "approved" : "pending",
      ci: null,
    };
  });
}

const PROVIDERS = { github: githubPullRequests, bitbucket: bitbucketPullRequests };

export default class PullRequests extends View {
  init(_props, cx) {
    this.prs = []; this.error = null; this.loading = false; this.source = "";
    if (checking()) return;
    this.refresh(cx);
    cx.timer.every(120000, (cx) => { if (window()?.visible) this.refresh(cx); });
  }

  refresh(cx) {
    if (this.loading) return;
    this.loading = true; cx.notify();
    cx.spawn(async (cx) => {
      try {
        const settings = (await readConfig()).prs ?? { provider: "github" };
        const load = PROVIDERS[settings.provider];
        if (!load) throw new Error(settings.provider === "off" ? "PRs are turned off in the local config" : `Unknown PR provider "${settings.provider}"`);
        this.source = settings.provider === "bitbucket" ? `${settings.workspace} · Bitbucket` : settings.org ?? "GitHub";
        this.prs = await load(settings);
        this.error = null;
      } catch (error) {
        this.error = String(error.message ?? error);
      } finally {
        this.loading = false; cx.notify();
      }
    });
  }

  row(pr, t) {
    const [icon, iconColor, ciLabel] = {
      success: ["✓", t.ansi2, "CI passing"], failure: ["✕", t.ansi1, "CI failing"], pending: ["●", t.blocked, "CI running"],
    }[pr.ci] ?? ["–", t.dim, "No CI status"];
    const [reviewLabel, reviewColor] = {
      draft: ["Draft", t.dim], approved: ["Approved", t.ansi2], changes: ["Changes requested", t.ansi1],
    }[pr.review] ?? ["Review pending", t.muted];
    return v_flex().id(`pr-${pr.key}`).px(14).py(8).gap(3).cursor_pointer()
      .hover((s) => s.bg(t.hover)).on_click(() => openExternal(pr.url))
      .child(h_flex().gap(8).items_center()
        .child(div().w(12).flex_none().text_color(iconColor).tooltip(ciLabel).child(icon))
        .child(div().flex_1().min_w(0).truncate().text_color(pr.review === "draft" ? t.muted : t.foreground).child(pr.title)))
      .child(h_flex().pl(20).gap(8).text_size(11).text_color(t.dim)
        .child(div().child(pr.key))
        .child(div().text_color(reviewColor).child(reviewLabel))
        .child(div().flex_1())
        .child(div().child(ago(pr.updatedAt))));
  }

  render(cx) {
    const t = theme(), bare = props()?.bare === true;
    return v_flex().id("prs").size_full().min_h(0).overflow_hidden().text_color(t.foreground).text_size(13)
      .when(!bare, (el) => el.rounded(10).bg(t.background).border_1().border_color(t.border))
      .child(h_flex().h(bare ? 32 : 42).flex_none().px(14).gap(8).items_center().when(bare, (el) => el.text_size(12.5))
        .child(div().font_medium().child("Pull requests"))
        .child(div().px(5).py(1).rounded(4).border_1().border_color(t.border).text_size(10).text_color(t.muted).child(`${this.prs.length} open`))
        .child(div().text_size(11).text_color(t.dim).truncate().child(this.source))
        .child(div().flex_1())
        .child(div().id("prs-refresh").px(6).rounded(5).text_size(11).text_color(t.muted).cursor_pointer().hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => this.refresh(cx)).child(this.loading ? "Refreshing…" : "Refresh")))
      .child(div().flex_1().min_h(0).relative()
        .child(v_flex().id("prs-list").size_full().overflow_y_scroll()
          .children(this.prs.map((pr) => this.row(pr, t)))
          .when(!this.prs.length, (el) => el.child(div().p(14).text_color(this.error ? t.ansi1 : t.dim)
            .child(this.error ?? (this.loading ? "Loading pull requests…" : "No open pull requests")))))
        .child(Scrollbar.vertical("prs-list").viewport_from_layout().absolute().inset_0()))
      .when(Boolean(this.error && this.prs.length), (el) => el.child(div().px(14).pb(8).text_size(11).text_color(t.ansi1).child(this.error)));
  }
}
