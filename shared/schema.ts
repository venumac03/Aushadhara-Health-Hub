import { pgTable, text, serial, integer, boolean, timestamp, numeric, decimal } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";
export { users } from "./models/auth";

// Status Enums
export const EmergencyStatus = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  PICKED_UP: "PICKED_UP",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
} as const;

export const ReservationStatus = {
  RESERVED: "RESERVED",
  CONFIRMED: "CONFIRMED",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
} as const;

export const PharmacyStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;

// Delivery Partner Status Enum
export const DeliveryPartnerStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;


export const pharmacies = pgTable("pharmacies", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  storeName: text("store_name").notNull(),
  ownerName: text("owner_name").notNull(),
  drugLicenseNumber: text("drug_license_number").notNull(),
  gstNumber: text("gst_number").notNull(),
  address: text("address").notNull(),
  lat: decimal("lat", { precision: 10, scale: 7 }).notNull(),
  lng: decimal("lng", { precision: 10, scale: 7 }).notNull(),
  status: text("status", { enum: ["PENDING", "APPROVED", "REJECTED"] }).default("PENDING").notNull(),
  isOpen: boolean("is_open").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const deliveryPartners = pgTable("delivery_partners", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  status: text("status", { enum: ["PENDING", "APPROVED", "REJECTED"] }).default("PENDING").notNull(),
  isOnline: boolean("is_online").default(false).notNull(),
  lat: decimal("lat", { precision: 10, scale: 7 }),
  lng: decimal("lng", { precision: 10, scale: 7 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const medicines = pgTable("medicines", {
  id: serial("id").primaryKey(),
  pharmacyId: integer("pharmacy_id").notNull().references(() => pharmacies.id),
  name: text("name").notNull(),
  saltComposition: text("salt_composition").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  stock: integer("stock").notNull(),
  isEmergencyItem: boolean("is_emergency_item").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const reservations = pgTable("reservations", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  medicineId: integer("medicine_id").notNull().references(() => medicines.id),
  pharmacyId: integer("pharmacy_id").notNull().references(() => pharmacies.id),
  quantity: integer("quantity").notNull(),
  status: text("status", { enum: ["RESERVED", "CONFIRMED", "EXPIRED", "CANCELLED"] }).default("RESERVED").notNull(),
  reservedAt: timestamp("reserved_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

export const emergencyRequests = pgTable("emergency_requests", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  medicineId: integer("medicine_id").notNull().references(() => medicines.id),
  pharmacyId: integer("pharmacy_id").notNull().references(() => pharmacies.id),
  deliveryPartnerId: integer("delivery_partner_id").references(() => deliveryPartners.id),
  quantity: integer("quantity").notNull(),
  status: text("status", { enum: ["PENDING", "ACCEPTED", "PICKED_UP", "DELIVERED", "CANCELLED"] }).default("PENDING").notNull(),
  userLat: decimal("user_lat", { precision: 10, scale: 7 }).notNull(),
  userLng: decimal("user_lng", { precision: 10, scale: 7 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  pharmacyId: integer("pharmacy_id").notNull().references(() => pharmacies.id),
  medicineId: integer("medicine_id").notNull().references(() => medicines.id),
  quantity: integer("quantity").notNull(),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  status: text("status").default("PENDING").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const reminders = pgTable("reminders", {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id),
    medicineName: text("medicine_name").notNull(),
    dosagePerIntake: integer("dosage_per_intake").notNull(),
    frequencyPerDay: integer("frequency_per_day").notNull(),
    totalQuantity: integer("total_quantity").notNull(),
    startDate: timestamp("start_date").defaultNow().notNull(),
    finishDate: timestamp("finish_date").notNull(),
    refillAlertDate: timestamp("refill_alert_date").notNull(),
    refillNotified: boolean("refill_notified").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  });

// Zod Schemas
export const insertPharmacySchema = createInsertSchema(pharmacies).omit({ id: true, createdAt: true, status: true, isOpen: true });
export const insertMedicineSchema = createInsertSchema(medicines).omit({ id: true, createdAt: true });
export const insertReservationSchema = createInsertSchema(reservations).omit({ id: true, status: true, reservedAt: true, expiresAt: true });
export const insertEmergencyRequestSchema = createInsertSchema(emergencyRequests).omit({ id: true, status: true, createdAt: true, deliveryPartnerId: true });
export const insertReminderSchema = createInsertSchema(reminders).omit({ id: true, createdAt: true, finishDate: true, refillAlertDate: true, refillNotified: true });
export const insertDeliveryPartnerSchema = createInsertSchema(deliveryPartners).omit({ id: true, status: true, isOnline: true, createdAt: true, lat: true, lng: true });

export { conversations, messages, insertConversationSchema, insertMessageSchema, type Conversation, type InsertConversation, type Message, type InsertMessage } from "./models/chat";

// Types
export type Pharmacy = typeof pharmacies.$inferSelect;
export type DeliveryPartner = typeof deliveryPartners.$inferSelect;
export type Medicine = typeof medicines.$inferSelect;
export type Reservation = typeof reservations.$inferSelect;
export type EmergencyRequest = typeof emergencyRequests.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Reminder = typeof reminders.$inferSelect;

export type InsertPharmacy = z.infer<typeof insertPharmacySchema>;
export type InsertMedicine = z.infer<typeof insertMedicineSchema>;
export type InsertReservation = z.infer<typeof insertReservationSchema>;
export type InsertEmergencyRequest = z.infer<typeof insertEmergencyRequestSchema>;
export type InsertReminder = z.infer<typeof insertReminderSchema>;
export type InsertDeliveryPartner = z.infer<typeof insertDeliveryPartnerSchema>;
