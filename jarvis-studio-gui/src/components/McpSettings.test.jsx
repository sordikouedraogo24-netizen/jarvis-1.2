import { act, create } from "react-test-renderer";
import { expect, it, vi } from "vitest";
import McpSettings from "./McpSettings";
import { McpClient } from "../brain/remote/mcp";
import { fakeMcp, memoryStore, memoryTokens } from "../brain/remote/mcp.fake";

const words = (node) =>
  typeof node === "string"
    ? node
    : Array.isArray(node)
      ? node.map(words).join("")
      : (node?.children || []).map(words).join("");

function client(opts = {}) {
  const fake = fakeMcp(opts);
  const tokens = memoryTokens();
  const mcp = new McpClient(memoryStore(), tokens, { fetch: fake.fetch });
  return { fake, mcp, tokens };
}

async function render(mcp) {
  let view;
  await act(async () => {
    view = create(<McpSettings mcp={mcp} />);
  });
  return view;
}

const input = (view, label) => view.root.findByProps({ "aria-label": label });
const button = (view, text) =>
  view.root.findAll((n) => n.type === "button" && words(n.children) === text)[0];

it("shows nothing on a build without the client", async () => {
  expect((await render(null)).toJSON()).toBeNull();
});

it("adds a server switched off, sending nothing and never showing the token back", async () => {
  const { mcp, fake, tokens } = client({ token: "tok-123" });
  const view = await render(mcp);
  expect(words(view.toJSON())).toContain("No servers yet.");
  await act(async () => {
    input(view, "Nom du serveur").props.onChange({ target: { value: "Notes" } });
    input(view, "Adresse du serveur").props.onChange({
      target: { value: "https://notes.example.com/mcp" },
    });
    input(view, "Jeton du serveur").props.onChange({ target: { value: "tok-123" } });
  });
  await act(async () => {
    button(view, "Ajouter le serveur").props.onClick();
    await vi.waitFor(() => expect(mcp.servers()).toHaveLength(1));
  });
  const text = words(view.toJSON());
  expect(text).toContain("Notes");
  expect(text).toContain("Off. https://notes.example.com/mcp (with a token)");
  expect(text).not.toContain("tok-123");
  expect(input(view, "Jeton du serveur").props.value).toBe("");
  expect(view.root.findByProps({ role: "switch" }).props.checked).toBe(false);
  expect(tokens.map.size).toBe(1);
  expect(fake.requests).toEqual([]);
});

it("says why an address was refused", async () => {
  const { mcp } = client();
  const view = await render(mcp);
  await act(async () => {
    input(view, "Nom du serveur").props.onChange({ target: { value: "Notes" } });
    input(view, "Adresse du serveur").props.onChange({ target: { value: "http://example.com/" } });
  });
  await act(async () => {
    button(view, "Ajouter le serveur").props.onClick();
  });
  await vi.waitFor(() => expect(words(view.toJSON())).toContain("https://"));
  expect(mcp.servers()).toEqual([]);
});

it("Test lists tools as read-only, may change and refused, with why", async () => {
  const { mcp } = client();
  await mcp.add({ label: "Notes", url: "https://notes.example.com/mcp" });
  const view = await render(mcp);
  await act(async () => {
    view.root.findByProps({ role: "switch" }).props.onChange({ target: { checked: true } });
  });
  expect(mcp.servers()[0].enabled).toBe(true);
  await act(async () => {
    button(view, "Test").props.onClick();
    await vi.waitFor(() => expect(mcp.snapshot().servers[0].status).toBe("ready"));
  });
  const text = words(view.toJSON());
  expect(text).toContain("Lecture seule : s’exécute sans demander");
  expect(text).toContain("search_notes");
  expect(text).toContain("Peut modifier quelque chose : JARVIS te demande d’abord");
  expect(text).toContain("add_note");
  expect(text).toContain("Refused");
  expect(text).toContain("query_db: argument \"filter\": nested objects aren't supported");

  await act(async () => {
    button(view, "Remove").props.onClick();
    await vi.waitFor(() => expect(mcp.servers()).toEqual([]));
  });
  expect(words(view.toJSON())).toContain("No servers yet.");
});
