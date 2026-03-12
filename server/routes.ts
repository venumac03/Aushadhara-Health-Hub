import { eq, ilike, and, or, lt, desc, sql } from "drizzle-orm";
import { db } from "./db";
import { medicines, pharmacies, reservations, emergencyRequests, deliveryPartners, userCredentials, otpCodes, orders, orderItems, careCenters, hospitalDoctors, hospitalAppointments } from "../shared/schema";
import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import crypto from "crypto";
import { users as authUsers } from "@shared/models/auth";
import { generateOTP } from "./auth/otp.service";
//import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { registerChatRoutes } from "./replit_integrations/chat";
import { registerAudioRoutes } from "./replit_integrations/audio";
import { registerImageRoutes } from "./replit_integrations/image";
import { openai } from "./replit_integrations/audio"; // Reusing the configured openai client

const ADMIN_EMAILS = new Set(["mr.venu1728@gmail.com"]);

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function ensureAdminRole(user: typeof authUsers.$inferSelect) {
  const email = user.email ? normalizeEmail(user.email) : "";
  if (!email || !ADMIN_EMAILS.has(email) || user.role === "ADMIN") {
    return user;
  }

  const [updated] = await db
    .update(authUsers)
    .set({ role: "ADMIN", updatedAt: new Date() })
    .where(eq(authUsers.id, user.id))
    .returning();

  return updated ?? { ...user, role: "ADMIN" };
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Ensure order-delivery columns/table exist in case DB is older than current schema.
  await db.execute(sql`
    ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS delivery_address text DEFAULT '';
  `);
  await db.execute(sql`
    ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS user_lat numeric(10,7);
  `);
  await db.execute(sql`
    ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS user_lng numeric(10,7);
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS order_items (
      id serial PRIMARY KEY,
      order_id integer NOT NULL REFERENCES orders(id) ON DELETE cascade,
      medicine_id integer NOT NULL REFERENCES medicines(id) ON DELETE restrict,
      medicine_name text NOT NULL,
      quantity integer NOT NULL,
      unit_price numeric(10,2) NOT NULL,
      created_at timestamp DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS care_centers (
      id serial PRIMARY KEY,
      name text NOT NULL,
      center_type text NOT NULL DEFAULT 'HOSPITAL',
      address text NOT NULL,
      contact_number text NOT NULL,
      lat numeric(10,7) NOT NULL,
      lng numeric(10,7) NOT NULL,
      is_open_24x7 boolean NOT NULL DEFAULT false,
      created_at timestamp NOT NULL DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS hospital_doctors (
      id serial PRIMARY KEY,
      care_center_id integer NOT NULL REFERENCES care_centers(id) ON DELETE cascade,
      name text NOT NULL,
      specialization text NOT NULL,
      experience_years integer NOT NULL DEFAULT 0,
      rating numeric(3,2) NOT NULL DEFAULT 0.00,
      is_available boolean NOT NULL DEFAULT true,
      created_at timestamp NOT NULL DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS hospital_appointments (
      id serial PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE cascade,
      care_center_id integer NOT NULL REFERENCES care_centers(id) ON DELETE cascade,
      patient_name text NOT NULL,
      notes text,
      status text NOT NULL DEFAULT 'REQUESTED',
      created_at timestamp NOT NULL DEFAULT now()
    );
  `);

  // Map local session user into req.user so downstream code can use req.user.id
  app.use((req, _res, next) => {
    const anyReq = req as any;
    const localUserId = (anyReq.session as any)?.localUserId as string | undefined;
    if (localUserId && !anyReq.user) {
      anyReq.user = { id: localUserId };
    }
    next();
  });

  // Delete expired OTPs periodically
  setInterval(() => {
    void db.delete(otpCodes).where(lt(otpCodes.expiresAt, new Date()));
  }, 5 * 60 * 1000);

  // --- OTP auth (recommended) ---
  app.post("/api/auth/request-otp", async (req, res) => {
    try {
      const body = z
        .object({
          email: z.string().email(),
        })
        .parse(req.body);

      // Cleanup expired OTPs
      await db.delete(otpCodes).where(lt(otpCodes.expiresAt, new Date()));

      // Rate limit: 1 OTP per 30 seconds per email
      const [latest] = await db
        .select()
        .from(otpCodes)
        .where(eq(otpCodes.email, body.email))
        .orderBy(desc(otpCodes.createdAt))
        .limit(1);

      if (latest?.createdAt && Date.now() - new Date(latest.createdAt).getTime() < 30_000) {
        return res.status(429).json({ message: "Too many OTP requests. Try again in 30 seconds." });
      }

      const otp = generateOTP();
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

      // Delete any previous OTPs for this email
      await db.delete(otpCodes).where(eq(otpCodes.email, body.email));

      await db.insert(otpCodes).values({
        email: body.email,
        otp,
        expiresAt,
      });

      console.log(`[OTP] ${body.email} -> ${otp} (expires in 5 min)`);

      res.json({ success: true, message: "OTP sent" });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid email" });
      }
      console.error("Request OTP error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/auth/verify-otp", async (req, res) => {
    try {
      const body = z
        .object({
          email: z.string().email(),
          otp: z.string().regex(/^\d{6}$/),
        })
        .parse(req.body);

      // Cleanup expired OTPs
      await db.delete(otpCodes).where(lt(otpCodes.expiresAt, new Date()));

      const [row] = await db.select().from(otpCodes).where(eq(otpCodes.email, body.email)).limit(1);

      if (!row) {
        return res.status(401).json({ message: "Invalid or expired OTP" });
      }
      if (new Date(row.expiresAt).getTime() < Date.now()) {
        await db.delete(otpCodes).where(eq(otpCodes.email, body.email));
        return res.status(401).json({ message: "Invalid or expired OTP" });
      }
      if (row.attempts >= 5) {
        await db.delete(otpCodes).where(eq(otpCodes.email, body.email));
        return res.status(429).json({ message: "Too many attempts. Request a new OTP." });
      }

      if (row.otp !== body.otp) {
        await db
          .update(otpCodes)
          .set({ attempts: row.attempts + 1 })
          .where(eq(otpCodes.id, row.id));
        return res.status(401).json({ message: "Invalid or expired OTP" });
      }

      // OTP valid: delete it (single-use)
      await db.delete(otpCodes).where(eq(otpCodes.id, row.id));

      // Create or fetch user, then set session
      let user = null as any;
      const [existingUser] = await db.select().from(authUsers).where(eq(authUsers.email, body.email));
      if (existingUser) {
        user = await ensureAdminRole(existingUser);
      } else {
        const [created] = await db
          .insert(authUsers)
          .values({
            email: body.email,
            role: ADMIN_EMAILS.has(normalizeEmail(body.email)) ? "ADMIN" : "USER",
          })
          .returning();
        user = created;
      }

      (req as any).session.localUserId = user.id;
      res.json({ success: true, message: "OTP verified" });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid email or OTP" });
      }
      console.error("Verify OTP error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/auth/register", async (req, res) => {
    try {
      const body = z
        .object({
          email: z.string().email(),
          firstName: z.string().min(1),
          lastName: z.string().min(1),
          password: z.string().min(6),
        })
        .parse(req.body);

      const existing = await db
        .select()
        .from(authUsers)
        .where(eq(authUsers.email, body.email));
      if (existing.length > 0) {
        return res.status(400).json({ message: "Email already registered" });
      }

      const [user] = await db
        .insert(authUsers)
        .values({
          email: body.email,
          firstName: body.firstName,
          lastName: body.lastName,
          role: ADMIN_EMAILS.has(normalizeEmail(body.email)) ? "ADMIN" : "USER",
        })
        .returning();

      const passwordHash = crypto
        .createHash("sha256")
        .update(body.password)
        .digest("hex");

      await db
        .insert(userCredentials)
        .values({ userId: user.id, passwordHash })
        .onConflictDoUpdate({
          target: userCredentials.userId,
          set: { passwordHash },
        });

      (req as any).session.localUserId = user.id;

      res.status(201).json(user);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      console.error("Register error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const body = z
        .object({
          email: z.string().email(),
          password: z.string().min(6),
        })
        .parse(req.body);

      const [user] = await db
        .select()
        .from(authUsers)
        .where(eq(authUsers.email, body.email));
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const [creds] = await db
        .select()
        .from(userCredentials)
        .where(eq(userCredentials.userId, user.id));
      if (!creds) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const passwordHash = crypto
        .createHash("sha256")
        .update(body.password)
        .digest("hex");

      if (passwordHash !== creds.passwordHash) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const effectiveUser = await ensureAdminRole(user);
      (req as any).session.localUserId = effectiveUser.id;

      res.json(effectiveUser);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      console.error("Login error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/auth/user", async (req, res) => {
    const sessionUserId = (req as any).session?.localUserId as string | undefined;
    if (!sessionUserId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const [user] = await db
      .select()
      .from(authUsers)
      .where(eq(authUsers.id, sessionUserId));
    if (!user) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const effectiveUser = await ensureAdminRole(user);
    res.json(effectiveUser);
  });

  app.get("/api/logout", (req, res) => {
    (req as any).session?.destroy(() => {
      res.redirect("/");
    });
  });

  const requireAdmin = async (req: any, res: any): Promise<boolean> => {
    const sessionUserId = req.session?.localUserId as string | undefined;
    if (!sessionUserId) {
      res.status(401).json({ message: "Unauthorized" });
      return false;
    }

    const [user] = await db.select().from(authUsers).where(eq(authUsers.id, sessionUserId));
    if (!user) {
      res.status(401).json({ message: "Unauthorized" });
      return false;
    }

    const effectiveUser = await ensureAdminRole(user);
    if (effectiveUser.role !== "ADMIN") {
      res.status(403).json({ message: "Admin access required" });
      return false;
    }

    return true;
  };

  // Set up other integrations
  registerChatRoutes(app);
  registerAudioRoutes(app);
  registerImageRoutes(app);

  // Pharmacy routes
  app.get(api.pharmacies.list.path, async (req, res) => {
    const pharmacies = await storage.getPharmacies();
    res.json(pharmacies);
  });

  app.get(api.pharmacies.get.path, async (req, res) => {
    const pharmacy = await storage.getPharmacy(Number(req.params.id));
    if (!pharmacy) {
      return res.status(404).json({ message: "Pharmacy not found" });
    }
    res.json(pharmacy);
  });

  app.post(api.pharmacies.create.path, async (req, res) => {
    try {
      const input = api.pharmacies.create.input.parse(req.body);
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      const pharmacy = await storage.createPharmacy(user.id || "test-user-id", input);
      res.status(201).json(pharmacy);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.pharmacies.updateStatus.path, async (req, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;
      const input = api.pharmacies.updateStatus.input.parse(req.body);
      const pharmacy = await storage.updatePharmacyStatus(Number(req.params.id), input.status);
      res.json(pharmacy);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.pharmacies.toggleOpen.path, async (req, res) => {
    try {
      const input = api.pharmacies.toggleOpen.input.parse(req.body);
      const pharmacy = await storage.updatePharmacyOpenStatus(Number(req.params.id), input.isOpen);
      res.json(pharmacy);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Clinics / Hospitals (Care Centers)
  app.get(api.careCenters.list.path, async (req, res) => {
    try {
      const parsed = api.careCenters.list.input?.parse(req.query) ?? {};
      const { type, query } = parsed;
      const conditions = [];
      if (type) conditions.push(eq(careCenters.centerType, type));
      if (query && query.trim()) {
        const q = `%${query.trim()}%`;
        conditions.push(or(ilike(careCenters.name, q), ilike(careCenters.address, q))!);
      }

      const rows = await (conditions.length ? db.select().from(careCenters).where(and(...conditions)) : db.select().from(careCenters));
      res.json(rows);
    } catch (err) {
      console.error("Care centers list error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.careCenters.create.path, async (req, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;
      const input = api.careCenters.create.input.parse(req.body);
      const [created] = await db.insert(careCenters).values(input).returning();
      res.status(201).json(created);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      console.error("Care center create error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.careCenters.nearby.path, async (req, res) => {
    try {
      const parsed = api.careCenters.nearby.input.parse(req.query);
      const { lat, lng, type, radiusKm, limit } = parsed;
      const rows = await (type
        ? db.select().from(careCenters).where(eq(careCenters.centerType, type))
        : db.select().from(careCenters));

      const enriched = rows
        .map((row) => {
          const cLat = Number(row.lat);
          const cLng = Number(row.lng);
          const distance = distanceKm(lat, lng, cLat, cLng);
          return {
            id: row.id,
            name: row.name,
            centerType: row.centerType,
            address: row.address,
            contactNumber: row.contactNumber,
            lat: cLat,
            lng: cLng,
            isOpen24x7: row.isOpen24x7,
            distanceKm: Number(distance.toFixed(2)),
          };
        })
        .filter((row) => (radiusKm ? row.distanceKm <= radiusKm : true))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, Math.min(Math.max(limit ?? 20, 1), 100));

      res.json(enriched);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      console.error("Care centers nearby error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Doctors in care centers (hospitals/clinics)
  app.get(api.doctors.list.path, async (req, res) => {
    try {
      const parsed = api.doctors.list.input?.parse(req.query) ?? {};
      const { careCenterId, specialization, availableOnly } = parsed;
      const conditions = [];

      if (careCenterId !== undefined) conditions.push(eq(hospitalDoctors.careCenterId, careCenterId));
      if (specialization && specialization.trim()) {
        conditions.push(ilike(hospitalDoctors.specialization, `%${specialization.trim()}%`));
      }
      if (availableOnly === true) conditions.push(eq(hospitalDoctors.isAvailable, true));

      const rows = await (conditions.length
        ? db.select().from(hospitalDoctors).where(and(...conditions))
        : db.select().from(hospitalDoctors));

      res.json(rows);
    } catch (err) {
      console.error("Doctors list error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.doctors.create.path, async (req, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;
      const input = api.doctors.create.input.parse(req.body);

      const [center] = await db
        .select({ id: careCenters.id })
        .from(careCenters)
        .where(eq(careCenters.id, input.careCenterId))
        .limit(1);

      if (!center) {
        return res.status(404).json({ message: "Care center not found" });
      }

      const [created] = await db.insert(hospitalDoctors).values(input).returning();
      res.status(201).json(created);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      console.error("Doctor create error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.doctors.nearbyMatch.path, async (req, res) => {
    try {
      const { symptom, lat, lng, limit } = api.doctors.nearbyMatch.input.parse(req.query);
      const text = symptom.toLowerCase();

      const specRules: Array<{ specialization: string; keywords: string[] }> = [
        { specialization: "Cardiologist", keywords: ["chest pain", "chest tightness", "heart", "palpitation", "bp", "blood pressure"] },
        { specialization: "Neurologist", keywords: ["seizure", "convulsion", "stroke", "fainting", "headache", "paralysis", "numbness"] },
        { specialization: "Pulmonologist", keywords: ["breathing", "shortness of breath", "asthma", "wheezing", "cough", "oxygen"] },
        { specialization: "Gastroenterologist", keywords: ["stomach", "abdominal", "vomit", "nausea", "diarrhea", "acid", "liver"] },
        { specialization: "Gynecologist", keywords: ["pregnancy", "period", "menstrual", "uterus", "pelvic"] },
        { specialization: "Pediatrician", keywords: ["child", "baby", "infant", "kid"] },
        { specialization: "Orthopedic Surgeon", keywords: ["bone", "joint", "fracture", "back pain", "knee", "sprain"] },
        { specialization: "Dermatologist", keywords: ["skin", "rash", "itch", "allergy", "acne"] },
        { specialization: "ENT Specialist", keywords: ["ear", "nose", "throat", "sinus", "hearing"] },
        { specialization: "Ophthalmologist", keywords: ["eye", "vision", "blurred", "red eye"] },
        { specialization: "Urologist", keywords: ["urine", "kidney stone", "urology"] },
        { specialization: "General Physician", keywords: ["fever", "infection", "fatigue", "weakness"] },
      ];

      const recommendedSpecializations = specRules
        .filter((r) => r.keywords.some((k) => text.includes(k)))
        .map((r) => r.specialization);

      const effectiveSpecs =
        recommendedSpecializations.length > 0 ? recommendedSpecializations : ["General Physician"];

      const specConditions = effectiveSpecs.map((s) => ilike(hospitalDoctors.specialization, `%${s}%`));
      const rows = await db
        .select({
          doctorId: hospitalDoctors.id,
          doctorName: hospitalDoctors.name,
          specialization: hospitalDoctors.specialization,
          experienceYears: hospitalDoctors.experienceYears,
          rating: hospitalDoctors.rating,
          hospitalId: careCenters.id,
          hospitalName: careCenters.name,
          hospitalAddress: careCenters.address,
          hospitalLat: careCenters.lat,
          hospitalLng: careCenters.lng,
        })
        .from(hospitalDoctors)
        .innerJoin(careCenters, eq(hospitalDoctors.careCenterId, careCenters.id))
        .where(and(eq(hospitalDoctors.isAvailable, true), or(...specConditions)!));

      const doctors = rows
        .map((row) => {
          const hospitalLat = Number(row.hospitalLat);
          const hospitalLng = Number(row.hospitalLng);
          return {
            ...row,
            hospitalLat,
            hospitalLng,
            distanceKm: Number(distanceKm(lat, lng, hospitalLat, hospitalLng).toFixed(2)),
          };
        })
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, Math.min(Math.max(limit ?? 5, 1), 20));

      res.json({ recommendedSpecializations: effectiveSpecs, doctors });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      console.error("Nearby doctor match error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Hospital appointments
  app.post(api.hospitalAppointments.create.path, async (req, res) => {
    try {
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      const input = api.hospitalAppointments.create.input.parse(req.body);

      const [center] = await db
        .select({ id: careCenters.id })
        .from(careCenters)
        .where(eq(careCenters.id, input.careCenterId))
        .limit(1);
      if (!center) return res.status(404).json({ message: "Hospital not found" });

      const [created] = await db
        .insert(hospitalAppointments)
        .values({ ...input, userId: user.id, status: "REQUESTED" })
        .returning();

      res.status(201).json(created);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      console.error("Hospital appointment create error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.hospitalAppointments.listMine.path, async (req, res) => {
    try {
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      const rows = await db
        .select()
        .from(hospitalAppointments)
        .where(eq(hospitalAppointments.userId, user.id))
        .orderBy(desc(hospitalAppointments.createdAt));
      res.json(rows);
    } catch (err) {
      console.error("Hospital appointment list error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Medicine routes
  app.get(api.medicines.list.path, async (req, res) => {
    try {
      const { query, pharmacyId, isEmergency } = req.query;
      const medicines = await storage.getMedicines(
        pharmacyId ? Number(pharmacyId) : undefined,
        isEmergency === 'true' ? true : isEmergency === 'false' ? false : undefined,
        query as string | undefined
      );
      res.json(medicines);
    } catch (err) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.medicines.availabilityPrediction.path, async (req, res) => {
    try {
      const { medicineId, pharmacyId } = api.medicines.availabilityPrediction.input.parse(req.query);

      const [medicine] = await db
        .select({
          id: medicines.id,
          pharmacyId: medicines.pharmacyId,
          stock: medicines.stock,
          createdAt: medicines.createdAt,
        })
        .from(medicines)
        .where(and(eq(medicines.id, medicineId), eq(medicines.pharmacyId, pharmacyId)))
        .limit(1);

      if (!medicine) {
        return res.status(404).json({ message: "Medicine not found for pharmacy" });
      }

      const [pharmacy] = await db
        .select({
          isOpen: pharmacies.isOpen,
          status: pharmacies.status,
        })
        .from(pharmacies)
        .where(eq(pharmacies.id, pharmacyId))
        .limit(1);

      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      const [reservationDemandRow] = await db
        .select({
          total: sql<number>`coalesce(sum(${reservations.quantity}), 0)::int`,
        })
        .from(reservations)
        .where(
          and(
            eq(reservations.medicineId, medicineId),
            eq(reservations.pharmacyId, pharmacyId),
            or(eq(reservations.status, "RESERVED"), eq(reservations.status, "CONFIRMED")),
            sql`${reservations.createdAt} >= ${since}`,
          ),
        );

      const [orderDemandRow] = await db
        .select({
          total: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(
          and(
            eq(orderItems.medicineId, medicineId),
            eq(orders.pharmacyId, pharmacyId),
            or(
              eq(orders.orderStatus, "PLACED"),
              eq(orders.orderStatus, "CONFIRMED"),
              eq(orders.orderStatus, "OUT_FOR_DELIVERY"),
              eq(orders.orderStatus, "DELIVERED"),
            ),
            sql`${orders.createdAt} >= ${since}`,
          ),
        );

      const recent7dDemand = (reservationDemandRow?.total ?? 0) + (orderDemandRow?.total ?? 0);
      const demandPerDay = Number((recent7dDemand / 7).toFixed(2));
      const stock = medicine.stock ?? 0;
      const openBoost = pharmacy?.isOpen ? 0.6 : -1.5;
      const approvalBoost = pharmacy?.status === "APPROVED" ? 0.4 : -0.8;
      const stockCoverageDays = stock / Math.max(demandPerDay, 0.1);

      // ML-style logistic scoring with interpretable features.
      const score =
        1.6 * Math.log(1 + Math.max(stock, 0)) -
        1.2 * demandPerDay +
        0.2 * stockCoverageDays +
        openBoost +
        approvalBoost;

      const probabilityRaw = 1 / (1 + Math.exp(-score));
      const probability = Number(Math.min(0.99, Math.max(0.01, probabilityRaw)).toFixed(4));
      const chancePercent = Number((probability * 100).toFixed(1));
      const level = probability >= 0.75 ? "HIGH" : probability >= 0.45 ? "MEDIUM" : "LOW";

      return res.json({
        medicineId,
        pharmacyId,
        probability,
        chancePercent,
        level,
        stock,
        recent7dDemand,
        demandPerDay,
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Availability prediction error:", err);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.medicines.create.path, async (req, res) => {
    try {
      const input = api.medicines.create.input.parse(req.body);
      const medicine = await storage.createMedicine(input);
      res.status(201).json(medicine);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.medicines.update.path, async (req, res) => {
    try {
      const input = api.medicines.update.input.parse(req.body);
      const medicine = await storage.updateMedicine(Number(req.params.id), input);
      res.json(medicine);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.medicines.delete.path, async (req, res) => {
    await storage.deleteMedicine(Number(req.params.id));
    res.status(204).send();
  });

  // OCR: scan medicine name from image
  app.post(api.medicines.scan.path, async (req, res) => {
    try {
      const { imageBase64 } = api.medicines.scan.input.parse(req.body);

      let extractedText = "";
      if (process.env.OPENAI_API_KEY) {
        const dataUrl = `data:image/jpeg;base64,${imageBase64}`;

        const response = await openai.chat.completions.create({
          model: "gpt-5.1",
          messages: [
            {
              role: "system",
              content:
                "You are an OCR assistant for medicine packaging. " +
                "Look at the image and return ONLY JSON: {\"medicineName\":\"...\",\"visibleText\":\"...\"}. " +
                "medicineName must be the primary brand or generic medicine name. " +
                "If unsure, return empty strings.",
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Extract the main medicine/tablet name and any visible medicine text from this strip image.",
                },
                {
                  type: "image_url",
                  image_url: {
                    url: dataUrl,
                  },
                },
              ],
            } as any,
          ],
          response_format: { type: "json_object" },
        });

        try {
          const parsed = JSON.parse(response.choices[0]?.message?.content ?? "{}");
          extractedText = typeof parsed.medicineName === "string" ? parsed.medicineName.trim() : "";
        } catch {
          extractedText = "";
        }
      }

      // Verify OCR output against medicine data before sending it to search flow.
      let query = "";
      let matchedMedicine:
        | {
            name: string;
            saltComposition: string | null;
            category: string | null;
            requiresPrescription: boolean;
          }
        | undefined;
      if (extractedText) {
        const [exact] = await db
          .select({
            name: medicines.name,
            saltComposition: medicines.saltComposition,
            category: medicines.category,
            requiresPrescription: medicines.requiresPrescription,
          })
          .from(medicines)
          .where(sql`lower(${medicines.name}) = lower(${extractedText})`)
          .limit(1);

        if (exact) {
          query = exact.name;
          matchedMedicine = exact;
        } else {
          const [partial] = await db
            .select({
              name: medicines.name,
              saltComposition: medicines.saltComposition,
              category: medicines.category,
              requiresPrescription: medicines.requiresPrescription,
            })
            .from(medicines)
            .where(
              or(
                ilike(medicines.name, `%${extractedText}%`),
                ilike(medicines.saltComposition, `%${extractedText}%`),
              ),
            )
            .limit(1);

          if (partial) {
            query = partial.name;
            matchedMedicine = partial;
          }
        }
        if (!query) {
          query = extractedText;
        }
      }

      const primaryMedicineName = query || extractedText;
      let scanInfo: {
        medicineName: string;
        genericName: string;
        medicineType: string;
        uses: string[];
        dosageGuidance: string;
        sideEffects: string[];
        warnings: string[];
        interactions: string[];
        emergencySymptoms: string[];
        safetyAdvice: string;
        confidence: number;
        source: "LLM" | "DB_FALLBACK";
      } | null = null;

      if (primaryMedicineName) {
        if (process.env.OPENAI_API_KEY) {
          try {
            const infoResponse = await openai.chat.completions.create({
              model: "gpt-5.1",
              messages: [
                {
                  role: "system",
                  content:
                    "You are a medicine information assistant. " +
                    "Return strict JSON only with safe, non-diagnostic information: " +
                    "{\"medicineName\":\"\",\"genericName\":\"\",\"medicineType\":\"\",\"uses\":[\"\"],\"dosageGuidance\":\"\",\"sideEffects\":[\"\"],\"warnings\":[\"\"],\"interactions\":[\"\"],\"emergencySymptoms\":[\"\"],\"safetyAdvice\":\"\",\"confidence\":0}. " +
                    "Keep confidence between 0 and 1. " +
                    "If details are uncertain, say \"Consult doctor/pharmacist\" and lower confidence.",
                },
                {
                  role: "user",
                  content:
                    `Medicine detected: ${primaryMedicineName}. ` +
                    `Database context: ${JSON.stringify({
                      name: matchedMedicine?.name ?? null,
                      saltComposition: matchedMedicine?.saltComposition ?? null,
                      category: matchedMedicine?.category ?? null,
                      requiresPrescription: matchedMedicine?.requiresPrescription ?? null,
                    })}. ` +
                    "Provide concise medicine information for user view.",
                },
              ],
              response_format: { type: "json_object" },
            });

            const rawInfo = JSON.parse(infoResponse.choices[0]?.message?.content ?? "{}");
            scanInfo = {
              medicineName:
                typeof rawInfo.medicineName === "string" && rawInfo.medicineName.trim()
                  ? rawInfo.medicineName.trim()
                  : primaryMedicineName,
              genericName:
                typeof rawInfo.genericName === "string" && rawInfo.genericName.trim()
                  ? rawInfo.genericName.trim()
                  : matchedMedicine?.saltComposition ?? "Consult doctor/pharmacist",
              medicineType:
                typeof rawInfo.medicineType === "string" && rawInfo.medicineType.trim()
                  ? rawInfo.medicineType.trim()
                  : matchedMedicine?.category ?? "Tablet/Capsule",
              uses: Array.isArray(rawInfo.uses)
                ? rawInfo.uses.filter((v: unknown) => typeof v === "string" && v.trim()).slice(0, 6)
                : [],
              dosageGuidance:
                typeof rawInfo.dosageGuidance === "string" && rawInfo.dosageGuidance.trim()
                  ? rawInfo.dosageGuidance.trim()
                  : "Use only as prescribed by a qualified doctor.",
              sideEffects: Array.isArray(rawInfo.sideEffects)
                ? rawInfo.sideEffects.filter((v: unknown) => typeof v === "string" && v.trim()).slice(0, 6)
                : [],
              warnings: Array.isArray(rawInfo.warnings)
                ? rawInfo.warnings.filter((v: unknown) => typeof v === "string" && v.trim()).slice(0, 6)
                : [],
              interactions: Array.isArray(rawInfo.interactions)
                ? rawInfo.interactions.filter((v: unknown) => typeof v === "string" && v.trim()).slice(0, 6)
                : [],
              emergencySymptoms: Array.isArray(rawInfo.emergencySymptoms)
                ? rawInfo.emergencySymptoms.filter((v: unknown) => typeof v === "string" && v.trim()).slice(0, 6)
                : [],
              safetyAdvice:
                typeof rawInfo.safetyAdvice === "string" && rawInfo.safetyAdvice.trim()
                  ? rawInfo.safetyAdvice.trim()
                  : "Do not self-medicate for severe symptoms. Seek urgent care if condition worsens.",
              confidence:
                typeof rawInfo.confidence === "number"
                  ? Math.max(0, Math.min(1, rawInfo.confidence))
                  : matchedMedicine
                    ? 0.72
                    : 0.45,
              source: "LLM",
            };
          } catch (llmInfoErr) {
            console.error("Medicine info generation failed:", llmInfoErr);
          }
        }

        if (!scanInfo) {
          scanInfo = {
            medicineName: primaryMedicineName,
            genericName: matchedMedicine?.saltComposition ?? "Consult doctor/pharmacist",
            medicineType: matchedMedicine?.category ?? "Tablet/Capsule",
            uses: ["Consult doctor/pharmacist for exact indication."],
            dosageGuidance: "Use only as prescribed by a qualified doctor.",
            sideEffects: ["Nausea", "Dizziness", "Allergic reaction (if sensitive)"],
            warnings: matchedMedicine?.requiresPrescription
              ? ["Prescription medicine. Do not use without doctor advice."]
              : ["Read label instructions before use."],
            interactions: ["Discuss current medicines with your doctor/pharmacist."],
            emergencySymptoms: ["Breathing difficulty", "Severe rash/swelling", "Fainting"],
            safetyAdvice:
              "This is fallback information. Confirm exact dosage and suitability with a doctor/pharmacist.",
            confidence: matchedMedicine ? 0.62 : 0.35,
            source: "DB_FALLBACK",
          };
        }
      }

      res.json({
        query,
        extractedText,
        scanInfo,
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: err.errors[0].message, field: err.errors[0].path.join(".") });
      }
      console.error("Error scanning medicine image:", err);
      res.status(500).json({ message: "Failed to scan medicine image" });
    }
  });

  // Reservation routes
  app.get(api.reservations.list.path, async (req, res) => {
    const user = req.user as any;
    if (!user) return res.status(401).json({ message: "Unauthorized" });
    const reservations = await storage.getReservationsByUserId(user.id);
    res.json(reservations);
  });

  // Detailed reservation history for end users (includes medicine + pharmacy names)
  app.get(api.reservations.history.path, async (req, res) => {
    try {
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const rows = await db
        .select({
          id: reservations.id,
          status: reservations.status,
          quantity: reservations.quantity,
          createdAt: reservations.createdAt,
          expiresAt: reservations.expiresAt,
          medicineId: reservations.medicineId,
          medicineName: medicines.name,
          pharmacyId: reservations.pharmacyId,
          pharmacyName: pharmacies.storeName,
        })
        .from(reservations)
        .innerJoin(medicines, eq(reservations.medicineId, medicines.id))
        .innerJoin(pharmacies, eq(reservations.pharmacyId, pharmacies.id))
        .where(eq(reservations.userId, user.id));

      res.json(rows);
    } catch (err) {
      console.error("Reservation history error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Reservation feed for pharmacy dashboard (includes reserver's name + medicine name)
  app.get(api.reservations.pharmacyHistory.path, async (req, res) => {
    try {
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const myPharmacy = await storage.getPharmacyByUserId(user.id);
      if (!myPharmacy) return res.status(404).json({ message: "Pharmacy not found for this user" });

      const rows = await db
        .select({
          id: reservations.id,
          status: reservations.status,
          quantity: reservations.quantity,
          createdAt: reservations.createdAt,
          expiresAt: reservations.expiresAt,
          medicineId: reservations.medicineId,
          medicineName: medicines.name,
          userId: authUsers.id,
          userName: sql<string>`coalesce(${authUsers.firstName}, '') || ' ' || coalesce(${authUsers.lastName}, '')`,
          userEmail: authUsers.email,
        })
        .from(reservations)
        .innerJoin(medicines, eq(reservations.medicineId, medicines.id))
        .innerJoin(authUsers, eq(reservations.userId, authUsers.id))
        .where(eq(reservations.pharmacyId, myPharmacy.id));

      const normalized = rows.map((r) => ({
        ...r,
        userName: r.userName.trim() || "Unknown User",
      }));
      res.json(normalized);
    } catch (err) {
      console.error("Pharmacy reservation history error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.reservations.create.path, async (req, res) => {
    try {
      const input = api.reservations.create.input.parse(req.body);
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      const reservation = await storage.createReservation(user.id, input);
      res.status(201).json(reservation);
    } catch (err) {
      if (err instanceof Error) {
        return res.status(400).json({ message: err.message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Orders
  app.get(api.orders.list.path, async (req, res) => {
    try {
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const parsed = api.orders.list.input?.parse(req.query) ?? {};
      const { pharmacyId, deliveryPartnerId, status, limit } = parsed;

      const conditions = [];
      if (pharmacyId !== undefined) conditions.push(eq(orders.pharmacyId, pharmacyId));
      if (deliveryPartnerId !== undefined) conditions.push(eq(orders.deliveryPartnerId, deliveryPartnerId));
      if (status) conditions.push(eq(orders.orderStatus, status));
      if (pharmacyId === undefined && deliveryPartnerId === undefined) {
        conditions.push(eq(orders.userId, user.id));
      }

      const baseQuery = db
        .select({
          id: orders.id,
          userId: orders.userId,
          pharmacyId: orders.pharmacyId,
          deliveryPartnerId: orders.deliveryPartnerId,
          totalAmount: orders.totalAmount,
          deliveryAddress: orders.deliveryAddress,
          userLat: orders.userLat,
          userLng: orders.userLng,
          paymentStatus: orders.paymentStatus,
          orderStatus: orders.orderStatus,
          createdAt: orders.createdAt,
          pharmacyName: pharmacies.storeName,
          pharmacyAddress: pharmacies.address,
          itemId: orderItems.id,
          itemMedicineId: orderItems.medicineId,
          itemMedicineName: orderItems.medicineName,
          itemQuantity: orderItems.quantity,
          itemUnitPrice: orderItems.unitPrice,
        })
        .from(orders)
        .leftJoin(pharmacies, eq(orders.pharmacyId, pharmacies.id))
        .leftJoin(orderItems, eq(orders.id, orderItems.orderId));

      const rows = await (conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery)
        .orderBy(desc(orders.createdAt))
        .limit(Math.min(Math.max(limit ?? 150, 1), 500));

      const grouped = new Map<number, any>();
      for (const row of rows) {
        if (!grouped.has(row.id)) {
          grouped.set(row.id, {
            id: row.id,
            userId: row.userId,
            pharmacyId: row.pharmacyId,
            deliveryPartnerId: row.deliveryPartnerId,
            totalAmount: row.totalAmount,
            deliveryAddress: row.deliveryAddress ?? "",
            userLat: row.userLat,
            userLng: row.userLng,
            paymentStatus: row.paymentStatus,
            orderStatus: row.orderStatus,
            createdAt: row.createdAt,
            pharmacyName: row.pharmacyName,
            pharmacyAddress: row.pharmacyAddress,
            items: [],
          });
        }
        if (row.itemId !== null) {
          grouped.get(row.id).items.push({
            id: row.itemId,
            medicineId: row.itemMedicineId,
            medicineName: row.itemMedicineName,
            quantity: row.itemQuantity,
            unitPrice: row.itemUnitPrice,
          });
        }
      }

      res.json(Array.from(grouped.values()));
    } catch (err) {
      console.error("Orders list error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.orders.create.path, async (req, res) => {
    try {
      const input = api.orders.create.input.parse(req.body);
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const created = await storage.createOrder(user.id, input);
      res.status(201).json(created);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      if (err instanceof Error) {
        return res.status(400).json({ message: err.message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.orders.updateStatus.path, async (req, res) => {
    try {
      const input = api.orders.updateStatus.input.parse(req.body);
      const updated = await storage.updateOrder(Number(req.params.id), { orderStatus: input.orderStatus });
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      if (err instanceof Error) {
        return res.status(400).json({ message: err.message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.orders.assignDelivery.path, async (req, res) => {
    try {
      const input = api.orders.assignDelivery.input.parse(req.body);
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const [orderRow] = await db.select().from(orders).where(eq(orders.id, Number(req.params.id))).limit(1);
      if (!orderRow) return res.status(404).json({ message: "Order not found" });

      const myPharmacy = await storage.getPharmacyByUserId(user.id);
      if (!myPharmacy || myPharmacy.id !== orderRow.pharmacyId) {
        return res.status(403).json({ message: "Only respective pharmacy can assign delivery" });
      }

      let deliveryPartnerId = input.deliveryPartnerId;
      if (!deliveryPartnerId) {
        const onlineApprovedPartners = await db
          .select()
          .from(deliveryPartners)
          .where(and(eq(deliveryPartners.status, "APPROVED"), eq(deliveryPartners.isOnline, true)));
        deliveryPartnerId = onlineApprovedPartners[0]?.id;
      }
      if (!deliveryPartnerId) {
        return res.status(400).json({ message: "No online delivery partner available" });
      }

      const updated = await storage.updateOrder(Number(req.params.id), {
        deliveryPartnerId,
        orderStatus: "OUT_FOR_DELIVERY",
      });
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      if (err instanceof Error) {
        return res.status(400).json({ message: err.message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Emergency requests
  app.get(api.emergencyRequests.list.path, async (req, res) => {
    try {
      const parsed = api.emergencyRequests.list.input?.parse(req.query) ?? {};
      const { status, deliveryPartnerId, pharmacyId, limit } = parsed;
      const conditions = [];
      if (status) conditions.push(eq(emergencyRequests.status, status));
      if (deliveryPartnerId !== undefined) conditions.push(eq(emergencyRequests.deliveryPartnerId, deliveryPartnerId));
      if (pharmacyId !== undefined) conditions.push(eq(emergencyRequests.pharmacyId, pharmacyId));

      const baseQuery = db
        .select({
          id: emergencyRequests.id,
          userId: emergencyRequests.userId,
          pharmacyId: emergencyRequests.pharmacyId,
          deliveryPartnerId: emergencyRequests.deliveryPartnerId,
          medicineId: emergencyRequests.medicineId,
          medicineName: emergencyRequests.medicineName,
          quantity: emergencyRequests.quantity,
          deliveryAddress: emergencyRequests.deliveryAddress,
          userLat: emergencyRequests.userLat,
          userLng: emergencyRequests.userLng,
          status: emergencyRequests.status,
          createdAt: emergencyRequests.createdAt,
          pharmacyName: pharmacies.storeName,
          pharmacyAddress: pharmacies.address,
          pharmacyLat: pharmacies.lat,
          pharmacyLng: pharmacies.lng,
        })
        .from(emergencyRequests)
        .leftJoin(pharmacies, eq(emergencyRequests.pharmacyId, pharmacies.id));

      const filteredQuery = conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery;
      const rows = await filteredQuery
        .orderBy(desc(emergencyRequests.createdAt))
        .limit(Math.min(Math.max(limit ?? 100, 1), 500));

      res.json(rows);
    } catch (err) {
      console.error("Emergency list error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.emergencyRequests.create.path, async (req, res) => {
    try {
      const input = api.emergencyRequests.create.input.parse(req.body);
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const createdRequest = await storage.createEmergencyRequest(user.id, input);

      const userLat = input.userLat !== undefined ? Number(input.userLat) : NaN;
      const userLng = input.userLng !== undefined ? Number(input.userLng) : NaN;
      const hasUserCoords = Number.isFinite(userLat) && Number.isFinite(userLng);

      let assignedPartner = null as (typeof deliveryPartners.$inferSelect) | null;
      let request = createdRequest;
      try {
        const onlineApprovedPartners = await db
          .select()
          .from(deliveryPartners)
          .where(and(eq(deliveryPartners.status, "APPROVED"), eq(deliveryPartners.isOnline, true)));

        if (onlineApprovedPartners.length > 0) {
          if (hasUserCoords) {
            assignedPartner =
              [...onlineApprovedPartners]
                .filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
                .sort(
                  (a, b) =>
                    distanceKm(userLat, userLng, Number(a.lat), Number(a.lng)) -
                    distanceKm(userLat, userLng, Number(b.lat), Number(b.lng)),
                )[0] ?? onlineApprovedPartners[0];
          } else {
            assignedPartner = onlineApprovedPartners[0];
          }
        }
      } catch (assignmentError) {
        console.error("Emergency partner assignment error:", assignmentError);
      }

      if (assignedPartner) {
        try {
          // Keep request pending so both pharmacy and assigned partner can process it in their dashboards.
          request = await storage.updateEmergencyRequestStatus(createdRequest.id, "PENDING", assignedPartner.id);
        } catch (statusUpdateError) {
          console.error("Emergency status update error:", statusUpdateError);
        }
      }

      const pharmacy = await storage.getPharmacy(input.pharmacyId);
      const pharmacyNotified = !!pharmacy;
      if (pharmacyNotified) {
        console.log(
          `PHARMACY_NOTIFICATION: Emergency delivery request ${request.id} for ${input.medicineName} sent to pharmacy ${pharmacy!.storeName} (${pharmacy!.id}).`,
        );
      }
      if (assignedPartner) {
        console.log(
          `DELIVERY_NOTIFICATION: Emergency delivery request ${request.id} for ${input.medicineName} assigned to partner ${assignedPartner.id}.`,
        );
      }

      const dispatchMessage = assignedPartner
        ? `the medicine name is ${input.medicineName}. dispatched`
        : "sorry ! no delivery parnters are avaliable  we will reachyou  in a stream speed";

      return res.status(201).json({
        ...request,
        dispatchMessage,
        deliveryPartnerAssigned: !!assignedPartner,
        assignedDeliveryPartnerId: assignedPartner?.id ?? null,
        pharmacyNotificationMessage: pharmacyNotified
          ? "Pharmacist notified for emergency delivery."
          : "Pharmacist notification could not be sent.",
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.emergencyRequests.updateStatus.path, async (req, res) => {
    try {
      const input = api.emergencyRequests.updateStatus.input.parse(req.body);
      const request = await storage.updateEmergencyRequestStatus(
        Number(req.params.id),
        input.status,
        input.deliveryPartnerId,
      );
      res.json(request);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Delivery Partners
  app.get(api.deliveryPartners.list.path, async (req, res) => {
    const partners = await storage.getDeliveryPartners();
    res.json(partners);
  });

  app.post(api.deliveryPartners.create.path, async (req, res) => {
    try {
      const input = api.deliveryPartners.create.input.parse(req.body);
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      const partner = await storage.createDeliveryPartner(user.id, input);
      res.status(201).json(partner);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.deliveryPartners.updateStatus.path, async (req, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;
      const input = api.deliveryPartners.updateStatus.input.parse(req.body);
      const partner = await storage.updateDeliveryPartnerStatus(Number(req.params.id), input.status);
      res.json(partner);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.deliveryPartners.toggleOnline.path, async (req, res) => {
    try {
      const input = api.deliveryPartners.toggleOnline.input.parse(req.body);
      const partner = await storage.updateDeliveryPartnerOnlineStatus(Number(req.params.id), input.isOnline, input.lat, input.lng);
      res.json(partner);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Reminders
  app.get(api.reminders.list.path, async (req, res) => {
    const user = req.user as any;
    if (!user) return res.status(401).json({ message: "Unauthorized" });
    const reminders = await storage.getRemindersByUserId(user.id);
    res.json(reminders);
  });

  app.post(api.reminders.create.path, async (req, res) => {
    try {
      // Manually add startDate to match updated schema if not provided
      const body = { ...req.body, startDate: req.body.startDate ? new Date(req.body.startDate) : new Date() };
      const input = api.reminders.create.input.parse(body);
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      const reminder = await storage.createReminder(user.id, input);
      res.status(201).json(reminder);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Dynamic translations for UI/data labels
  const translationCache = new Map<string, string>();
  app.post(api.translations.translate.path, async (req, res) => {
    try {
      const { language, texts } = api.translations.translate.input.parse(req.body);
      if (language === "en") {
        return res.json({ translations: texts });
      }

      const cached: string[] = [];
      const missingIndexes: number[] = [];
      const missingTexts: string[] = [];

      for (let i = 0; i < texts.length; i++) {
        const text = texts[i] ?? "";
        const key = `${language}:${text}`;
        const hit = translationCache.get(key);
        if (hit) {
          cached[i] = hit;
        } else {
          missingIndexes.push(i);
          missingTexts.push(text);
        }
      }

      if (missingTexts.length === 0) {
        return res.json({ translations: cached });
      }

      if (!process.env.OPENAI_API_KEY) {
        const fallback = [...cached];
        for (let i = 0; i < missingTexts.length; i++) {
          fallback[missingIndexes[i]] = missingTexts[i];
        }
        return res.json({ translations: fallback });
      }

      try {
        const targetLanguage = language === "te" ? "Telugu" : "Hindi";
        const modelRes = await openai.chat.completions.create({
          model: "gpt-5.1",
          messages: [
            {
              role: "system",
              content:
                `Translate each input text to ${targetLanguage}. ` +
                "Keep medicine brand names, doctor names, and proper nouns as close as possible. " +
                "Return strict JSON only: {\"translations\":[\"...\"]} with same array length/order.",
            },
            {
              role: "user",
              content: JSON.stringify({ texts: missingTexts }),
            },
          ],
          response_format: { type: "json_object" },
        });

        const raw = modelRes.choices[0]?.message?.content || "{}";
        const parsed = JSON.parse(raw);
        const generated = Array.isArray(parsed?.translations) ? parsed.translations : [];

        const merged = [...cached];
        for (let i = 0; i < missingTexts.length; i++) {
          const translated = typeof generated[i] === "string" && generated[i].trim().length > 0
            ? generated[i]
            : missingTexts[i];
          merged[missingIndexes[i]] = translated;
          translationCache.set(`${language}:${missingTexts[i]}`, translated);
        }

        return res.json({ translations: merged });
      } catch (err) {
        console.error("Translation model error:", err);
        const fallback = [...cached];
        for (let i = 0; i < missingTexts.length; i++) {
          fallback[missingIndexes[i]] = missingTexts[i];
        }
        return res.json({ translations: fallback });
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Translation route error:", err);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Chatbot
  app.post(api.chatbot.message.path, async (req, res) => {
    type ChatLanguage = "en" | "te" | "hi";
    const resolveLanguage = (value: unknown): ChatLanguage =>
      value === "te" || value === "hi" || value === "en" ? value : "en";

    const languageLabel: Record<ChatLanguage, string> = {
      en: "English",
      te: "Telugu",
      hi: "Hindi",
    };

    const uiText: Record<
      ChatLanguage,
      {
        noDiagnosis: string;
        assessment: string;
        immediate: string;
        nextSteps: string;
        redFlags: string;
        followUps: string;
      }
    > = {
      en: {
        noDiagnosis: "Disclaimer: I do not provide medical diagnosis.",
        assessment: "Assessment",
        immediate: "Immediate Actions:",
        nextSteps: "Next Steps:",
        redFlags: "Red Flags:",
        followUps: "If needed, clarify with doctor:",
      },
      te: {
        noDiagnosis: "గమనిక: నేను వైద్య నిర్ధారణ ఇవ్వను.",
        assessment: "అంచనా",
        immediate: "తక్షణ చర్యలు:",
        nextSteps: "తదుపరి చర్యలు:",
        redFlags: "ప్రమాద సంకేతాలు:",
        followUps: "అవసరమైతే డాక్టర్‌ను అడగండి:",
      },
      hi: {
        noDiagnosis: "अस्वीकरण: मैं चिकित्सा निदान नहीं देता।",
        assessment: "आकलन",
        immediate: "तुरंत कदम:",
        nextSteps: "अगले कदम:",
        redFlags: "खतरे के संकेत:",
        followUps: "ज़रूरत हो तो डॉक्टर से पूछें:",
      },
    };

    const buildDetailedResponse = (
      severity: "MILD" | "MODERATE" | "SEVERE",
      symptomSummary: string,
      language: ChatLanguage,
    ) => {
      const summary = symptomSummary.trim() || "your symptoms";
      if (language === "te") {
        if (severity === "SEVERE") {
          return (
            "గమనిక: నేను వైద్య నిర్ధారణ ఇవ్వను.\n" +
            `అంచనా: ${summary} అధిక ప్రమాదంగా కనిపిస్తోంది.\n` +
            "తక్షణ చర్య:\n" +
            "1. వెంటనే 108 కి కాల్ చేయండి.\n" +
            "2. సమీప ఎమర్జెన్సీ ఆసుపత్రికి వెంటనే వెళ్లండి.\n" +
            "3. ఇంటి చిట్కాల కోసం ఆలస్యం చేయవద్దు.\n" +
            "4. సాధ్యమైతే కుటుంబ సభ్యుడిని వెంట తీసుకెళ్లి, ప్రస్తుతం వాడుతున్న మందులు వెంట పెట్టుకోండి."
          );
        }
        if (severity === "MODERATE") {
          return (
            "గమనిక: నేను వైద్య నిర్ధారణ ఇవ్వను.\n" +
            `అంచనా: ${summary} మధ్యస్థ ప్రమాదంగా కనిపిస్తోంది.\n` +
            "సిఫారసు చేసిన చర్యలు:\n" +
            "1. 24 గంటల్లో వైద్యుడిని సంప్రదించండి.\n" +
            "2. జ్వరం, నొప్పి, నీరసం, శ్వాసను గమనించండి.\n" +
            "3. ప్రిస్క్రిప్షన్ లేకుండా బలమైన మందులు వాడవద్దు."
          );
        }
        return (
          "గమనిక: నేను వైద్య నిర్ధారణ ఇవ్వను.\n" +
          `అంచనా: ${summary} తక్కువ తీవ్రతగా కనిపిస్తోంది.\n` +
          "స్వీయ సంరక్షణ (24-48 గంటలు):\n" +
          "1. విశ్రాంతి తీసుకోండి, నీరు బాగా తాగండి.\n" +
          "2. తేలికపాటి ఆహారం తీసుకోండి.\n" +
          "3. లక్షణాలు పెరిగితే లేదా 48 గంటలకు మించి ఉంటే డాక్టర్‌ను సంప్రదించండి."
        );
      }

      if (language === "hi") {
        if (severity === "SEVERE") {
          return (
            "अस्वीकरण: मैं चिकित्सा निदान नहीं देता।\n" +
            `आकलन: ${summary} उच्च जोखिम जैसा लग रहा है।\n` +
            "तुरंत कार्रवाई:\n" +
            "1. अभी 108 पर कॉल करें।\n" +
            "2. तुरंत नज़दीकी इमरजेंसी अस्पताल जाएँ।\n" +
            "3. घरेलू उपायों के लिए देर न करें।\n" +
            "4. संभव हो तो परिवार के सदस्य को साथ लें और अपनी दवाइयाँ साथ रखें।"
          );
        }
        if (severity === "MODERATE") {
          return (
            "अस्वीकरण: मैं चिकित्सा निदान नहीं देता।\n" +
            `आकलन: ${summary} मध्यम जोखिम जैसा लग रहा है।\n` +
            "सुझाए गए कदम:\n" +
            "1. 24 घंटे के भीतर डॉक्टर से मिलें।\n" +
            "2. बुखार, दर्द, पानी की कमी और सांस की स्थिति पर नज़र रखें।\n" +
            "3. बिना पर्चे के तेज दवाइयाँ न लें।"
          );
        }
        return (
          "अस्वीकरण: मैं चिकित्सा निदान नहीं देता।\n" +
          `आकलन: ${summary} हल्का लग रहा है।\n` +
          "स्व-देखभाल (24-48 घंटे):\n" +
          "1. आराम करें और पर्याप्त पानी पिएँ।\n" +
          "2. हल्का भोजन लें।\n" +
          "3. लक्षण बढ़ें या 48 घंटे से ज़्यादा रहें तो डॉक्टर से मिलें।"
        );
      }

      if (severity === "SEVERE") {
        return (
          "Disclaimer: I do not provide medical diagnosis.\n" +
          `Assessment: ${summary} appears HIGH RISK.\n` +
          "Immediate Action:\n" +
          "1. Call emergency 108 now.\n" +
          "2. Go to nearest emergency hospital immediately.\n" +
          "3. Do not delay for home remedies.\n" +
          "4. If available, keep a family member with you and carry current medicines.\n" +
          "Emergency Red Flags:\n" +
          "- Chest pain/pressure, breathing difficulty, stroke signs, seizures, fainting, major bleeding, severe abdominal pain, poisoning/overdose.\n" +
          "Safety Note: If symptoms are worsening right now, treat this as an emergency."
        );
      }

      if (severity === "MODERATE") {
        return (
          "Disclaimer: I do not provide medical diagnosis.\n" +
          `Assessment: ${summary} appears MODERATE RISK.\n` +
          "Recommended Next Steps:\n" +
          "1. Consult a qualified doctor within 24 hours.\n" +
          "2. Monitor temperature, pain level, hydration, and breathing.\n" +
          "3. Avoid self-medicating with strong drugs without prescription.\n" +
          "Home Support Until Doctor Visit:\n" +
          "- Rest, fluids, light diet, and regular symptom tracking.\n" +
          "Escalate to Emergency (108) if:\n" +
          "- Breathing worsens, chest pain starts, confusion appears, persistent vomiting, blood in vomit/stool, or fainting."
        );
      }

      return (
        "Disclaimer: I do not provide medical diagnosis.\n" +
        `Assessment: ${summary} appears MILD.\n` +
        "Self-Care Plan (24-48 hours):\n" +
        "1. Rest well and stay hydrated.\n" +
        "2. Eat light food and avoid triggers (oily/spicy foods, dehydration, poor sleep).\n" +
        "3. Use only safe OTC options you already tolerate.\n" +
        "Monitor Symptoms:\n" +
        "- If symptoms persist beyond 48 hours, worsen, or new red flags appear, consult a doctor.\n" +
        "Urgent Red Flags:\n" +
        "- Chest pain, breathing difficulty, severe weakness, confusion, fainting, or uncontrolled vomiting."
      );
    };

    const hasHighSeveritySignals = (content: string) => {
      const text = content.toLowerCase();
      const severeKeywords = [
        "chest pain",
        "severe chest pain",
        "chest pressure",
        "can't breathe",
        "cannot breathe",
        "inability to breathe",
        "breathing difficulty",
        "shortness of breath",
        "breathlessness",
        "cardiac arrest",
        "stroke",
        "stroke symptoms",
        "facial droop",
        "slurred speech",
        "one-sided weakness",
        "sudden confusion",
        "vision loss",
        "unconscious",
        "unconsciousness",
        "fainting",
        "seizure",
        "convulsions",
        "fits",
        "heavy bleeding",
        "severe bleeding",
        "deep wounds",
        "severe burns",
        "vomiting blood",
        "blood in vomit",
        "black stool",
        "blood in stool",
        "heart attack",
        "palpitations with dizziness",
        "very low oxygen",
        "oxygen below",
        "cyanosis",
        "blue lips",
        "blue face",
        "blue lips or face",
        "kidney failure",
        "not passing urine",
        "liver failure",
        "yellow eyes with confusion",
        "severe abdominal pain",
        "appendicitis",
        "pancreatitis",
        "internal bleeding",
        "head injury",
        "brain injury",
        "paralysis",
        "loss of consciousness",
        "anaphylaxis",
        "severe allergic reaction",
        "poisoning",
        "overdose",
        "snake bite",
        "suicidal",
        "suicide",
        "self harm",
      ];
      return severeKeywords.some((k) => text.includes(k));
    };

    const hasModerateSignals = (content: string) => {
      const text = content.toLowerCase();
      const moderateKeywords = [
        "high fever",
        "persistent fever",
        "fever",
        "severe headache",
        "abdominal pain",
        "stomach pain",
        "migraine",
        "back pain",
        "vomiting repeatedly",
        "infection",
        "infection symptoms",
        "persistent cough",
        "vomit",
        "nausea",
        "dehydration",
        "chest tightness",
        "wheezing",
        "ear pain",
        "worsening symptoms",
        "persistent pain",
        "dizziness",
        "pain",
        "swelling",
        "sore throat",
        "headache",
        "diarrhea",
      ];
      return moderateKeywords.some((k) => text.includes(k));
    };

    const hasMildSignals = (content: string) => {
      const text = content.toLowerCase();
      const mildKeywords = [
        "mild headache",
        "common cold",
        "runny nose",
        "sneezing",
        "mild cough",
        "mild fever",
        "body ache",
        "fatigue",
        "mild sore throat",
        "itching",
        "minor allergy",
        "temporary discomfort",
      ];
      return mildKeywords.some((k) => text.includes(k));
    };

    const buildFallback = (content: string, language: ChatLanguage) => {
      const hasSevere = hasHighSeveritySignals(content);
      const hasModerate = hasModerateSignals(content);

      if (hasSevere) {
        return {
          severity: "SEVERE" as const,
          response: buildDetailedResponse("SEVERE", content, language),
        };
      }

      if (hasModerate) {
        return {
          severity: "MODERATE" as const,
          response: buildDetailedResponse("MODERATE", content, language),
        };
      }

      if (hasMildSignals(content) || content.trim().length > 0) {
        return {
          severity: "MILD" as const,
          response: buildDetailedResponse("MILD", content, language),
        };
      }

      return {
        severity: "MILD" as const,
        response: buildDetailedResponse("MILD", content, language),
      };
    };

    const toBulletLines = (title: string, items: unknown, max = 4) => {
      if (!Array.isArray(items)) return "";
      const normalized = items
        .filter((x) => typeof x === "string" && x.trim().length > 0)
        .slice(0, max) as string[];
      if (normalized.length === 0) return "";
      return `${title}\n${normalized.map((x) => `- ${x.trim()}`).join("\n")}`;
    };

    const buildResponseFromModel = (
      payload: any,
      severity: "MILD" | "MODERATE" | "SEVERE",
      userContent: string,
      language: ChatLanguage,
    ) => {
      const text = uiText[language];
      const summary =
        typeof payload?.summary === "string" && payload.summary.trim()
          ? payload.summary.trim()
          : userContent.trim();
      const immediate = toBulletLines(text.immediate, payload?.immediateActions, severity === "SEVERE" ? 5 : 3);
      const nextSteps = toBulletLines(text.nextSteps, payload?.nextSteps, 5);
      const redFlags = toBulletLines(text.redFlags, payload?.redFlags, 5);
      const followUps = toBulletLines(text.followUps, payload?.followUpQuestions, 3);

      const parts = [
        text.noDiagnosis,
        `${text.assessment}: ${summary || "Symptoms noted."}`,
        immediate,
        nextSteps,
        redFlags,
        followUps,
      ].filter((p) => p && p.trim().length > 0);

      return parts.join("\n");
    };

    try {
      const { content, language: rawLanguage } = api.chatbot.message.input.parse(req.body);
      const language = resolveLanguage(rawLanguage);
      if (!process.env.OPENAI_API_KEY) {
        return res.json(buildFallback(content, language));
      }

      try {
        const response = await openai.chat.completions.create({
          model: "gpt-5.1",
          messages: [
            {
              role: "system",
              content:
                "You are an advanced medical triage assistant optimized for safe, practical guidance. " +
                "Classify symptom text into exactly one of MILD, MODERATE, SEVERE. " +
                "Never claim diagnosis certainty; provide triage-level guidance only. " +
                "SEVERE if any life-threatening possibility exists. " +
                "Always classify as SEVERE if any of these appear: severe chest pain, difficulty breathing, shortness of breath, unconsciousness, fainting, seizures/convulsions, stroke symptoms, paralysis, heavy bleeding, deep wounds, severe burns, poisoning, overdose, snake bite, anaphylaxis, cardiac arrest, inability to breathe, blue lips or face, sudden confusion. " +
                "Classify as MODERATE for significant but non-immediate symptoms like high/persistent fever, severe headache, abdominal or stomach pain, migraine, back pain, repeated vomiting, diarrhea, nausea, dehydration, chest tightness, wheezing, infection symptoms, ear pain, worsening or persistent pain. " +
                "Classify as MILD for minor symptoms like mild headache, common cold, runny nose, sneezing, mild cough/fever, body ache, fatigue, mild sore throat, itching, minor allergy, temporary discomfort. " +
                `Write all user-visible text values in ${languageLabel[language]}. ` +
                "Return strict JSON only with this exact shape: " +
                "{\"severity\":\"MILD|MODERATE|SEVERE\",\"summary\":\"...\",\"immediateActions\":[\"...\"],\"nextSteps\":[\"...\"],\"redFlags\":[\"...\"],\"followUpQuestions\":[\"...\"]}. " +
                "Quality rules: be specific, safe, and concise; include actionable steps and escalation thresholds.",
            },
            { role: "user", content },
          ],
          response_format: { type: "json_object" },
        });

        const raw = response.choices[0]?.message?.content || "{}";
        const parsed = JSON.parse(raw);
        let severity =
          parsed?.severity === "SEVERE" || parsed?.severity === "MODERATE" || parsed?.severity === "MILD"
            ? parsed.severity
            : "MILD";
        if (hasHighSeveritySignals(content)) {
          severity = "SEVERE";
        } else if (severity === "MILD" && hasModerateSignals(content)) {
          severity = "MODERATE";
        }
        let responseText = buildResponseFromModel(parsed, severity, content, language);
        if (!responseText || responseText.trim().length < 20) {
          responseText = buildFallback(content, language).response;
        }
        if (severity === "SEVERE" && hasHighSeveritySignals(content)) {
          responseText = buildDetailedResponse("SEVERE", content, language);
        }

        return res.json({ severity, response: responseText });
      } catch (modelErr) {
        console.error("Chatbot model error:", modelErr);
        return res.json(buildFallback(content, language));
      }
    } catch (err) {
      console.error("Chatbot route error:", err);
      return res.json({
        severity: "MILD",
        response:
          "Disclaimer: I do not provide medical diagnosis. Please retry with symptom details. If urgent, contact emergency service 108.",
      });
    }
  });
  // 🔎 Medicine search grouped by pharmacy and sorted by distance (if user coords provided)
  app.get(api.medicines.nearbySearch.path, async (req, res) => {
    try {
      const { q, emergency, lat, lng } = req.query;

      if (typeof q !== "string" || q.trim().length === 0) {
        return res.status(400).json({ error: "Search query required" });
      }

      const userLat = typeof lat === "string" ? Number(lat) : NaN;
      const userLng = typeof lng === "string" ? Number(lng) : NaN;
      const hasUserCoords = Number.isFinite(userLat) && Number.isFinite(userLng);

      const rows = await db
        .select({
          pharmacyId: pharmacies.id,
          pharmacyName: pharmacies.storeName,
          contactNumber: pharmacies.contactNumber,
          address: pharmacies.address,
          pharmacyLat: pharmacies.lat,
          pharmacyLng: pharmacies.lng,
          medicineId: medicines.id,
          medicineName: medicines.name,
          price: medicines.price,
          stock: medicines.stock,
          isEmergencyItem: medicines.isEmergencyItem,
        })
        .from(medicines)
        .innerJoin(pharmacies, eq(medicines.pharmacyId, pharmacies.id))
        .where(
          and(
            ilike(medicines.name, `%${q.trim()}%`),
            eq(pharmacies.status, "APPROVED"),
            emergency === "true" ? eq(medicines.isEmergencyItem, true) : undefined,
          ),
        );

      const grouped = new Map<
        number,
        {
          pharmacyId: number;
          pharmacyName: string;
          contactNumber: string;
          address: string;
          lat: number;
          lng: number;
          distanceKm: number | null;
          medicines: Array<{
            medicineId: number;
            medicineName: string;
            price: string;
            stock: number;
            isEmergencyItem: boolean;
          }>;
        }
      >();

      for (const row of rows) {
        const pharmacyLat = Number(row.pharmacyLat);
        const pharmacyLng = Number(row.pharmacyLng);
        const distance =
          hasUserCoords && Number.isFinite(pharmacyLat) && Number.isFinite(pharmacyLng)
            ? Number(distanceKm(userLat, userLng, pharmacyLat, pharmacyLng).toFixed(2))
            : null;

        if (!grouped.has(row.pharmacyId)) {
          grouped.set(row.pharmacyId, {
            pharmacyId: row.pharmacyId,
            pharmacyName: row.pharmacyName,
            contactNumber: row.contactNumber,
            address: row.address,
            lat: pharmacyLat,
            lng: pharmacyLng,
            distanceKm: distance,
            medicines: [],
          });
        }

        grouped.get(row.pharmacyId)!.medicines.push({
          medicineId: row.medicineId,
          medicineName: row.medicineName,
          price: row.price,
          stock: row.stock,
          isEmergencyItem: row.isEmergencyItem,
        });
      }

      const result = Array.from(grouped.values()).sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return a.pharmacyName.localeCompare(b.pharmacyName);
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });

      res.json(result);
    } catch (error) {
      console.error("Search API error:", error);
      res.status(500).json({ error: "Server error" });
    }
  });

  return httpServer;
}
