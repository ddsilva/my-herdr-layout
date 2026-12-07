import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, Scrollbar } from "gpui-base";
import { exec, focused, theme, props, window, checking, appHome } from "herdr";

const openExternal = (target) => exec("sh", ["-c", 'command -v open >/dev/null && open "$1" || xdg-open "$1"', "open", target]);
const CACHE = "mods/my-images/.cache";
// Copies new images into the app folder (image() reads only from there) and prints "name width height".
const SYNC = `dir=$1; cache=$2; mkdir -p "$cache"
for f in "$dir"/*; do
  case "$f" in *.png|*.jpg|*.jpeg|*.gif|*.webp) ;; *) continue ;; esac
  name=\${f##*/}
  [ -f "$cache/$name" ] || cp "$f" "$cache/$name"
  if [ ! -f "$cache/$name.size" ]; then
    if command -v sips >/dev/null; then sips -g pixelWidth -g pixelHeight "$f" | awk '/pixelWidth/{w=$2} /pixelHeight/{h=$2} END{print w, h}'
    else file -b "$f" | grep -oE '[0-9]+ ?x ?[0-9]+' | head -1 | tr -d ' ' | tr x ' '; fi > "$cache/$name.size"
  fi
  printf '%s %s\\n' "$name" "$(cat "$cache/$name.size")"
done`;

export default class Images extends View {
  init(_props, cx) {
    this.terminal = null; this.session = null; this.folder = null; this.images = []; this.selected = null;
    this.width = 360; this.note = null;
    if (checking()) return;
    cx.timer.every(4000, (cx) => { if (window()?.visible) this.load(cx); });
  }

  current() {
    const now = focused();
    return now?.terminal ?? now?.agent ?? null;
  }

  load(cx) {
    const terminal = this.current();
    if (!terminal || this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      try {
        if (terminal !== this.terminal) {
          this.terminal = terminal; this.session = null; this.folder = null; this.images = []; this.selected = null;
          const info = await exec("hc", ["get", terminal, "--json"]);
          const session = info.code === 0 ? JSON.parse(info.stdout).labels?.["herdr-mobile-relay.session"] : null;
          if (!session || !/^[0-9a-f-]+$/.test(session)) { this.note = "no-session"; return; }
          this.session = session;
          const found = await exec("sh", ["-c", `ls -d /tmp/claude-$(id -u)/*/${session}/images "\${TMPDIR:-/tmp}"/claude-$(id -u)/*/${session}/images 2>/dev/null | head -1`]);
          this.folder = found.stdout.trim() || null;
        }
        if (!this.folder) { this.note = this.session ? "no-images" : "no-session"; return; }
        const result = await exec("sh", ["-c", SYNC, "sync", this.folder, `${appHome()}/${CACHE}/${this.session}`]);
        this.images = result.stdout.trim().split("\n").filter(Boolean).map((line) => {
          const [name, width, height] = line.split(" ");
          return { name, number: parseInt(name, 10), width: +width || 1, height: +height || 1, path: `${CACHE}/${this.session}/${name}` };
        }).sort((a, b) => a.number - b.number);
        this.note = this.images.length ? null : "no-images";
      } catch (error) {
        this.note = String(error.message ?? error);
      } finally {
        this.loading = false; cx.notify();
      }
    });
  }

  picture(item, width) {
    const height = Math.round(width * item.height / item.width);
    return div().w(width).h(height).flex_none().rounded(6).overflow_hidden().child(image(item.path).w(width).h(height));
  }

  thumb(item, width, t) {
    return v_flex().id(`image-${item.name}`).gap(4).cursor_pointer().on_click((_e, cx) => { this.selected = item.name; cx.notify(); })
      .child(div().rounded(7).border_1().border_color(t.border).hover((s) => s.border_color(t.accent)).child(this.picture(item, width)))
      .child(div().text_size(11).text_color(t.dim).child(`Image #${item.number}`));
  }

  body(t) {
    if (this.note === "no-session") return div().p(14).text_color(t.dim).child("This terminal has no linked Claude session. Restart Claude in it (claude -c) so its images show here.");
    if (this.note === "no-images") return div().p(14).text_color(t.dim).child("No images pasted in this conversation yet.");
    if (this.note) return div().p(14).text_color(t.ansi1).child(this.note);
    const index = this.images.findIndex((item) => item.name === this.selected), open = this.images[index];
    if (open) {
      const step = (id, label, target) => div().id(id).px(8).py(2).rounded(5).border_1().border_color(t.border)
        .when(Boolean(target), (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => { this.selected = target.name; cx.notify(); }))
        .text_color(target ? t.foreground : t.dim).child(label);
      return v_flex().p(14).gap(10)
        .child(h_flex().gap(12).text_size(12).items_center()
          .child(div().id("image-back").text_color(t.accent).cursor_pointer().on_click((_e, cx) => { this.selected = null; cx.notify(); }).child("← All images"))
          .child(div().flex_1())
          .child(step("image-prev", "‹ Previous", this.images[index - 1]))
          .child(div().text_size(11).text_color(t.dim).child(`${index + 1} / ${this.images.length}`))
          .child(step("image-next", "Next ›", this.images[index + 1]))
          .child(div().id("image-preview").text_color(t.muted).cursor_pointer().hover((s) => s.text_color(t.foreground))
            .on_click(() => openExternal(`${this.folder}/${open.name}`)).child("Open")))
        .child(div().text_size(11).text_color(t.dim).child(`Image #${open.number} · ${open.width}×${open.height}`))
        .child(this.picture(open, Math.max(120, this.width - 28)));
    }
    const width = Math.max(100, Math.floor((this.width - 28 - 12) / 2));
    return h_flex().p(14).gap(12).flex_wrap().items_start().children(this.images.map((item) => this.thumb(item, width, t)));
  }

  render(cx) {
    const t = theme(), bare = props()?.bare === true;
    if (this.current() !== this.terminal && !checking()) this.load(cx);
    return v_flex().id("images").size_full().min_h(0).overflow_hidden().text_color(t.foreground).text_size(13)
      .on_size_change((size, cx) => { if (size.width !== this.width) { this.width = size.width; cx.notify(); } })
      .when(!bare, (el) => el.rounded(10).bg(t.background).border_1().border_color(t.border))
      .child(h_flex().h(bare ? 32 : 42).flex_none().px(14).gap(8).items_center().when(bare, (el) => el.text_size(12.5))
        .child(div().font_medium().child("Images"))
        .child(div().px(5).py(1).rounded(4).border_1().border_color(t.border).text_size(10).text_color(t.muted).child(`${this.images.length}`))
        .child(div().flex_1())
        .when(Boolean(this.terminal), (el) => el.child(div().text_size(11).text_color(t.dim).child(this.terminal))))
      .child(div().flex_1().min_h(0).relative()
        .child(div().id("images-list").size_full().overflow_y_scroll().child(this.body(t)))
        .child(Scrollbar.vertical("images-list").viewport_from_layout().absolute().inset_0()));
  }
}
