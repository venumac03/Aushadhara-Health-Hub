import { z } from 'zod';
import {
  insertPharmacySchema,
  insertMedicineSchema,
  insertReservationSchema,
  insertEmergencyRequestSchema,
  insertReminderSchema,
  insertDeliveryPartnerSchema,
  pharmacies,
  medicines,
  reservations,
  emergencyRequests,
  reminders,
  deliveryPartners
} from './schema';
import { users } from './models/auth';

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
  internal: z.object({ message: z.string() }),
  unauthorized: z.object({ message: z.string() }),
};

export const api = {
  auth: {
    me: {
      method: "GET" as const,
      path: "/api/auth/user" as const,
      responses: {
        200: z.custom<typeof users.$inferSelect>().nullable(),
      }
    }
  },
  pharmacies: {
    list: {
      method: "GET" as const,
      path: "/api/pharmacies" as const,
      responses: { 200: z.array(z.custom<typeof pharmacies.$inferSelect>()) }
    },
    get: {
      method: "GET" as const,
      path: "/api/pharmacies/:id" as const,
      responses: { 200: z.custom<typeof pharmacies.$inferSelect>(), 404: errorSchemas.notFound }
    },
    create: {
      method: "POST" as const,
      path: "/api/pharmacies" as const,
      input: insertPharmacySchema,
      responses: { 201: z.custom<typeof pharmacies.$inferSelect>() }
    },
    updateStatus: {
      method: "PATCH" as const,
      path: "/api/pharmacies/:id/status" as const,
      input: z.object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]) }),
      responses: { 200: z.custom<typeof pharmacies.$inferSelect>() }
    },
    toggleOpen: {
      method: "PATCH" as const,
      path: "/api/pharmacies/:id/toggle" as const,
      input: z.object({ isOpen: z.boolean() }),
      responses: { 200: z.custom<typeof pharmacies.$inferSelect>() }
    }
  },
  medicines: {
    list: {
      method: "GET" as const,
      path: "/api/medicines" as const,
      input: z.object({ query: z.string().optional(), pharmacyId: z.coerce.number().optional(), isEmergency: z.boolean().optional() }).optional(),
      responses: { 200: z.array(z.custom<typeof medicines.$inferSelect>()) }
    },
    create: {
      method: "POST" as const,
      path: "/api/medicines" as const,
      input: insertMedicineSchema,
      responses: { 201: z.custom<typeof medicines.$inferSelect>() }
    },
    update: {
      method: "PATCH" as const,
      path: "/api/medicines/:id" as const,
      input: insertMedicineSchema.partial(),
      responses: { 200: z.custom<typeof medicines.$inferSelect>() }
    },
    delete: {
      method: "DELETE" as const,
      path: "/api/medicines/:id" as const,
      responses: { 204: z.void() }
    }
  },
  reservations: {
    list: {
      method: "GET" as const,
      path: "/api/reservations" as const,
      responses: { 200: z.array(z.custom<typeof reservations.$inferSelect>()) }
    },
    create: {
      method: "POST" as const,
      path: "/api/reservations" as const,
      input: insertReservationSchema,
      responses: { 201: z.custom<typeof reservations.$inferSelect>(), 400: errorSchemas.validation }
    }
  },
  emergencyRequests: {
    list: {
      method: "GET" as const,
      path: "/api/emergency-requests" as const,
      input: z.object({ status: z.enum(["PENDING", "ACCEPTED", "PICKED_UP", "DELIVERED", "CANCELLED"]).optional() }).optional(),
      responses: { 200: z.array(z.custom<typeof emergencyRequests.$inferSelect>()) }
    },
    create: {
      method: "POST" as const,
      path: "/api/emergency-requests" as const,
      input: insertEmergencyRequestSchema,
      responses: { 201: z.custom<typeof emergencyRequests.$inferSelect>() }
    },
    updateStatus: {
      method: "PATCH" as const,
      path: "/api/emergency-requests/:id/status" as const,
      input: z.object({ status: z.enum(["PENDING", "ACCEPTED", "PICKED_UP", "DELIVERED", "CANCELLED"]) }),
      responses: { 200: z.custom<typeof emergencyRequests.$inferSelect>() }
    }
  },
  reminders: {
    list: {
      method: "GET" as const,
      path: "/api/reminders" as const,
      responses: { 200: z.array(z.custom<typeof reminders.$inferSelect>()) }
    },
    create: {
      method: "POST" as const,
      path: "/api/reminders" as const,
      input: insertReminderSchema,
      responses: { 201: z.custom<typeof reminders.$inferSelect>() }
    }
  },
  deliveryPartners: {
    list: {
      method: "GET" as const,
      path: "/api/delivery-partners" as const,
      responses: { 200: z.array(z.custom<typeof deliveryPartners.$inferSelect>()) }
    },
    create: {
      method: "POST" as const,
      path: "/api/delivery-partners" as const,
      input: insertDeliveryPartnerSchema,
      responses: { 201: z.custom<typeof deliveryPartners.$inferSelect>() }
    },
    updateStatus: {
      method: "PATCH" as const,
      path: "/api/delivery-partners/:id/status" as const,
      input: z.object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]) }),
      responses: { 200: z.custom<typeof deliveryPartners.$inferSelect>() }
    },
    toggleOnline: {
      method: "PATCH" as const,
      path: "/api/delivery-partners/:id/online" as const,
      input: z.object({ isOnline: z.boolean(), lat: z.coerce.number().optional(), lng: z.coerce.number().optional() }),
      responses: { 200: z.custom<typeof deliveryPartners.$inferSelect>() }
    }
  },
  chatbot: {
    message: {
      method: "POST" as const,
      path: "/api/chatbot/message" as const,
      input: z.object({ content: z.string() }),
      responses: { 200: z.object({ severity: z.enum(["MILD", "MODERATE", "SEVERE"]), response: z.string() }) }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
