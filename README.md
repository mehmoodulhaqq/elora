# Elora

**Elora** is a full-stack, real-time messaging and communication web application inspired by the feature experience of WhatsApp. It is intended to feel like a complete, polished consumer messaging product—not a small chat demo.

> **Project status:** Initial implementation files have been created. The project is now entering an audit, correction, integration, and testing stage. The presence of a file does not mean its feature is complete or production-ready. Verify the actual code before making claims about implementation status.

---

## 1. Product vision

Build a responsive communication application where people can:

- Communicate through private one-to-one and group conversations.
- Exchange real-time text messages, media, files, and voice notes.
- Make one-to-one and group audio/video calls.
- Share temporary photo, video, and text updates.
- Discover users, manage friends, and customize their profiles.
- Personalize the app and individual conversations.
- Receive useful in-app and browser push notifications.
- Use **Elora AI** as an application guide and invoke it in conversations when explicitly requested.

WhatsApp is a feature reference only. Elora must have its own brand, visual identity, interaction design, and implementation. It is **not** a CRM, SaaS workspace, freelancer tool, project-management product, or clone of WhatsApp's proprietary implementation.

## 2. Technology stack and architecture

### Core stack

| Area                      | Technology                                |
| ------------------------- | ----------------------------------------- |
| Web framework             | Next.js 16.5                              |
| UI library                | React 19.3                                |
| Language                  | TypeScript                                |
| Styling                   | Tailwind CSS v4                           |
| Backend application layer | Next.js Server Actions and Route Handlers |
| Database                  | Supabase PostgreSQL                       |
| Authentication            | Supabase Auth                             |
| Realtime                  | Supabase Realtime                         |
| File and media storage    | Supabase Storage                          |
| Voice/video transport     | WebRTC                                    |
| Hosting/deployment target | Vercel                                    |
| Testing                   | Vitest and Playwright                     |

Use the versions and dependencies in the repository's `package.json` and lockfile as the source of truth if they differ from this planning document.

### Architecture principles

- Keep the application in the Next.js project. Do not introduce Express, Socket.IO, MongoDB, Firebase, or Redis by default.
- Use Supabase for PostgreSQL, authentication, realtime subscriptions, and object storage.
- Use Next.js Server Actions and Route Handlers for trusted server-side operations and API endpoints.
- Use Supabase Realtime for live application updates such as messages, presence-related updates, and in-app notification changes where appropriate.
- Use WebRTC for audio/video media. Group calling may need an SFU service and TURN infrastructure; do not assume peer-to-peer mesh alone will scale.
- Keep provider credentials and privileged secrets on the server. Never expose secrets through `NEXT_PUBLIC_` variables or client bundles.
- Enforce authorization on the server and with database Row Level Security (RLS). Hiding a button in the UI is not authorization.
- Prefer shared, typed validation and error-handling utilities over duplicated ad hoc checks.
- Keep components responsive, accessible, theme-aware, and consistent with the shared design system.

### Backend request flow

A typical trusted data operation should follow this pattern:

1. The client invokes a Server Action or Route Handler.
2. The server obtains and validates the authenticated user/session.
3. Input is validated on the server.
4. Authorization and conversation/resource membership are checked.
5. The server performs the permitted database or storage operation.
6. The client receives a safe, typed result and updates the interface.
7. Realtime informs other authorized connected clients when appropriate.

Never trust user IDs, conversation membership, role claims, or resource paths supplied by the browser without checking them on the server.

## 3. Main application navigation

The app has **exactly four main navigation destinations**, in this order:

1. **Chats** — private and group conversations, user/chat search, message history, attachments, voice notes, and chat customization.
2. **Calls** — incoming, outgoing, and missed call history, with ways to start calls.
3. **Updates** — friends' stories/statuses, the user's own updates, friend requests, and friends list/count.
4. **Profile & Settings** — profile, account/security, privacy, appearance, notification, and help settings.

Notification center access belongs in the application shell or an appropriate panel. It must not become a fifth main navigation destination.

## 4. Feature requirements

This section describes the intended product scope. Codex must compare it with the actual repository and distinguish implemented, partially implemented, missing, and intentionally deferred work.

### 4.1 Authentication and account lifecycle

- Register with email/password or Google sign-in.
- Email/password registration requires email verification before the authenticated experience is available.
- Login, logout, password recovery, and reset flows.
- Secure authentication callback/session handling.
- Users choose a unique, searchable username after authentication and email verification.
- Display name is separate from username. If no display name is set, use the username as the fallback.
- Users can change their username subject to availability and defined validation rules.
- Profile photo, display name, and About setup are optional during onboarding; users can skip these steps.
- Account settings should support email/account security actions, active sessions/devices where implemented, logout, and account deletion.
- Sensitive account changes and account deletion require deliberate confirmation and appropriate re-authentication.

### 4.2 Chats and messaging

- Private one-to-one conversations.
- Group conversations.
- Real-time message delivery and persistent message history.
- Reply to messages.
- Forward messages.
- Edit and delete messages.
- Emoji reactions and animated reaction feedback.
- Search messages within a conversation.
- Search existing conversations and registered users by username from the Chats screen.
- Pin messages and pin/archive conversations.
- Unread message indicators.
- Sent, delivered, and read states where supported by the data model and privacy settings.
- Voice-message recording, sending, playback, and playback controls.
- Attachment previews, uploads, and downloads.
- Search shared content and locate relevant media/files/links.
- Conversation information panel with shared photos, videos, documents, files, and links.
- Delete a conversation from the user's chat list.
- Clear conversation history with explicit, accurately described behavior.
- Private per-conversation nickname for another user. Only the user who sets the nickname sees it.
- Conversation-specific notification preferences and sounds.

**Explicitly out of scope for the current plan:** message formatting and disappearing messages.

### 4.3 Friends, discovery, and groups

- Search registered users by username.
- View public user profiles and send friend requests.
- Send, accept, reject, and cancel friend requests.
- Maintain a friends list and show the total friends count on Updates.
- Unfriend and block/unblock users.
- Create group conversations.
- Add and remove group members.
- Group owners and administrators.
- Member permissions and group administration controls.
- Group name, image, and description.
- Group invitation links.

A separate phone-contact synchronization feature is not required for the initial scope.

### 4.4 Updates / Stories

- Share photo, video, and text status updates.
- Status updates expire after 24 hours.
- View other users' updates.
- Story/status visibility and privacy controls.
- Viewer information where appropriate.
- Visually engaging story layouts, backgrounds, reactions, and effects.
- Story replies/reactions and exact audience behavior should follow the final product policy once decided.

### 4.5 Audio and video calls

- One-to-one audio calls.
- One-to-one video calls.
- Group audio/video calls.
- Incoming-call screen with accept/reject actions.
- Microphone mute/unmute.
- Camera on/off.
- Camera switching where supported.
- Screen sharing.
- Call duration and connection status.
- Call history, including missed calls.
- Call notifications.
- Reconnection and network-failure handling.

Use WebRTC for media transport. Evaluate TURN and an SFU for reliable connectivity and group calls. The final SFU/provider and supported group-size target remain implementation decisions. Do not represent calling as production-ready until real browser/device testing has been completed.

### 4.6 User profiles and identity

- Profile photo upload, change, and removal.
- Display name and About/Bio editing.
- Optional profile banner/cover.
- Expressive profile presentation: frames, themed borders, badges, and animated profile pictures where technically and safely supported.
- If a user has no uploaded photo/banner, generate a distinctive deterministic appearance from a stable account seed. It must remain consistent across chats, groups, calls, and profiles rather than changing randomly.
- Online/offline presence.
- Last-seen and profile visibility privacy controls.
- Open a profile preview/panel by selecting a person's name or avatar.
- View mutual groups where appropriate.
- Keep user identity and generated appearance consistent throughout the app.

### 4.7 Global themes and per-chat customization

- Provide **exactly 12 selectable global application themes**.
- Six established theme directions:
  - Default — balanced light surfaces with a blue-violet accent.
  - Midnight — dark navy surfaces with violet accents.
  - Forest — muted green surfaces and accents.
  - Rose — soft rose/pink surfaces and deeper rose accents.
  - Sunset — warm peach/orange surfaces and accents.
  - Lavender — pale lavender surfaces with violet accents.
- Six additional distinct themes must be designed and named during the visual-design phase.
- The initial launch/default theme is intentionally undecided until the full visual identity is designed.
- Use shared semantic CSS variables/design tokens for backgrounds, surfaces, text, borders, buttons, inputs, navigation, message bubbles, focus states, and overlays.
- Persist the selected global theme per account across sessions/devices. One user's theme must never change another user's theme.
- Global theme and per-conversation appearance are separate preferences.
- Users can customize an individual chat's wallpaper, bubble colors/gradients, and accents without changing other users' view.
- Preview changes, provide reset-to-default, and preserve explicit per-chat customization when the global theme changes.
- Support reduced-motion preferences and accessible contrast across every theme.

### 4.8 Conversation wallpapers

- Provide an initial gallery of **30 distinct curated photographic/artistic wallpapers**, not repeated patterns:
  - Nature & Landscapes — 6
  - Textures — 5
  - Minimal & Aesthetic — 5
  - Abstract & Artistic — 5
  - Architecture & Urban — 4
  - Space & Dreamy — 5
- These category counts must total exactly 30.
- Use the official Unsplash API as the selected source for the curated gallery.
- Curate and pin the selected photo IDs and metadata so the gallery does not change randomly on each visit.
- Gallery includes category filters, thumbnail grid, full preview, Apply, Recently Used, and Restore Default.
- Support custom wallpaper uploads with preview and appropriate validation/progress/error states.
- Keep Unsplash access server-side. `UNSPLASH_ACCESS_KEY` belongs in server-only `.env.local`; `.env.example` may list the variable name but never a secret value.
- The planned integration points are `src/lib/unsplash.ts` (server-only helper), `src/app/api/wallpapers/route.ts` (API route), `src/components/appearance.tsx` (gallery UI), and `src/lib/appearance.ts` (catalog/category metadata and appearance preferences).
- Follow current Unsplash API terms and guidelines, including hotlinking, attribution, download tracking where required, caching, rate limits, and production approval. Do not download/re-host images unless the applicable terms permit it.
- Use Supabase Storage for user-uploaded wallpapers through the shared storage layer.

### 4.9 Notifications

- In-app notifications for new messages, friend requests, group invitations, story activity where appropriate, incoming calls, and missed calls.
- A polished notification center/panel with designed cards, sender/group avatars or relevant icons, readable timestamps, unread states, and clear navigation actions.
- Distinct but consistent notification treatments for messages, calls, friend requests, groups, and stories.
- Responsive desktop and mobile behavior.
- Loading, empty, unread/read, grouped activity, pagination, and failure states where appropriate.
- Persist in-app notification records in PostgreSQL and use Supabase Realtime to update the active interface.
- **Supabase Realtime alone does not deliver operating-system/browser push notifications.**
- Browser push should be opt-in and permission-gated, using a Service Worker and browser Push API with a server-side sender (for example, Web Push with VAPID or FCM). The final delivery option remains to be selected.
- Store subscriptions securely, support unsubscribe/revocation, and handle expired subscriptions.
- Notification clicks should route to the relevant conversation, call context, or Updates request when the session is valid.
- Respect global preferences, per-chat mute settings, and browser/device permissions.
- Distinguish incoming-call alerts from ordinary message notifications.
- If push is denied or unavailable, in-app notifications must still work while the app is open.
- Do not use native JavaScript `alert()` dialogs for routine notifications or feedback.

### 4.10 Elora AI

Elora AI is the built-in AI assistant identity within the Elora product. It is not a separate application.

**Application-guide experience**

- Elora AI should be available to every account, including newly created accounts.
- It helps users understand chats, friends, groups, calls, stories, profiles, privacy, settings, and customization.
- Ground its answers in reliable Elora-specific instructions/documentation.
- Use the normal chat/conversation experience and existing message storage where practical.
- Keep AI requests on the backend. Never expose provider API keys in the browser.
- Stream responses where supported and provide loading, failure, timeout, rate-limit, and retry states.
- Keep AI code and large dependencies out of the initial bundle when not needed.
- Provider/model, usage limits, and cost controls remain decisions to make.

**Explicit @mention inside human conversations**

- In an existing private or group conversation, users can type `@` and select **Elora AI** from mention suggestions.
- The user adds a prompt in the same message, for example:
  - `@Elora AI summarize this discussion`
  - `@Elora AI translate this message`
  - `@Elora AI suggest a reply`
- Elora AI responds inside that same conversation with a clearly distinguishable AI identity.
- It responds only when explicitly mentioned. It must not independently monitor conversations or interrupt users with unsolicited responses.
- The backend must authenticate the requester, validate the mention, verify conversation membership, and provide only the minimum authorized context.
- Respect privacy, block rules, group permissions, and retention policy.
- Persist the resulting AI response in the existing conversation/message system where practical.
- Do not create a separate AI database or service by default; extend the existing architecture unless a concrete requirement justifies otherwise.

**AI scope boundary:** The initial AI role is an application guide and explicitly invoked conversation assistant. It is not an autonomous agent that changes settings or sends messages on a user's behalf.

### 4.11 Settings and privacy

Settings should be organized into clear categories:

1. **Personal information:** display name, username, About, photo, banner, and profile presentation.
2. **Account & Security:** email, verification/change email, password/reset, Google identity where applicable, sessions/devices, logout, and account deletion.
3. **Privacy:** online status, last seen, read receipts, profile visibility, story audience defaults, blocked users, and future privacy controls.
4. **Appearance:** 12 global themes, chat appearance defaults, reduced motion, and profile customization.
5. **Notifications:** browser permission status, in-app/push preferences, message/call alerts, sounds, and per-conversation overrides.
6. **Chat preferences:** only settings that are actually implemented and supported.
7. **Help & About:** Elora AI, help information, app version, and relevant policies.

Settings must clearly communicate saving, saved, validation, and failure states. Destructive actions require custom-designed confirmation UI that explains the exact scope and effect. Do not use browser-native `alert()`, `confirm()`, or `prompt()`.

## 5. UX, accessibility, and quality requirements

Every data-backed screen and major action must account for:

- First-use/empty state.
- Loading state that preserves layout.
- Normal populated state.
- Partial or unavailable optional data.
- No search results.
- Offline/poor network and reconnecting.
- Permission denied or unsupported browser capability.
- Validation error and server rejection.
- Uploading/sending/processing progress.
- Retryable and non-retryable failures.
- Deleted, expired, blocked, or access-restricted content.
- Expired sessions and re-authentication.
- Duplicate submission prevention and safe retries.

Additional quality requirements:

- Target WCAG 2.2 AA.
- Keyboard navigation and visible focus states.
- Accessible labels/names for controls and meaningful screen-reader announcements.
- Do not communicate status through color alone.
- Support text resizing and responsive reflow.
- Respect reduced-motion preferences.
- Use touch-friendly mobile targets.
- Avoid exposing stack traces, database errors, provider credentials, or internal implementation details to users.
- Log failures with safe structured diagnostic context and a correlation/request ID. Never silently swallow errors or show false success.
- Test desktop, tablet, and mobile layouts. Planning targets: desktop 1440px+, tablet 768–1024px, mobile 360–430px, plus intermediate widths and browser zoom.

## 6. Security and privacy requirements

- Authenticate every protected operation on the server.
- Verify the current user is allowed to access the requested conversation, message, profile, call, file, or notification.
- Enable and correctly configure PostgreSQL RLS for user-owned and conversation-scoped data.
- Never rely on client-side checks as the security boundary.
- Keep Supabase service-role keys, AI provider keys, Unsplash keys, Web Push private keys, and other secrets server-only.
- Validate and constrain all user input and uploaded files on the server.
- Use safe, scoped storage paths and enforce storage access policies.
- Prevent users from reading other users' private messages, private nicknames, private preferences, push subscriptions, or private media.
- Do not expose message content in push notifications when privacy settings/platform behavior make that unsafe.
- Do not claim end-to-end encryption (E2EE) unless it is actually implemented and independently reviewed. E2EE scope is an open product/technical decision.

## 7. Repository structure and key modules

The planned project is organized around the following areas. The actual repository is authoritative; inspect it before creating, moving, or renaming files.

```text
elora/
├── public/
│   ├── manifest.json
│   └── sw.js
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (main)/
│   │   ├── actions/
│   │   ├── api/
│   │   ├── auth/
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── components/
│   ├── lib/
│   │   └── supabase/
│   └── types/
├── supabase/
│   └── migrations/
├── tests/
├── next.config.ts
├── package.json
├── playwright.config.ts
├── tsconfig.json
└── vitest.config.ts
```

Known implementation modules include:

- `src/lib/supabase/client.ts` — browser Supabase client.
- `src/lib/supabase/server.ts` — server Supabase client.
- `src/lib/supabase/realtime.ts` — shared realtime helpers.
- `src/lib/security.ts` — shared security/authorization utilities.
- `src/lib/storage.ts` — shared storage operations.
- `src/lib/appearance.ts` and `src/components/appearance.tsx` — themes and chat appearance.
- `src/lib/unsplash.ts` and `src/app/api/wallpapers/route.ts` — server-side wallpaper API integration.
- `src/app/actions/` — server-side application actions.
- `src/app/api/` — route handlers.
- `src/types/index.ts` — shared TypeScript types.
- `src/components/app-shell.tsx` — authenticated application shell.
- `src/components/notifications-dialogs.tsx` — notification/dialog surfaces.
- `src/components/elora-ai.tsx` — AI UI component (verify its current integration and intended placement before changing it).

### Database migrations

The repository currently has two SQL migration files in `supabase/migrations/`:

1. **Initial schema** — foundational database schema.
2. **Realtime policies** — realtime-related policies/configuration.

Inspect both migration files and the live TypeScript data access patterns before modifying database schema or policies. Do not assume a table, column, policy, function, trigger, or publication exists unless confirmed from the migrations or Supabase project.

## 8. Testing and verification

The project uses separate tools for different kinds of checks:

| Command               | Purpose                                   |
| --------------------- | ----------------------------------------- |
| `npx tsc --noEmit`    | TypeScript type checking                  |
| `npm run lint`        | ESLint code-quality checks                |
| `npx vitest run`      | Unit and mocked integration tests         |
| `npx playwright test` | Browser-level critical user flows         |
| `npm run build`       | Production compilation/build verification |

Vitest and Playwright are separate test runners even though their test files share the `tests/` directory.

Expected test organization:

- `tests/unit.test.ts` — unit tests with Vitest.
- `tests/integration.test.ts` — integration tests with Vitest and controlled mocks/test dependencies.
- `tests/critical-flows.spec.ts` — browser-driven tests with Playwright.

Do not claim that any check passes until it has actually been run and its result inspected. Do not suppress diagnostics, weaken TypeScript, disable lint rules, or delete tests merely to obtain a green result.

### Suggested audit sequence

1. Inspect the Git working tree and current branch.
2. Inspect `package.json`, lockfile, environment example, Next.js/Tailwind/TypeScript/ESLint configuration.
3. Run `npx tsc --noEmit`.
4. Run `npm run lint`.
5. Run `npx vitest run`.
6. Run `npx playwright test`.
7. Run `npm run build`.
8. Group errors by root cause; fix root causes rather than symptoms.
9. Re-run all affected checks after every meaningful fix.
10. Perform manual browser testing for authentication, messaging, realtime behavior, uploads, themes, notifications, AI, and calls.

## 9. Instructions for Codex and other coding agents

Treat this README as the product brief and engineering guardrail. The repository's current source code, migrations, package files, and environment example are the source of truth for what is actually implemented.

Before making changes:

1. Inspect the existing repository and relevant files.
2. Understand the current architecture, imports, types, database schema, RLS policies, and existing UI conventions.
3. Identify the root cause of the issue and the smallest coherent set of files that need changes.
4. Separate confirmed requirements from open decisions in this README.
5. Explain any conflict between the current code and the product requirements before making a broad architectural change.

When fixing issues:

- Preserve the established stack and architecture unless a documented requirement justifies a change.
- Do not introduce Express, Socket.IO, MongoDB, Firebase, or Redis by default.
- Do not invent database tables/columns or assume migrations have been applied.
- Do not replace a whole file without first inspecting its current contents and all relevant imports/consumers.
- Preserve existing working functionality and visual direction.
- Do not hardcode secrets or expose server-only credentials.
- Do not bypass RLS or authorization to make a feature work.
- Do not silence errors by disabling checks or loosening types without a justified, documented reason.
- Do not use fake success states or leave placeholder buttons that appear functional.
- Add or update tests for behavior changes.
- Report exactly which files changed, what changed, which commands were run, and any remaining failures.
- Never claim a test, build, deployment, or manual browser check succeeded unless it was actually performed.

### Working style

- Make changes in small, reviewable groups.
- Prefer fixing root causes over applying many local workarounds.
- Preserve the existing naming conventions and folder structure.
- If a change affects database schema, include the appropriate migration and explain deployment/application steps.
- If a requirement is ambiguous or remains an open product decision, do not silently invent a policy.

## 10. Explicit exclusions and unresolved decisions

### Explicit exclusions

- Elora is not a SaaS, CRM, project-management, or freelancer workspace.
- No separate phone-contact sync is required for initial scope.
- Message formatting and disappearing messages are excluded from the current plan.
- Elora AI is not an autonomous agent that changes settings or sends messages without user direction.
- Do not claim E2EE without implementation and independent review.

### Decisions still open

These are not finalized requirements. Resolve them deliberately before locking implementation behavior:

- Final logo and remaining brand identity.
- Which of the 12 themes is the launch/default theme and the names/designs of the additional six.
- Whether non-friends may message each other and how friendship affects chat initiation.
- Exact username format, allowed characters, and username-change limits.
- Message deletion scope, retention, and what recipients see.
- Group ownership transfer, leave/delete behavior, and invite-link expiration.
- Detailed privacy matrix for presence, last seen, read receipts, profiles, stories, and viewer lists.
- Story audience options and launch support for replies/reactions.
- Group-call size target, SFU provider, and supported browser/device matrix.
- Browser push delivery provider and cross-browser support.
- Attachment types/size limits, voice-note duration, and media retention.
- Whether animated profile images and music/effects in stories ship at launch or later.
- AI provider/model, usage limits, cost controls, and AI data-retention policy.
- Final storage/licensing strategy and moderation rules for user uploads.
- End-to-end encryption scope.

---

## 11. Definition of done

Elora is not complete merely because it compiles or because all planned files exist. A feature is ready only when:

- Its user flow and permission model are implemented.
- Server-side authentication and authorization are enforced.
- Database and storage policies support the intended access model.
- Loading, empty, success, error, offline, and permission states are handled.
- The interface works across supported screen sizes and themes.
- Accessibility and keyboard behavior have been checked.
- Relevant automated tests exist and pass.
- Critical behavior has been manually verified in a browser.
- Failures are observable without leaking sensitive information.
- Documentation and environment examples are updated.

**Primary goal:** build a reliable, secure, visually distinctive, fully functional messaging application while keeping the codebase understandable and maintainable.
