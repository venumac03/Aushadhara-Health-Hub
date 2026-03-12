import { z } from 'zod';
import {
  insertPharmacySchema,
  insertCareCenterSchema,
  insertHospitalDoctorSchema,
  insertHospitalAppointmentSchema,
  insertMedicineSchema,
  insertReservationSchema,
  insertEmergencyRequestSchema,
  insertReminderSchema,
  insertDeliveryPartnerSchema,
  pharmacies,
  careCenters,
  hospitalDoctors,
  hospitalAppointments,
  medicines,
  reservations,
  emergencyRequests,
  reminders,
  deliveryPartners,
  orders,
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
  careCenters: {
    list: {
      method: "GET" as const,
      path: "/api/care-centers" as const,
      input: z
        .object({
          type: z.enum(["HOSPITAL", "CLINIC"]).optional(),
          query: z.string().optional(),
        })
        .optional(),
      responses: { 200: z.array(z.custom<typeof careCenters.$inferSelect>()) },
    },
    create: {
      method: "POST" as const,
      path: "/api/care-centers" as const,
      input: insertCareCenterSchema,
      responses: { 201: z.custom<typeof careCenters.$inferSelect>() },
    },
    nearby: {
      method: "GET" as const,
      path: "/api/care-centers/nearby" as const,
      input: z.object({
        lat: z.coerce.number(),
        lng: z.coerce.number(),
        type: z.enum(["HOSPITAL", "CLINIC"]).optional(),
        radiusKm: z.coerce.number().optional(),
        limit: z.coerce.number().optional(),
      }),
      responses: {
        200: z.array(
          z.object({
            id: z.number(),
            name: z.string(),
            centerType: z.string(),
            address: z.string(),
            contactNumber: z.string(),
            lat: z.number(),
            lng: z.number(),
            isOpen24x7: z.boolean(),
            distanceKm: z.number(),
          }),
        ),
      },
    },
  },
  doctors: {
    list: {
      method: "GET" as const,
      path: "/api/doctors" as const,
      input: z
        .object({
          careCenterId: z.coerce.number().optional(),
          specialization: z.string().optional(),
          availableOnly: z.coerce.boolean().optional(),
        })
        .optional(),
      responses: { 200: z.array(z.custom<typeof hospitalDoctors.$inferSelect>()) },
    },
    create: {
      method: "POST" as const,
      path: "/api/doctors" as const,
      input: insertHospitalDoctorSchema,
      responses: { 201: z.custom<typeof hospitalDoctors.$inferSelect>() },
    },
    nearbyMatch: {
      method: "GET" as const,
      path: "/api/doctors/nearby-match" as const,
      input: z.object({
        symptom: z.string().min(1),
        lat: z.coerce.number(),
        lng: z.coerce.number(),
        limit: z.coerce.number().optional(),
      }),
      responses: {
        200: z.object({
          recommendedSpecializations: z.array(z.string()),
          doctors: z.array(
            z.object({
              doctorId: z.number(),
              doctorName: z.string(),
              specialization: z.string(),
              experienceYears: z.number(),
              rating: z.string(),
              hospitalId: z.number(),
              hospitalName: z.string(),
              hospitalAddress: z.string(),
              hospitalLat: z.number(),
              hospitalLng: z.number(),
              distanceKm: z.number(),
            }),
          ),
        }),
      },
    },
  },
  hospitalAppointments: {
    create: {
      method: "POST" as const,
      path: "/api/hospital-appointments" as const,
      input: insertHospitalAppointmentSchema,
      responses: { 201: z.custom<typeof hospitalAppointments.$inferSelect>() },
    },
    listMine: {
      method: "GET" as const,
      path: "/api/hospital-appointments/mine" as const,
      responses: { 200: z.array(z.custom<typeof hospitalAppointments.$inferSelect>()) },
    },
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
    },
    scan: {
      method: "POST" as const,
      path: "/api/medicines/scan" as const,
      input: z.object({
        imageBase64: z.string(), // data without prefix
      }),
      responses: {
        200: z.object({
          query: z.string(), // inferred medicine name text
          extractedText: z.string(),
          scanInfo: z
            .object({
              medicineName: z.string(),
              genericName: z.string(),
              medicineType: z.string(),
              uses: z.array(z.string()),
              dosageGuidance: z.string(),
              sideEffects: z.array(z.string()),
              warnings: z.array(z.string()),
              interactions: z.array(z.string()),
              emergencySymptoms: z.array(z.string()),
              safetyAdvice: z.string(),
              confidence: z.number(),
              source: z.enum(["LLM", "DB_FALLBACK"]),
            })
            .nullable(),
        }),
      },
    },
    nearbySearch: {
      method: "GET" as const,
      path: "/api/search" as const,
      input: z.object({
        q: z.string().min(1),
        lat: z.coerce.number().optional(),
        lng: z.coerce.number().optional(),
        emergency: z.boolean().optional(),
      }),
      responses: {
        200: z.array(
          z.object({
            pharmacyId: z.number(),
            pharmacyName: z.string(),
            contactNumber: z.string(),
            address: z.string(),
            lat: z.number(),
            lng: z.number(),
            distanceKm: z.number().nullable(),
            medicines: z.array(
              z.object({
                medicineId: z.number(),
                medicineName: z.string(),
                price: z.string(),
                stock: z.number(),
                isEmergencyItem: z.boolean(),
              }),
            ),
          }),
        ),
      },
    },
    availabilityPrediction: {
      method: "GET" as const,
      path: "/api/medicines/availability-prediction" as const,
      input: z.object({
        medicineId: z.coerce.number(),
        pharmacyId: z.coerce.number(),
      }),
      responses: {
        200: z.object({
          medicineId: z.number(),
          pharmacyId: z.number(),
          probability: z.number(),
          chancePercent: z.number(),
          level: z.enum(["LOW", "MEDIUM", "HIGH"]),
          stock: z.number(),
          recent7dDemand: z.number(),
          demandPerDay: z.number(),
        }),
      },
    },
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
    },
    history: {
      method: "GET" as const,
      path: "/api/reservations/history" as const,
      responses: {
        200: z.array(
          z.object({
            id: z.number(),
            status: z.enum(["RESERVED", "CONFIRMED", "EXPIRED", "CANCELLED"]),
            quantity: z.number(),
            createdAt: z.coerce.date(),
            expiresAt: z.coerce.date(),
            medicineId: z.number(),
            medicineName: z.string(),
            pharmacyId: z.number(),
            pharmacyName: z.string(),
          }),
        ),
      },
    },
    pharmacyHistory: {
      method: "GET" as const,
      path: "/api/pharmacy/reservations/history" as const,
      responses: {
        200: z.array(
          z.object({
            id: z.number(),
            status: z.enum(["RESERVED", "CONFIRMED", "EXPIRED", "CANCELLED"]),
            quantity: z.number(),
            createdAt: z.coerce.date(),
            expiresAt: z.coerce.date(),
            medicineId: z.number(),
            medicineName: z.string(),
            userId: z.string(),
            userName: z.string(),
            userEmail: z.string().nullable(),
          }),
        ),
      },
    }
  },
  orders: {
    list: {
      method: "GET" as const,
      path: "/api/orders" as const,
      input: z
        .object({
          pharmacyId: z.coerce.number().optional(),
          deliveryPartnerId: z.coerce.number().optional(),
          status: z.enum(["PLACED", "CONFIRMED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]).optional(),
          limit: z.coerce.number().optional(),
        })
        .optional(),
      responses: {
        200: z.array(
          z.object({
            id: z.number(),
            userId: z.string(),
            pharmacyId: z.number(),
            deliveryPartnerId: z.number().nullable(),
            totalAmount: z.string(),
            deliveryAddress: z.string(),
            userLat: z.string().nullable(),
            userLng: z.string().nullable(),
            paymentStatus: z.enum(["PENDING", "PAID", "FAILED"]),
            orderStatus: z.enum(["PLACED", "CONFIRMED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]),
            createdAt: z.coerce.date(),
            pharmacyName: z.string().nullable(),
            pharmacyAddress: z.string().nullable(),
            items: z.array(
              z.object({
                id: z.number(),
                medicineId: z.number(),
                medicineName: z.string(),
                quantity: z.number(),
                unitPrice: z.string(),
              }),
            ),
          }),
        ),
      },
    },
    create: {
      method: "POST" as const,
      path: "/api/orders" as const,
      input: z.object({
        pharmacyId: z.coerce.number(),
        deliveryAddress: z.string().min(1),
        userLat: z.coerce.string().optional(),
        userLng: z.coerce.string().optional(),
        items: z.array(
          z.object({
            medicineId: z.coerce.number(),
            quantity: z.coerce.number().min(1),
          }),
        ).min(1),
      }),
      responses: { 201: z.custom<typeof orders.$inferSelect>() },
    },
    updateStatus: {
      method: "PATCH" as const,
      path: "/api/orders/:id/status" as const,
      input: z.object({
        orderStatus: z.enum(["PLACED", "CONFIRMED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]),
      }),
      responses: { 200: z.custom<typeof orders.$inferSelect>() },
    },
    assignDelivery: {
      method: "PATCH" as const,
      path: "/api/orders/:id/assign-delivery" as const,
      input: z.object({
        deliveryPartnerId: z.coerce.number().optional(),
      }),
      responses: { 200: z.custom<typeof orders.$inferSelect>() },
    },
  },
  emergencyRequests: {
    list: {
      method: "GET" as const,
      path: "/api/emergency-requests" as const,
      input: z
        .object({
          status: z.enum(["PENDING", "ACCEPTED", "PICKED_UP", "DELIVERED", "CANCELLED"]).optional(),
          deliveryPartnerId: z.coerce.number().optional(),
          pharmacyId: z.coerce.number().optional(),
          limit: z.coerce.number().optional(),
        })
        .optional(),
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
      input: z.object({
        status: z.enum(["PENDING", "ACCEPTED", "PICKED_UP", "DELIVERED", "CANCELLED"]),
        deliveryPartnerId: z.coerce.number().optional(),
      }),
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
      input: z.object({ content: z.string(), language: z.enum(["en", "te", "hi"]).optional() }),
      responses: { 200: z.object({ severity: z.enum(["MILD", "MODERATE", "SEVERE"]), response: z.string() }) }
    }
  },
  translations: {
    translate: {
      method: "POST" as const,
      path: "/api/translate" as const,
      input: z.object({
        language: z.enum(["en", "te", "hi"]),
        texts: z.array(z.string()).min(1).max(50),
      }),
      responses: {
        200: z.object({
          translations: z.array(z.string()),
        }),
      },
    },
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
