import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { registerChatRoutes } from "./replit_integrations/chat";
import { registerAudioRoutes } from "./replit_integrations/audio";
import { registerImageRoutes } from "./replit_integrations/image";
import { openai } from "./replit_integrations/audio"; // Reusing the configured openai client

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Set up Replit Auth
  await setupAuth(app);
  registerAuthRoutes(app);
  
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

  // Reservation routes
  app.get(api.reservations.list.path, async (req, res) => {
    const user = req.user as any;
    if (!user) return res.status(401).json({ message: "Unauthorized" });
    const reservations = await storage.getReservationsByUserId(user.id);
    res.json(reservations);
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

  // Emergency requests
  app.get(api.emergencyRequests.list.path, async (req, res) => {
    const { status } = req.query;
    const requests = await storage.getEmergencyRequests(status as "PENDING" | "ACCEPTED" | "PICKED_UP" | "DELIVERED" | "CANCELLED" | undefined);
    res.json(requests);
  });

  app.post(api.emergencyRequests.create.path, async (req, res) => {
    try {
      const input = api.emergencyRequests.create.input.parse(req.body);
      const user = req.user as any;
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      const request = await storage.createEmergencyRequest(user.id, input);
      res.status(201).json(request);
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
      const request = await storage.updateEmergencyRequestStatus(Number(req.params.id), input.status);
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

  // Chatbot
  app.post(api.chatbot.message.path, async (req, res) => {
    try {
      const { content } = api.chatbot.message.input.parse(req.body);
      
      const response = await openai.chat.completions.create({
        model: "gpt-5.1",
        messages: [
          { role: "system", content: "You are an emergency medical triage assistant. You MUST classify the severity of the user's issue into one of three categories: MILD, MODERATE, or SEVERE. \n\nFor MILD issues: provide general advice and suggest a nearby pharmacy.\nFor MODERATE issues: suggest fetching nearest clinics.\nFor SEVERE issues: suggest fetching nearest hospitals immediately.\n\nYour output must be JSON with 'severity' (MILD, MODERATE, SEVERE) and 'response' (your advice, starting with a disclaimer that you do not provide medical diagnosis)." },
          { role: "user", content }
        ],
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      res.json({
        severity: result.severity || "MILD",
        response: result.response || "Please consult a healthcare professional. Disclaimer: This is not medical advice."
      });
    } catch (err) {
      res.status(500).json({ message: "Failed to process chat message" });
    }
  });

  return httpServer;
}
