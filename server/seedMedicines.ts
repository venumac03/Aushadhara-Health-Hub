import { db } from "./db.ts";
import { pharmacies, medicines } from "../shared/schema.ts";
import { users as authUsers } from "../shared/models/auth.ts";
import { eq } from "drizzle-orm";

async function seed() {
  console.log("Seeding database...");

  const [existingSeedUser] = await db
    .select()
    .from(authUsers)
    .where(eq(authUsers.email, "seed-user@example.com"))
    .limit(1);

  const seedUser =
    existingSeedUser ??
    (
      await db
        .insert(authUsers)
        .values({
          email: "seed-user@example.com",
          firstName: "Seed",
          lastName: "User",
          role: "PHARMACY",
        })
        .returning()
    )[0];

  const insertedPharmacy = await db
    .insert(pharmacies)
    .values([
      {
        userId: seedUser.id,
        storeName: "Health Hub Pharmacy",
        ownerName: "Venu",
        contactNumber: "8309028317",
        drugLicenseNumber: "DL12345",
        gstNumber: "GST12345",
        address: "Bhimavaram",
        lat: "16.5449000",
        lng: "81.5212000",
        isOpen: true,
        status: "APPROVED",
      },
    ])
    .onConflictDoNothing()
    .returning();

  const pharmacyId =
    insertedPharmacy[0]?.id ??
    (
      await db.query.pharmacies.findFirst({
        where: (pharmacy, { eq }) => eq(pharmacy.userId, seedUser.id),
      })
    )?.id;

  if (!pharmacyId) {
    throw new Error("Failed to create or find seed pharmacy");
  }

  console.log("Pharmacy ready with ID:", pharmacyId);
  await db.insert(medicines).values([
    {
      pharmacyId,
      name: "Paracetamol 500mg",
      saltComposition: "Acetaminophen",
      price: "20.00",
      stock: 200,
      isEmergencyItem: true,
    },
    {
      pharmacyId,
      name: "Ibuprofen 400mg",
      saltComposition: "Ibuprofen",
      price: "35.00",
      stock: 150,
      isEmergencyItem: true,
    },
    {
      pharmacyId,
      name: "Amoxicillin 500mg",
      saltComposition: "Amoxicillin",
      price: "85.00",
      stock: 120,
      isEmergencyItem: false,
    },
    {
      pharmacyId,
      name: "Cetirizine 10mg",
      saltComposition: "Cetirizine",
      price: "15.00",
      stock: 180,
      isEmergencyItem: true,
    },
    { pharmacyId, name: "Azithromycin 500mg", saltComposition: "Azithromycin", price: "120.00", stock: 100, isEmergencyItem: false },
    { pharmacyId, name: "Dolo 650", saltComposition: "Paracetamol", price: "30.00", stock: 250, isEmergencyItem: true },
    { pharmacyId, name: "ORS Sachet", saltComposition: "Oral Rehydration Salts", price: "25.00", stock: 300, isEmergencyItem: true },
    { pharmacyId, name: "Pantoprazole 40mg", saltComposition: "Pantoprazole", price: "95.00", stock: 90, isEmergencyItem: false },
    { pharmacyId, name: "Metformin 500mg", saltComposition: "Metformin", price: "60.00", stock: 130, isEmergencyItem: false },
    { pharmacyId, name: "Amlodipine 5mg", saltComposition: "Amlodipine", price: "40.00", stock: 110, isEmergencyItem: false },
    { pharmacyId, name: "Losartan 50mg", saltComposition: "Losartan", price: "55.00", stock: 100, isEmergencyItem: false },
    { pharmacyId, name: "Atorvastatin 10mg", saltComposition: "Atorvastatin", price: "75.00", stock: 95, isEmergencyItem: false },
    { pharmacyId, name: "Levocetirizine 5mg", saltComposition: "Levocetirizine", price: "22.00", stock: 160, isEmergencyItem: true },
    { pharmacyId, name: "Diclofenac 50mg", saltComposition: "Diclofenac", price: "28.00", stock: 140, isEmergencyItem: true },
    { pharmacyId, name: "Cough Syrup", saltComposition: "Dextromethorphan", price: "65.00", stock: 85, isEmergencyItem: true },
    { pharmacyId, name: "Ranitidine 150mg", saltComposition: "Ranitidine", price: "32.00", stock: 100, isEmergencyItem: false },
    { pharmacyId, name: "Clarithromycin 500mg", saltComposition: "Clarithromycin", price: "140.00", stock: 70, isEmergencyItem: false },
    { pharmacyId, name: "Vitamin C Tablets", saltComposition: "Ascorbic Acid", price: "18.00", stock: 200, isEmergencyItem: true },
    { pharmacyId, name: "Calcium Tablets", saltComposition: "Calcium Carbonate", price: "45.00", stock: 130, isEmergencyItem: false },
    { pharmacyId, name: "Insulin Injection", saltComposition: "Human Insulin", price: "350.00", stock: 40, isEmergencyItem: false },
    { pharmacyId, name: "Hydrocortisone Cream", saltComposition: "Hydrocortisone", price: "55.00", stock: 75, isEmergencyItem: true },
    { pharmacyId, name: "Betadine Solution", saltComposition: "Povidone Iodine", price: "70.00", stock: 80, isEmergencyItem: true },
    { pharmacyId, name: "Antacid Tablet", saltComposition: "Magnesium Hydroxide", price: "20.00", stock: 190, isEmergencyItem: true },
    { pharmacyId, name: "Montelukast 10mg", saltComposition: "Montelukast", price: "50.00", stock: 120, isEmergencyItem: false },
    { pharmacyId, name: "Loperamide 2mg", saltComposition: "Loperamide", price: "25.00", stock: 140, isEmergencyItem: true },
    { pharmacyId, name: "Tramadol 50mg", saltComposition: "Tramadol", price: "110.00", stock: 50, isEmergencyItem: false },
    { pharmacyId, name: "Folic Acid 5mg", saltComposition: "Folic Acid", price: "18.00", stock: 170, isEmergencyItem: false },
    { pharmacyId, name: "Iron Tablets", saltComposition: "Ferrous Sulphate", price: "35.00", stock: 150, isEmergencyItem: false },
    { pharmacyId, name: "Prednisolone 10mg", saltComposition: "Prednisolone", price: "65.00", stock: 90, isEmergencyItem: false },
    { pharmacyId, name: "Salbutamol Inhaler", saltComposition: "Salbutamol", price: "180.00", stock: 60, isEmergencyItem: true },
    { pharmacyId, name: "Doxycycline 100mg", saltComposition: "Doxycycline", price: "75.00", stock: 100, isEmergencyItem: false },
    { pharmacyId, name: "Metronidazole 400mg", saltComposition: "Metronidazole", price: "55.00", stock: 110, isEmergencyItem: false },
    { pharmacyId, name: "Clopidogrel 75mg", saltComposition: "Clopidogrel", price: "95.00", stock: 80, isEmergencyItem: false },
    { pharmacyId, name: "Aspirin 75mg", saltComposition: "Aspirin", price: "15.00", stock: 210, isEmergencyItem: true },
    { pharmacyId, name: "Glucose Powder", saltComposition: "Dextrose", price: "30.00", stock: 160, isEmergencyItem: true },
    { pharmacyId, name: "Ondansetron 4mg", saltComposition: "Ondansetron", price: "45.00", stock: 95, isEmergencyItem: true },
    { pharmacyId, name: "Multivitamin Capsules", saltComposition: "Vitamin Complex", price: "65.00", stock: 140, isEmergencyItem: false },
    { pharmacyId, name: "Zinc Tablets", saltComposition: "Zinc Sulphate", price: "28.00", stock: 150, isEmergencyItem: true },
    { pharmacyId, name: "Thyroxine 50mcg", saltComposition: "Levothyroxine", price: "70.00", stock: 85, isEmergencyItem: false },
    { pharmacyId, name: "Topical Pain Spray", saltComposition: "Diclofenac + Menthol", price: "120.00", stock: 60, isEmergencyItem: true },
    { pharmacyId, name: "Cefixime 200mg", saltComposition: "Cefixime", price: "150.00", stock: 70, isEmergencyItem: false },
    { pharmacyId, name: "Rabeprazole 20mg", saltComposition: "Rabeprazole", price: "85.00", stock: 90, isEmergencyItem: false },
    { pharmacyId, name: "Fluconazole 150mg", saltComposition: "Fluconazole", price: "95.00", stock: 75, isEmergencyItem: false },
  ]);
  console.log("Medicines inserted successfully");
  process.exit(0);
}

seed();
