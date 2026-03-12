import {
  pharmacies,
  medicines,
  reservations,
  emergencyRequests,
  reminders,
  deliveryPartners,
  orders,
  orderItems,
  type InsertPharmacy,
  type InsertMedicine,
  type InsertReservation,
  type InsertEmergencyRequest,
  type InsertReminder,
  type InsertDeliveryPartner,
  type Pharmacy,
  type Medicine,
  type Reservation,
  type EmergencyRequest,
  type Reminder,
  type DeliveryPartner,
  type Order,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, ilike, or, desc } from "drizzle-orm";

export interface IStorage {
  // Pharmacy
  getPharmacies(): Promise<Pharmacy[]>;
  getPharmacy(id: number): Promise<Pharmacy | undefined>;
  getPharmacyByUserId(userId: string): Promise<Pharmacy | undefined>;
  createPharmacy(userId: string, pharmacy: InsertPharmacy): Promise<Pharmacy>;
  updatePharmacyStatus(id: number, status: "PENDING" | "APPROVED" | "REJECTED"): Promise<Pharmacy>;
  updatePharmacyOpenStatus(id: number, isOpen: boolean): Promise<Pharmacy>;

  // Delivery Partner
  getDeliveryPartners(): Promise<DeliveryPartner[]>;
  getDeliveryPartner(id: number): Promise<DeliveryPartner | undefined>;
  getDeliveryPartnerByUserId(userId: string): Promise<DeliveryPartner | undefined>;
  createDeliveryPartner(userId: string, partner: InsertDeliveryPartner): Promise<DeliveryPartner>;
  updateDeliveryPartnerStatus(id: number, status: "PENDING" | "APPROVED" | "REJECTED"): Promise<DeliveryPartner>;
  updateDeliveryPartnerOnlineStatus(id: number, isOnline: boolean, lat?: number, lng?: number): Promise<DeliveryPartner>;

  // Medicine
  getMedicines(pharmacyId?: number, isEmergency?: boolean, query?: string): Promise<Medicine[]>;
  getMedicine(id: number): Promise<Medicine | undefined>;
  createMedicine(medicine: InsertMedicine): Promise<Medicine>;
  updateMedicine(id: number, updates: Partial<InsertMedicine>): Promise<Medicine>;
  deleteMedicine(id: number): Promise<void>;

  // Reservation
  getReservationsByUserId(userId: string): Promise<Reservation[]>;
  getReservationsByPharmacyId(pharmacyId: number): Promise<Reservation[]>;
  createReservation(userId: string, reservation: InsertReservation): Promise<Reservation>;
  updateReservationStatus(id: number, status: "RESERVED" | "CONFIRMED" | "EXPIRED" | "CANCELLED"): Promise<Reservation>;
  
  // Emergency Request
  getEmergencyRequests(status?: "PENDING" | "ACCEPTED" | "PICKED_UP" | "DELIVERED" | "CANCELLED"): Promise<EmergencyRequest[]>;
  getEmergencyRequestsByUserId(userId: string): Promise<EmergencyRequest[]>;
  getEmergencyRequestsByPharmacyId(pharmacyId: number): Promise<EmergencyRequest[]>;
  getEmergencyRequestsByDeliveryPartnerId(deliveryPartnerId: number): Promise<EmergencyRequest[]>;
  createEmergencyRequest(userId: string, request: InsertEmergencyRequest): Promise<EmergencyRequest>;
  updateEmergencyRequestStatus(id: number, status: "PENDING" | "ACCEPTED" | "PICKED_UP" | "DELIVERED" | "CANCELLED", deliveryPartnerId?: number): Promise<EmergencyRequest>;

  // Reminder
  getRemindersByUserId(userId: string): Promise<Reminder[]>;
  createReminder(userId: string, reminder: InsertReminder): Promise<Reminder>;
  deleteReminder(id: number): Promise<void>;
  getPendingRefillReminders(): Promise<Reminder[]>;
  markRefillNotified(id: number): Promise<void>;

  // Orders
  createOrder(
    userId: string,
    payload: {
      pharmacyId: number;
      deliveryAddress: string;
      userLat?: string;
      userLng?: string;
      items: Array<{ medicineId: number; quantity: number }>;
    },
  ): Promise<Order>;
  updateOrder(
    id: number,
    updates: Partial<Pick<Order, "orderStatus" | "deliveryPartnerId" | "paymentStatus">>,
  ): Promise<Order>;
}

export class DatabaseStorage implements IStorage {
  // --- Pharmacy ---
  async getPharmacies(): Promise<Pharmacy[]> {
    return await db.select().from(pharmacies);
  }

  async getPharmacy(id: number): Promise<Pharmacy | undefined> {
    const [pharmacy] = await db.select().from(pharmacies).where(eq(pharmacies.id, id));
    return pharmacy;
  }

  async getPharmacyByUserId(userId: string): Promise<Pharmacy | undefined> {
    const [pharmacy] = await db.select().from(pharmacies).where(eq(pharmacies.userId, userId));
    return pharmacy;
  }

  async createPharmacy(userId: string, pharmacy: InsertPharmacy): Promise<Pharmacy> {
    const [newPharmacy] = await db.insert(pharmacies).values({ ...pharmacy, userId }).returning();
    return newPharmacy;
  }

  async updatePharmacyStatus(id: number, status: "PENDING" | "APPROVED" | "REJECTED"): Promise<Pharmacy> {
    const [updated] = await db.update(pharmacies).set({ status }).where(eq(pharmacies.id, id)).returning();
    return updated;
  }

  async updatePharmacyOpenStatus(id: number, isOpen: boolean): Promise<Pharmacy> {
    const [updated] = await db.update(pharmacies).set({ isOpen }).where(eq(pharmacies.id, id)).returning();
    return updated;
  }

  // --- Delivery Partner ---
  async getDeliveryPartners(): Promise<DeliveryPartner[]> {
    return await db.select().from(deliveryPartners);
  }

  async getDeliveryPartner(id: number): Promise<DeliveryPartner | undefined> {
    const [partner] = await db.select().from(deliveryPartners).where(eq(deliveryPartners.id, id));
    return partner;
  }

  async getDeliveryPartnerByUserId(userId: string): Promise<DeliveryPartner | undefined> {
    const [partner] = await db.select().from(deliveryPartners).where(eq(deliveryPartners.userId, userId));
    return partner;
  }

  async createDeliveryPartner(userId: string, partner: InsertDeliveryPartner): Promise<DeliveryPartner> {
    const [newPartner] = await db
      .insert(deliveryPartners)
      .values({
        ...partner,
        userId,
        status: "PENDING",
      })
      .returning();
    return newPartner;
  }

  async updateDeliveryPartnerStatus(id: number, status: "PENDING" | "APPROVED" | "REJECTED"): Promise<DeliveryPartner> {
    const [updated] = await db.update(deliveryPartners).set({ status }).where(eq(deliveryPartners.id, id)).returning();
    return updated;
  }

  async updateDeliveryPartnerOnlineStatus(id: number, isOnline: boolean, lat?: number, lng?: number): Promise<DeliveryPartner> {
    const updateData: any = { isOnline };
    if (lat !== undefined) updateData.lat = lat.toString();
    if (lng !== undefined) updateData.lng = lng.toString();
    
    const [updated] = await db.update(deliveryPartners).set(updateData).where(eq(deliveryPartners.id, id)).returning();
    return updated;
  }

  // --- Medicine ---
  async getMedicines(pharmacyId?: number, isEmergency?: boolean, query?: string): Promise<Medicine[]> {
    const conditions = [];
    if (pharmacyId !== undefined) conditions.push(eq(medicines.pharmacyId, pharmacyId));
    if (isEmergency !== undefined) conditions.push(eq(medicines.isEmergencyItem, isEmergency));
    if (query && query.trim().length > 0) {
      const searchTerm = `%${query.trim()}%`;
      conditions.push(
        or(
          ilike(medicines.name, searchTerm),
          ilike(medicines.saltComposition, searchTerm),
          ilike(medicines.category, searchTerm),
        )!,
      );
    }
    
    let queryBuilder = db.select().from(medicines);
    if (conditions.length > 0) {
      if (conditions.length === 1) {
        return await queryBuilder.where(conditions[0]);
      } else {
        return await queryBuilder.where(and(...conditions));
      }
    }
    return await queryBuilder;
  }

  async getMedicine(id: number): Promise<Medicine | undefined> {
    const [medicine] = await db.select().from(medicines).where(eq(medicines.id, id));
    return medicine;
  }

  async createMedicine(medicine: InsertMedicine): Promise<Medicine> {
    const [newMedicine] = await db.insert(medicines).values(medicine).returning();
    return newMedicine;
  }

  async updateMedicine(id: number, updates: Partial<InsertMedicine>): Promise<Medicine> {
    const [updated] = await db.update(medicines).set(updates).where(eq(medicines.id, id)).returning();
    return updated;
  }

  async deleteMedicine(id: number): Promise<void> {
    await db.delete(medicines).where(eq(medicines.id, id));
  }

  // --- Reservation ---
  async getReservationsByUserId(userId: string): Promise<Reservation[]> {
    return await db.select().from(reservations).where(eq(reservations.userId, userId));
  }

  async getReservationsByPharmacyId(pharmacyId: number): Promise<Reservation[]> {
    return await db.select().from(reservations).where(eq(reservations.pharmacyId, pharmacyId));
  }

  async createReservation(userId: string, reservation: InsertReservation): Promise<Reservation> {
    return await db.transaction(async (tx) => {
      // 1. Get medicine to check stock
      const [medicine] = await tx.select().from(medicines).where(eq(medicines.id, reservation.medicineId));
      if (!medicine || medicine.stock < reservation.quantity) {
        throw new Error("Insufficient stock");
      }

      // 2. Deduct stock
      await tx.update(medicines)
        .set({ stock: medicine.stock - reservation.quantity })
        .where(eq(medicines.id, reservation.medicineId));

      // 3. Create reservation (expires in 30 mins)
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 30);

      const [newReservation] = await tx.insert(reservations)
        .values({ ...reservation, userId, expiresAt })
        .returning();

      return newReservation;
    });
  }

  async updateReservationStatus(id: number, status: "RESERVED" | "CONFIRMED" | "EXPIRED" | "CANCELLED"): Promise<Reservation> {
    return await db.transaction(async (tx) => {
      const [reservation] = await tx.select().from(reservations).where(eq(reservations.id, id));
      if (!reservation) throw new Error("Reservation not found");

      // If cancelling or expiring, restore stock
      if ((status === "CANCELLED" || status === "EXPIRED") && reservation.status === "RESERVED") {
        const [medicine] = await tx.select().from(medicines).where(eq(medicines.id, reservation.medicineId));
        if (medicine) {
          await tx.update(medicines)
            .set({ stock: medicine.stock + reservation.quantity })
            .where(eq(medicines.id, reservation.medicineId));
        }
      }

      const [updated] = await tx.update(reservations).set({ status }).where(eq(reservations.id, id)).returning();
      return updated;
    });
  }

  // --- Emergency Request ---
  async getEmergencyRequests(status?: "PENDING" | "ACCEPTED" | "PICKED_UP" | "DELIVERED" | "CANCELLED"): Promise<EmergencyRequest[]> {
    if (status) {
      return await db.select().from(emergencyRequests).where(eq(emergencyRequests.status, status));
    }
    return await db.select().from(emergencyRequests);
  }

  async getEmergencyRequestsByUserId(userId: string): Promise<EmergencyRequest[]> {
    return await db.select().from(emergencyRequests).where(eq(emergencyRequests.userId, userId));
  }

  async getEmergencyRequestsByPharmacyId(pharmacyId: number): Promise<EmergencyRequest[]> {
    return await db.select().from(emergencyRequests).where(eq(emergencyRequests.pharmacyId, pharmacyId));
  }

  async getEmergencyRequestsByDeliveryPartnerId(deliveryPartnerId: number): Promise<EmergencyRequest[]> {
    return await db.select().from(emergencyRequests).where(eq(emergencyRequests.deliveryPartnerId, deliveryPartnerId));
  }

  async createEmergencyRequest(userId: string, request: InsertEmergencyRequest): Promise<EmergencyRequest> {
    const [newRequest] = await db.insert(emergencyRequests).values({ ...request, userId }).returning();
    return newRequest;
  }

  async updateEmergencyRequestStatus(id: number, status: "PENDING" | "ACCEPTED" | "PICKED_UP" | "DELIVERED" | "CANCELLED", deliveryPartnerId?: number): Promise<EmergencyRequest> {
    const updateData: any = { status };
    if (deliveryPartnerId !== undefined) {
      updateData.deliveryPartnerId = deliveryPartnerId;
    }
    
    const [updated] = await db.update(emergencyRequests).set(updateData).where(eq(emergencyRequests.id, id)).returning();
    return updated;
  }

  // --- Reminder ---
  async getRemindersByUserId(userId: string): Promise<Reminder[]> {
    return await db.select().from(reminders).where(eq(reminders.userId, userId));
  }

  async createReminder(userId: string, reminder: InsertReminder): Promise<Reminder> {
    // Calculate finish date
    const dailyUsage = reminder.dosagePerIntake * reminder.frequencyPerDay;
    const totalDays = Math.ceil(reminder.totalQuantity / dailyUsage);
    
    const startDate = reminder.startDate || new Date();
    const finishDate = new Date(startDate);
    finishDate.setDate(finishDate.getDate() + totalDays);

    const refillAlertDate = new Date(finishDate);
    // 3 days before finish
    refillAlertDate.setDate(refillAlertDate.getDate() - 3);

    // Test mode: if env var set, trigger 1 min before finish
    if (process.env.REFILL_TEST_MODE === "true") {
      const testAlertDate = new Date(finishDate);
      testAlertDate.setMinutes(testAlertDate.getMinutes() - 1);
      
      const [newReminder] = await db.insert(reminders).values({ 
        ...reminder, 
        userId, 
        startDate,
        finishDate, 
        refillAlertDate: testAlertDate,
        refillNotified: false
      }).returning();
      return newReminder;
    }

    const [newReminder] = await db.insert(reminders).values({ 
      ...reminder, 
      userId, 
      startDate,
      finishDate, 
      refillAlertDate,
      refillNotified: false
    }).returning();
    return newReminder;
  }

  async getPendingRefillReminders(): Promise<Reminder[]> {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    
    // Fetch all reminders where refillNotified is false
    const allReminders = await db.select().from(reminders).where(eq(reminders.refillNotified, false));
    
    // Filter in-memory for safer date comparison as requested (normalize to YYYY-MM-DD)
    return allReminders.filter(r => {
      const alertDate = new Date(r.refillAlertDate);
      
      const alertYMD = alertDate.toISOString().split('T')[0];
      const todayYMD = today.toISOString().split('T')[0];
      
      return alertYMD <= todayYMD;
    });
  }

  async markRefillNotified(id: number): Promise<void> {
    await db.update(reminders).set({ refillNotified: true }).where(eq(reminders.id, id));
  }

  async deleteReminder(id: number): Promise<void> {
    await db.delete(reminders).where(eq(reminders.id, id));
  }

  // --- Orders ---
  async createOrder(
    userId: string,
    payload: {
      pharmacyId: number;
      deliveryAddress: string;
      userLat?: string;
      userLng?: string;
      items: Array<{ medicineId: number; quantity: number }>;
    },
  ): Promise<Order> {
    return await db.transaction(async (tx) => {
      const medicineIds = payload.items.map((i) => i.medicineId);
      const medicineRows = await tx.select().from(medicines).where(or(...medicineIds.map((id) => eq(medicines.id, id)))!);
      const medById = new Map(medicineRows.map((m) => [m.id, m]));

      let totalAmount = 0;
      for (const item of payload.items) {
        const med = medById.get(item.medicineId);
        if (!med) throw new Error(`Medicine ${item.medicineId} not found`);
        if (med.pharmacyId !== payload.pharmacyId) throw new Error("All medicines must belong to same pharmacy");
        if (med.stock < item.quantity) throw new Error(`Insufficient stock for ${med.name}`);
        totalAmount += Number(med.price) * item.quantity;
      }

      const [newOrder] = await tx
        .insert(orders)
        .values({
          userId,
          pharmacyId: payload.pharmacyId,
          totalAmount: totalAmount.toFixed(2),
          deliveryAddress: payload.deliveryAddress,
          userLat: payload.userLat,
          userLng: payload.userLng,
          paymentStatus: "PENDING",
          orderStatus: "PLACED",
        })
        .returning();

      const itemRows = payload.items.map((item) => {
        const med = medById.get(item.medicineId)!;
        return {
          orderId: newOrder.id,
          medicineId: med.id,
          medicineName: med.name,
          quantity: item.quantity,
          unitPrice: String(med.price),
        };
      });

      await tx.insert(orderItems).values(itemRows);

      for (const item of payload.items) {
        const med = medById.get(item.medicineId)!;
        await tx
          .update(medicines)
          .set({ stock: med.stock - item.quantity })
          .where(eq(medicines.id, med.id));
      }

      return newOrder;
    });
  }

  async updateOrder(
    id: number,
    updates: Partial<Pick<Order, "orderStatus" | "deliveryPartnerId" | "paymentStatus">>,
  ): Promise<Order> {
    const [updated] = await db.update(orders).set(updates).where(eq(orders.id, id)).returning();
    if (!updated) throw new Error("Order not found");
    return updated;
  }
}

export const storage = new DatabaseStorage();
