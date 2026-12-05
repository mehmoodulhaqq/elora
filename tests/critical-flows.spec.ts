
/* ==========================================
   ELORA — CRITICAL FLOW TESTS
   File #67
   ========================================== */

import {
  test,
  expect,
} from "@playwright/test";


// ==========================================
// 1. WELCOME PAGE
// ==========================================

test.describe("Welcome experience", () => {
  test("displays the Elora welcome page", async ({
    page,
  }) => {
    await page.goto("/welcome");

    await expect(
      page.getByRole("heading", {
        name: "Welcome to Elora",
      }),
    ).toBeVisible();

    await expect(
      page.getByRole("link", {
        name: "Create an account",
      }),
    ).toBeVisible();

    await expect(
      page.getByRole("link", {
        name: "Log in",
      }),
    ).toBeVisible();
  });


  test("navigates from welcome to registration", async ({
    page,
  }) => {
    await page.goto("/welcome");

    await page
      .getByRole("link", {
        name: "Create an account",
      })
      .click();

    await expect(page).toHaveURL(/\/register$/);

    await expect(
      page.getByRole("heading", {
        name: "Create your account",
      }),
    ).toBeVisible();
  });


  test("navigates from welcome to login", async ({
    page,
  }) => {
    await page.goto("/welcome");

    await page
      .getByRole("link", {
        name: "Log in",
      })
      .click();

    await expect(page).toHaveURL(/\/login$/);

    await expect(
      page.getByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeVisible();
  });
});


// ==========================================
// 2. LOGIN PAGE
// ==========================================

test.describe("Login experience", () => {
  test("displays the login form", async ({
    page,
  }) => {
    await page.goto("/login");

    await expect(
      page.getByRole("heading", {
        name: "Welcome back",
      }),
    ).toBeVisible();

    await expect(
      page.getByLabel("Email address"),
    ).toBeVisible();

    await expect(
      page.getByLabel("Password"),
    ).toBeVisible();

    await expect(
      page.getByRole("button", {
        name: "Log in",
      }),
    ).toBeVisible();
  });


  test("contains the password recovery link", async ({
    page,
  }) => {
    await page.goto("/login");

    await expect(
      page.getByRole("link", {
        name: "Forgot password?",
      }),
    ).toHaveAttribute("href", "/recover");
  });


  test("navigates to registration", async ({
    page,
  }) => {
    await page.goto("/login");

    await page
      .getByRole("link", {
        name: "Create an account",
      })
      .click();

    await expect(page).toHaveURL(/\/register$/);
  });


  test("requires email and password before submission", async ({
    page,
  }) => {
    await page.goto("/login");

    await expect(
      page.getByLabel("Email address"),
    ).toHaveAttribute("required", "");

    await expect(
      page.getByLabel("Password"),
    ).toHaveAttribute("required", "");
  });
});


// ==========================================
// 3. REGISTRATION PAGE
// ==========================================

test.describe("Registration experience", () => {
  test("displays all registration fields", async ({
    page,
  }) => {
    await page.goto("/register");

    await expect(
      page.getByRole("heading", {
        name: "Create your account",
      }),
    ).toBeVisible();

    await expect(
      page.getByLabel("Email address"),
    ).toBeVisible();

    await expect(
      page.getByLabel("Password", {
        exact: true,
      }),
    ).toBeVisible();

    await expect(
      page.getByLabel("Confirm password"),
    ).toBeVisible();

    await expect(
      page.getByRole("button", {
        name: "Create account",
      }),
    ).toBeVisible();
  });


  test("requires a valid email address", async ({
    page,
  }) => {
    await page.goto("/register");

    await expect(
      page.getByLabel("Email address"),
    ).toHaveAttribute("type", "email");

    await expect(
      page.getByLabel("Email address"),
    ).toHaveAttribute("required", "");
  });


  test("requires passwords of at least eight characters", async ({
    page,
  }) => {
    await page.goto("/register");

    await expect(
      page.getByLabel("Password", {
        exact: true,
      }),
    ).toHaveAttribute("minlength", "8");

    await expect(
      page.getByLabel("Confirm password"),
    ).toHaveAttribute("minlength", "8");
  });


  test("navigates back to login", async ({
    page,
  }) => {
    await page.goto("/register");

    await page
      .getByRole("link", {
        name: "Log in",
      })
      .click();

    await expect(page).toHaveURL(/\/login$/);
  });
});


// ==========================================
// 4. AUTHENTICATED ROUTE PROTECTION
// ==========================================

test.describe("Authentication protection", () => {
  test("redirects unauthenticated users from chats", async ({
    page,
  }) => {
    await page.goto("/chats");

    await expect(page).toHaveURL(/\/welcome$/);

    await expect(
      page.getByRole("heading", {
        name: "Welcome to Elora",
      }),
    ).toBeVisible();
  });


  test("redirects unauthenticated users from profile", async ({
    page,
  }) => {
    await page.goto("/profile");

    await expect(page).toHaveURL(/\/welcome$/);
  });


  test("redirects unauthenticated users from updates", async ({
    page,
  }) => {
    await page.goto("/updates");

    await expect(page).toHaveURL(/\/welcome$/);
  });


  test("redirects unauthenticated users from calls", async ({
    page,
  }) => {
    await page.goto("/calls");

    await expect(page).toHaveURL(/\/welcome$/);
  });
});
