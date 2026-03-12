import {
  pgTable,
  text,
  varchar,
  serial,
  integer,
  boolean,
  timestamp,
  decimal,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users as authUsers } from "./models/auth.ts";

/* =======================
   CHAT (Replit integrations)
======================= */

export const conversations = pgTable(
  "conversations",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    createdAt: timestamp("created_at", { withTimezone: false })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    createdAtIdx: index("conversations_created_at_idx").on(table.createdAt),
  }),
);

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: false })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    conversationIdx: index("messages_conversation_id_idx").on(table.conversationId),
    createdAtIdx: index("messages_created_at_idx").on(table.createdAt),
  }),
);

export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;

/* =======================
   LOCAL AUTH CREDENTIALS
======================= */

export const userCredentials = pgTable("user_credentials", {
  userId: text("user_id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  passwordHash: text("password_hash").notNull(),
});

/* =======================
   OTP CODES (TEMP STORAGE)
======================= */

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: serial("id").primaryKey(),
    email: varchar("email", { length: 255 }).notNull(),
    otp: varchar("otp", { length: 6 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: false }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: false }).notNull().defaultNow(),
  },
  (table) => ({
    emailIdx: index("otp_codes_email_idx").on(table.email),
    expiresIdx: index("otp_codes_expires_at_idx").on(table.expiresAt),
  }),
);

/* =======================
   ENUMS
======================= */

export const pharmacyStatusEnum = pgEnum("pharmacy_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
]);

export const emergencyRequestStatusEnum = pgEnum(
  "emergency_request_status",
  ["PENDING", "ACCEPTED", "PICKED_UP", "DELIVERED", "CANCELLED"],
);

export const reservationStatusEnum = pgEnum("reservation_status", [
  "RESERVED",
  "CONFIRMED",
  "EXPIRED",
  "CANCELLED",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "PENDING",
  "PAID",
  "FAILED",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "PLACED",
  "CONFIRMED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);

export const deliveryPartnerStatusEnum = pgEnum(
  "delivery_partner_status",
  ["PENDING", "APPROVED", "REJECTED"],
);

export const adminActionEnum = pgEnum("admin_action", [
  "CREATE",
  "UPDATE",
  "DELETE",
  "STATUS_CHANGE",
  "OTHER",
]);

export const adminTargetTableEnum = pgEnum("admin_target_table", [
  "USERS",
  "PHARMACIES",
  "MEDICINES",
  "EMERGENCY_REQUESTS",
  "RESERVATIONS",
  "ORDERS",
  "DELIVERY_PARTNERS",
  "REMINDERS",
  "REVIEWS",
  "ADMIN_LOGS",
]);

/* =======================
   PHARMACIES
======================= */

export const pharmacies = pgTable(
  "pharmacies",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    storeName: text("store_name").notNull(),
    ownerName: text("owner_name").notNull(),
    contactNumber: text("contact_number").notNull(),
    drugLicenseNumber: text("drug_license_number").notNull(),
    gstNumber: text("gst_number").notNull(),
    address: text("address").notNull(),
    lat: decimal("lat", { precision: 10, scale: 7 }).notNull(),
    lng: decimal("lng", { precision: 10, scale: 7 }).notNull(),
    isOpen: boolean("is_open").notNull().default(true),
    status: pharmacyStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
);

export type Pharmacy = typeof pharmacies.$inferSelect;

/* =======================
   CLINICS / HOSPITALS
======================= */

export const careCenters = pgTable("care_centers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  centerType: text("center_type").notNull().default("HOSPITAL"), // HOSPITAL | CLINIC
  address: text("address").notNull(),
  contactNumber: text("contact_number").notNull(),
  lat: decimal("lat", { precision: 10, scale: 7 }).notNull(),
  lng: decimal("lng", { precision: 10, scale: 7 }).notNull(),
  isOpen24x7: boolean("is_open_24x7").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type CareCenter = typeof careCenters.$inferSelect;

export const hospitalDoctors = pgTable("hospital_doctors", {
  id: serial("id").primaryKey(),
  careCenterId: integer("care_center_id")
    .notNull()
    .references(() => careCenters.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  specialization: text("specialization").notNull(),
  experienceYears: integer("experience_years").notNull().default(0),
  rating: decimal("rating", { precision: 3, scale: 2 }).notNull().default("0.00"),
  isAvailable: boolean("is_available").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type HospitalDoctor = typeof hospitalDoctors.$inferSelect;

export const hospitalAppointments = pgTable("hospital_appointments", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  careCenterId: integer("care_center_id")
    .notNull()
    .references(() => careCenters.id, { onDelete: "cascade" }),
  patientName: text("patient_name").notNull(),
  notes: text("notes"),
  status: text("status").notNull().default("REQUESTED"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type HospitalAppointment = typeof hospitalAppointments.$inferSelect;

/* =======================
   MEDICINES
======================= */

export const medicines = pgTable("medicines", {
  id: serial("id").primaryKey(),
  pharmacyId: integer("pharmacy_id")
    .notNull()
    .references(() => pharmacies.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  saltComposition: text("salt_composition"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  stock: integer("stock").notNull().default(0),
  category: text("category").notNull().default("GENERAL"),
  isEmergencyItem: boolean("is_emergency_item").notNull().default(false),
  requiresPrescription: boolean("requires_prescription")
    .notNull()
    .default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Medicine = typeof medicines.$inferSelect;

/* =======================
   DELIVERY PARTNERS
======================= */

export const deliveryPartners = pgTable("delivery_partners", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  phoneNumber: text("phone_number").notNull(),
  vehicleType: text("vehicle_type").notNull(),
  vehicleNumber: text("vehicle_number").notNull(),
  status: deliveryPartnerStatusEnum("status")
    .notNull()
    .default("PENDING"),
  isOnline: boolean("is_online").notNull().default(false),
  lat: decimal("lat", { precision: 10, scale: 7 }),
  lng: decimal("lng", { precision: 10, scale: 7 }),
  rating: decimal("rating", { precision: 3, scale: 2 })
    .notNull()
    .default("0.00"),
  totalDeliveries: integer("total_deliveries")
    .notNull()
    .default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type DeliveryPartner = typeof deliveryPartners.$inferSelect;

/* =======================
   EMERGENCY REQUESTS
======================= */

export const emergencyRequests = pgTable("emergency_requests", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  pharmacyId: integer("pharmacy_id")
    .notNull()
    .references(() => pharmacies.id, { onDelete: "cascade" }),
  deliveryPartnerId: integer("delivery_partner_id").references(
    () => deliveryPartners.id,
    { onDelete: "set null" },
  ),
  medicineId: integer("medicine_id").references(() => medicines.id, {
    onDelete: "set null",
  }),
  medicineName: text("medicine_name").notNull(),
  quantity: integer("quantity").notNull(),
  deliveryAddress: text("delivery_address").notNull(),
  userLat: decimal("user_lat", { precision: 10, scale: 7 }),
  userLng: decimal("user_lng", { precision: 10, scale: 7 }),
  status: emergencyRequestStatusEnum("status")
    .notNull()
    .default("PENDING"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type EmergencyRequest = typeof emergencyRequests.$inferSelect;

/* =======================
   RESERVATIONS
======================= */

export const reservations = pgTable("reservations", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  pharmacyId: integer("pharmacy_id")
    .notNull()
    .references(() => pharmacies.id, { onDelete: "cascade" }),
  medicineId: integer("medicine_id")
    .notNull()
    .references(() => medicines.id, { onDelete: "restrict" }),
  quantity: integer("quantity").notNull(),
  status: reservationStatusEnum("status")
    .notNull()
    .default("RESERVED"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Reservation = typeof reservations.$inferSelect;

/* =======================
   ORDERS
======================= */

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  pharmacyId: integer("pharmacy_id")
    .notNull()
    .references(() => pharmacies.id, { onDelete: "cascade" }),
  deliveryPartnerId: integer("delivery_partner_id").references(
    () => deliveryPartners.id,
    { onDelete: "set null" },
  ),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 })
    .notNull(),
  deliveryAddress: text("delivery_address").notNull().default(""),
  userLat: decimal("user_lat", { precision: 10, scale: 7 }),
  userLng: decimal("user_lng", { precision: 10, scale: 7 }),
  paymentStatus: paymentStatusEnum("payment_status")
    .notNull()
    .default("PENDING"),
  orderStatus: orderStatusEnum("order_status")
    .notNull()
    .default("PLACED"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Order = typeof orders.$inferSelect;
export type InsertOrder = typeof orders.$inferInsert;

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  medicineId: integer("medicine_id")
    .notNull()
    .references(() => medicines.id, { onDelete: "restrict" }),
  medicineName: text("medicine_name").notNull(),
  quantity: integer("quantity").notNull(),
  unitPrice: decimal("unit_price", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type OrderItem = typeof orderItems.$inferSelect;
export type InsertOrderItem = typeof orderItems.$inferInsert;

/* =======================
   REMINDERS
======================= */

export const reminders = pgTable("reminders", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  medicineName: text("medicine_name").notNull(),
  totalQuantity: integer("total_quantity").notNull(),
  dosagePerIntake: integer("dosage_per_intake").notNull(),
  frequencyPerDay: integer("frequency_per_day").notNull(),
  startDate: timestamp("start_date").notNull().defaultNow(),
  finishDate: timestamp("finish_date").notNull(),
  refillAlertDate: timestamp("refill_alert_date").notNull(),
  refillNotified: boolean("refill_notified")
    .notNull()
    .default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Reminder = typeof reminders.$inferSelect;

/* =======================
   REVIEWS
======================= */

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  pharmacyId: integer("pharmacy_id")
    .notNull()
    .references(() => pharmacies.id, { onDelete: "cascade" }),
  rating: decimal("rating", { precision: 3, scale: 2 }).notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Review = typeof reviews.$inferSelect;
export type InsertReview = typeof reviews.$inferInsert;

/* =======================
   ADMIN LOGS (FIXED)
======================= */

export const adminLogs = pgTable("admin_logs", {
  id: serial("id").primaryKey(),
  adminId: text("admin_id").references(() => authUsers.id, {
    onDelete: "set null",
  }),
  action: adminActionEnum("action").notNull(),
  targetTable: adminTargetTableEnum("target_table").notNull(),
  targetId: integer("target_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type AdminLog = typeof adminLogs.$inferSelect;
export type InsertAdminLog = typeof adminLogs.$inferInsert;

/* =======================
   ZOD SCHEMAS
======================= */

export const insertPharmacySchema = createInsertSchema(pharmacies, {
  lat: z.coerce.string(),
  lng: z.coerce.string(),
}).omit({
  id: true,
  userId: true,
  status: true,
  isOpen: true,
  createdAt: true,
});

export const insertMedicineSchema = createInsertSchema(medicines, {
  category: z.string().optional(),
}).omit({
  id: true,
  createdAt: true,
});

export const insertCareCenterSchema = createInsertSchema(careCenters, {
  centerType: z.enum(["HOSPITAL", "CLINIC"]).default("HOSPITAL"),
  lat: z.coerce.string(),
  lng: z.coerce.string(),
}).omit({
  id: true,
  createdAt: true,
});

export const insertHospitalDoctorSchema = createInsertSchema(hospitalDoctors, {
  rating: z.coerce.string(),
}).omit({
  id: true,
  createdAt: true,
});

export const insertHospitalAppointmentSchema = createInsertSchema(hospitalAppointments).omit({
  id: true,
  userId: true,
  status: true,
  createdAt: true,
});

export const insertReservationSchema = createInsertSchema(reservations).omit({
  id: true,
  userId: true,
  status: true,
  expiresAt: true,
  createdAt: true,
});

export const insertEmergencyRequestSchema =
  createInsertSchema(emergencyRequests, {
    userLat: z.coerce.string().optional(),
    userLng: z.coerce.string().optional(),
  }).omit({
    id: true,
    userId: true,
    status: true,
    createdAt: true,
  });

export const insertReminderSchema = createInsertSchema(reminders).omit({
  id: true,
  userId: true,
  finishDate: true,
  refillAlertDate: true,
  refillNotified: true,
  createdAt: true,
});

export const insertOrderSchema = createInsertSchema(orders, {
  deliveryAddress: z.string().min(1),
  userLat: z.coerce.string().optional(),
  userLng: z.coerce.string().optional(),
  totalAmount: z.coerce.string(),
}).omit({
  id: true,
  userId: true,
  paymentStatus: true,
  orderStatus: true,
  createdAt: true,
});

export const insertOrderItemSchema = createInsertSchema(orderItems, {
  unitPrice: z.coerce.string(),
}).omit({
  id: true,
  orderId: true,
  createdAt: true,
});

export const insertDeliveryPartnerSchema =
  createInsertSchema(deliveryPartners).omit({
    id: true,
    userId: true,
    status: true,
    isOnline: true,
    lat: true,
    lng: true,
    rating: true,
    totalDeliveries: true,
    createdAt: true,
  });

/* =======================
   INSERT PAYLOAD TYPES (used by API/storage/client)
======================= */

export type InsertPharmacy = z.infer<typeof insertPharmacySchema>;
export type InsertMedicine = z.infer<typeof insertMedicineSchema>;
export type InsertCareCenter = z.infer<typeof insertCareCenterSchema>;
export type InsertHospitalDoctor = z.infer<typeof insertHospitalDoctorSchema>;
export type InsertHospitalAppointment = z.infer<typeof insertHospitalAppointmentSchema>;
export type InsertReservation = z.infer<typeof insertReservationSchema>;
export type InsertEmergencyRequest = z.infer<typeof insertEmergencyRequestSchema>;
export type InsertReminder = z.infer<typeof insertReminderSchema>;
export type InsertDeliveryPartner = z.infer<typeof insertDeliveryPartnerSchema>;
export type InsertOrderPayload = z.infer<typeof insertOrderSchema>;
export type InsertOrderItemPayload = z.infer<typeof insertOrderItemSchema>;
