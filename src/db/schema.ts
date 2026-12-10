import { relations } from "drizzle-orm";
import {
  bigserial,
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Users are mirrored from Clerk via webhook (see /api/webhooks/clerk).
 * `id` is the Clerk user id, so it never needs its own join on sign-up.
 */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  username: text("username").unique(),
  // Synced from Clerk on every webhook — never set directly by a user.
  avatarUrl: text("avatar_url"),
  // Set only via /me/edit. Takes priority over avatarUrl when present, so
  // a custom picture survives the next Clerk profile-sync webhook.
  customAvatarUrl: text("custom_avatar_url"),
  bio: text("bio"),
  linkedinUrl: text("linkedin_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const applicationModeEnum = pgEnum("application_mode", [
  "OPEN",
  "REQUIRES_APPROVAL",
]);

export const pitchPhaseEnum = pgEnum("pitch_phase", [
  "NOT_STARTED",
  "SUBMISSIONS_OPEN",
  "SUBMISSIONS_CLOSED",
  "VOTING",
  "RESULTS",
]);

/**
 * The morning round: ideas go up, the room votes, the top few become the
 * day's teams. Stepped through by hand from /admin, like the pitch phase.
 */
export const ideaPhaseEnum = pgEnum("idea_phase", [
  "NOT_STARTED",
  "COLLECTING",
  "VOTING",
  "TEAMS",
  "LOCKED",
]);

/** A Sunday gathering — "The Egg — #001" is the first row here. */
export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  number: integer("number").notNull(),
  title: text("title").notNull(),
  tagline: text("tagline"),
  description: text("description"),
  location: text("location"),
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at"),
  capacity: integer("capacity"),
  applicationMode: applicationModeEnum("application_mode")
    .default("REQUIRES_APPROVAL")
    .notNull(),
  applicationsOpen: boolean("applications_open").default(true).notNull(),
  pitchPhase: pitchPhaseEnum("pitch_phase").default("NOT_STARTED").notNull(),
  // This Sunday's Luma page. Empty falls back to lib/apply.ts.
  applyUrl: text("apply_url"),
  // The theme block on the event page. Empty falls back to lib/themes.ts.
  themeName: text("theme_name"),
  themeBlurb: text("theme_blurb"),
  sponsorName: text("sponsor_name"),
  sponsorUrl: text("sponsor_url"),
  ideaPhase: ideaPhaseEnum("idea_phase").default("NOT_STARTED").notNull(),
  // Votes each builder can spread over other people's ideas.
  ideaVotesEach: integer("idea_votes_each").default(3).notNull(),
  // How many ideas go through to become teams.
  ideaPicks: integer("idea_picks").default(6).notNull(),
  // Most people on one team; null is no limit.
  teamCap: integer("team_cap"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const applicationStatusEnum = pgEnum("application_status", [
  "PENDING",
  "APPROVED",
  "WAITLISTED",
  "REJECTED",
]);

export const eventApplications = pgTable(
  "event_applications",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: applicationStatusEnum("status").default("PENDING").notNull(),
    answers: text("answers"),
    appliedAt: timestamp("applied_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] })],
);

export const projectStatusEnum = pgEnum("project_status", [
  "DRAFT",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "DELISTED",
]);

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  preview: text("preview").notNull(),
  description: text("description"),
  githubUrl: text("github_url"),
  demoUrl: text("demo_url"),
  blogUrl: text("blog_url"),
  thumbnailUrl: text("thumbnail_url"),
  thumbnailPrompt: text("thumbnail_prompt"),
  // Optional group photo of the team, uploaded on submit or from the edit page.
  teamPhotoUrl: text("team_photo_url"),
  demoVideoUrl: text("demo_video_url"),
  launchLeadId: text("launch_lead_id")
    .notNull()
    .references(() => users.id),
  status: projectStatusEnum("status").default("DRAFT").notNull(),
  startDate: timestamp("start_date").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const participantRoleEnum = pgEnum("participant_role", [
  "LEAD",
  "BUILDER",
]);

export const projectParticipants = pgTable(
  "project_participants",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: participantRoleEnum("role").default("BUILDER").notNull(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.userId] })],
);

export const projectEvents = pgTable(
  "project_events",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.eventId] })],
);

/**
 * Devlog — this is the Egg's own addition, Sundai has nothing like it.
 * A running build log a team posts to as the week happens.
 */
export const projectUpdates = pgTable("project_updates", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  authorId: text("author_id")
    .notNull()
    .references(() => users.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const tagKindEnum = pgEnum("tag_kind", ["TECH", "DOMAIN"]);

export const tags = pgTable("tags", {
  id: uuid("id").defaultRandom().primaryKey(),
  kind: tagKindEnum("kind").notNull(),
  name: text("name").notNull(),
  description: text("description"),
});

export const projectTags = pgTable(
  "project_tags",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.tagId] })],
);

export const likes = pgTable(
  "likes",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.userId] })],
);

/** An idea pitched in the morning round of one Sunday. */
export const ideas = pgTable(
  "ideas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    // Three labelled lines: what, why, today (lib/idea-pitch.ts). Free text on older Sundays.
    pitch: text("pitch").notNull(),
    // Who the owner is looking for: "a designer, someone who knows ESP32".
    needs: text("needs"),
    // Through to the build: set when voting closes, adjustable by an admin.
    selected: boolean("selected").default(false).notNull(),
    // Admin-only: out of the list and the count (a duplicate, a joke).
    hidden: boolean("hidden").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("ideas_event_idx").on(t.eventId)],
);

export const ideaVotes = pgTable(
  "idea_votes",
  {
    ideaId: uuid("idea_id")
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.ideaId, t.userId] })],
);

/** Who builds what: one team per person per Sunday (the primary key). */
export const ideaMembers = pgTable(
  "idea_members",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ideaId: uuid("idea_id")
      .notNull()
      .references(() => ideas.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] }), index("idea_members_idea_idx").on(t.ideaId)],
);

/**
 * What every Claude call cost: one row per question to the agent, so the
 * monthly budget and the per-visitor limits can be counted (lib/agent/budget.ts).
 */
export const aiSpend = pgTable(
  "ai_spend",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    route: text("route").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").default(0).notNull(),
    outputTokens: integer("output_tokens").default(0).notNull(),
    cacheReadTokens: integer("cache_read_tokens").default(0).notNull(),
    cacheWriteTokens: integer("cache_write_tokens").default(0).notNull(),
    usd: numeric("usd", { precision: 12, scale: 6 }).default("0").notNull(),
    // Signed-in asker, or a salted hash of the address of one who isn't.
    userId: text("user_id"),
    ipHash: text("ip_hash"),
  },
  (t) => [index("ai_spend_created_idx").on(t.createdAt), index("ai_spend_ip_idx").on(t.ipHash, t.createdAt)],
);

export const usersRelations = relations(users, ({ many }) => ({
  ledProjects: many(projects),
  participations: many(projectParticipants),
  updates: many(projectUpdates),
}));

export const eventsRelations = relations(events, ({ many }) => ({
  applications: many(eventApplications),
  projectEvents: many(projectEvents),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  launchLead: one(users, {
    fields: [projects.launchLeadId],
    references: [users.id],
  }),
  participants: many(projectParticipants),
  events: many(projectEvents),
  updates: many(projectUpdates),
  tags: many(projectTags),
  likes: many(likes),
}));
