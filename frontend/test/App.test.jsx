import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import App from "../src/App";

const asha = { id: "1", name: "Asha", email: "asha@example.com" };

// Answers each API path with [status, body] and records the calls.
function mockApi(routes) {
  const fetch = vi.fn(async (url) => {
    const [status, body] = routes[url];
    return new Response(JSON.stringify(body), { status });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function open(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("home page reports the API status", async () => {
  mockApi({ "/api/health/ready": [503, {}] });
  open("/");
  expect(await screen.findByText("unavailable")).toBeTruthy();
});

test("logging in once stores the token and opens the profile", async () => {
  const fetch = mockApi({ "/api/user/login": [200, { token: "abc", user: asha }] });
  open("/login");
  await userEvent.type(screen.getByLabelText("Email"), asha.email);
  await userEvent.type(screen.getByLabelText("Password"), "Str0ng!pass");
  await userEvent.click(screen.getByRole("button", { name: "Log in" }));

  expect(await screen.findByText("Asha")).toBeTruthy();
  expect(localStorage.getItem("token")).toBe("abc");
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("a failed login shows the server's message", async () => {
  mockApi({ "/api/user/login": [401, { error: "Wrong email or password." }] });
  open("/login");
  await userEvent.type(screen.getByLabelText("Email"), asha.email);
  await userEvent.type(screen.getByLabelText("Password"), "nope");
  await userEvent.click(screen.getByRole("button", { name: "Log in" }));

  expect((await screen.findByRole("alert")).textContent).toBe("Wrong email or password.");
});

test("an expired session returns to the login page", async () => {
  localStorage.setItem("token", "expired");
  mockApi({ "/api/user/profile": [401, { error: "Please log in." }] });
  open("/profile");
  expect(await screen.findByRole("heading", { name: "Log in" })).toBeTruthy();
  expect(localStorage.getItem("token")).toBeNull();
});
