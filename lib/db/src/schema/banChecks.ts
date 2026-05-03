import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const banChecksTable = pgTable("ban_checks", {
  id: serial("id").primaryKey(),
  phoneNumber: text("phone_number").notNull(),
  status: text("status").notNull(), // BANNED | SAFE | UNKNOWN
  reason: text("reason"),
  banType: text("ban_type"),
  method: text("method").notNull().default("fast"),
  checkedAt: timestamp("checked_at").defaultNow().notNull(),
});

export const insertBanCheckSchema = createInsertSchema(banChecksTable).omit({ id: true, checkedAt: true });
export type InsertBanCheck = z.infer<typeof insertBanCheckSchema>;
export type BanCheck = typeof banChecksTable.$inferSelect;
