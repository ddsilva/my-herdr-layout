import { run } from "herdr";

export function handleLink(click) {
  const path = click.link.path;
  if (!path) return "pass";
  localStorage.setItem("preview:open", JSON.stringify({ path, at: Date.now() }));
  run("layout.select", { stack: "panel-body", child: "preview" });
  run("layout.show", { id: "panel" });
  return "handled";
}
