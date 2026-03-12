
  import { storage } from "../server/storage";
  import { db } from "../server/db";
  import { users } from "../shared/models/auth.ts";

  async function seedDatabase() {
    console.log("Seeding database...");
    
    // Create a test user
    const [testUser] = await db.insert(users).values({
      id: "test-user-1",
      email: "test@example.com",
      firstName: "Test",
      lastName: "User",
      role: "PHARMACIST"
    }).onConflictDoNothing().returning();
    
    const pharmacies = await storage.getPharmacies();
    if (pharmacies.length === 0) {
      const p1 = await storage.createPharmacy("test-user-1", {
        storeName: "Apollo Pharmacy",
        ownerName: "Apollo Group",
        contactNumber: "9999999999",
        drugLicenseNumber: "DL-12345",
        gstNumber: "GST-12345",
        address: "123 Health Ave, Medical District",
        lat: "12.9715987",
        lng: "77.5945627"
      });
      
      await storage.updatePharmacyStatus(p1.id, "APPROVED");
      await storage.updatePharmacyOpenStatus(p1.id, true);

      await storage.createMedicine({
        pharmacyId: p1.id,
        name: "Paracetamol 500mg",
        saltComposition: "Paracetamol",
        price: "25.50",
        stock: 100,
        isEmergencyItem: false
      });

      await storage.createMedicine({
        pharmacyId: p1.id,
        name: "Epinephrine Auto-Injector",
        saltComposition: "Epinephrine",
        price: "2500.00",
        stock: 10,
        isEmergencyItem: true
      });
      
      await storage.createMedicine({
        pharmacyId: p1.id,
        name: "Aspirin 81mg",
        saltComposition: "Aspirin",
        price: "45.00",
        stock: 50,
        isEmergencyItem: true
      });
      
      console.log("Database seeded successfully.");
    } else {
      console.log("Database already seeded.");
    }
  }

  seedDatabase().catch(console.error);
  
