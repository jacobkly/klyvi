// @vitest-environment node
import { describe, expect, it } from "vitest";

import { localRedirect } from "./local-redirect";

describe("localRedirect", () => {
  it("sends a 307 with the path as a relative Location", () => {
    const res = localRedirect("/signin?error=link");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/signin?error=link");
  });

  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "home", ""])(
    "sends %j to /home instead of off-site",
    (path) => {
      expect(localRedirect(path).headers.get("location")).toBe("/home");
    }
  );
});
