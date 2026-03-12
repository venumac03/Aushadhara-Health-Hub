import { db } from "../server/db.ts";
import { pharmacies, medicines } from "../shared/schema.ts";
import { eq } from "drizzle-orm";

type SeedMedicine = {
  name: string;
  saltComposition: string;
  price: string;
  stock: number;
  isEmergencyItem: boolean;
};

const seedList: SeedMedicine[] = [
  { name: "Paracetamol 500mg", saltComposition: "Acetaminophen", price: "20.00", stock: 200, isEmergencyItem: true },
  { name: "Ibuprofen 400mg", saltComposition: "Ibuprofen", price: "35.00", stock: 150, isEmergencyItem: true },
  { name: "Amoxicillin 500mg", saltComposition: "Amoxicillin", price: "85.00", stock: 120, isEmergencyItem: false },
  { name: "Cetirizine 10mg", saltComposition: "Cetirizine", price: "15.00", stock: 180, isEmergencyItem: true },
  { name: "Azithromycin 500mg", saltComposition: "Azithromycin", price: "120.00", stock: 100, isEmergencyItem: false },
  { name: "Dolo 650", saltComposition: "Paracetamol", price: "30.00", stock: 250, isEmergencyItem: true },
  { name: "ORS Sachet", saltComposition: "Oral Rehydration Salts", price: "25.00", stock: 300, isEmergencyItem: true },
  { name: "Pantoprazole 40mg", saltComposition: "Pantoprazole", price: "95.00", stock: 90, isEmergencyItem: false },
  { name: "Metformin 500mg", saltComposition: "Metformin", price: "60.00", stock: 130, isEmergencyItem: false },
  { name: "Amlodipine 5mg", saltComposition: "Amlodipine", price: "40.00", stock: 110, isEmergencyItem: false },
  { name: "Losartan 50mg", saltComposition: "Losartan", price: "55.00", stock: 100, isEmergencyItem: false },
  { name: "Atorvastatin 10mg", saltComposition: "Atorvastatin", price: "75.00", stock: 95, isEmergencyItem: false },
  { name: "Levocetirizine 5mg", saltComposition: "Levocetirizine", price: "22.00", stock: 160, isEmergencyItem: true },
  { name: "Diclofenac 50mg", saltComposition: "Diclofenac", price: "28.00", stock: 140, isEmergencyItem: true },
  { name: "Cough Syrup", saltComposition: "Dextromethorphan", price: "65.00", stock: 85, isEmergencyItem: true },
  { name: "Ranitidine 150mg", saltComposition: "Ranitidine", price: "32.00", stock: 100, isEmergencyItem: false },
  { name: "Clarithromycin 500mg", saltComposition: "Clarithromycin", price: "140.00", stock: 70, isEmergencyItem: false },
  { name: "Vitamin C Tablets", saltComposition: "Ascorbic Acid", price: "18.00", stock: 200, isEmergencyItem: true },
  { name: "Calcium Tablets", saltComposition: "Calcium Carbonate", price: "45.00", stock: 130, isEmergencyItem: false },
  { name: "Insulin Injection", saltComposition: "Human Insulin", price: "350.00", stock: 40, isEmergencyItem: false },
  { name: "Hydrocortisone Cream", saltComposition: "Hydrocortisone", price: "55.00", stock: 75, isEmergencyItem: true },
  { name: "Betadine Solution", saltComposition: "Povidone Iodine", price: "70.00", stock: 80, isEmergencyItem: true },
  { name: "Antacid Tablet", saltComposition: "Magnesium Hydroxide", price: "20.00", stock: 190, isEmergencyItem: true },
  { name: "Montelukast 10mg", saltComposition: "Montelukast", price: "50.00", stock: 120, isEmergencyItem: false },
  { name: "Loperamide 2mg", saltComposition: "Loperamide", price: "25.00", stock: 140, isEmergencyItem: true },
  { name: "Tramadol 50mg", saltComposition: "Tramadol", price: "110.00", stock: 50, isEmergencyItem: false },
  { name: "Folic Acid 5mg", saltComposition: "Folic Acid", price: "18.00", stock: 170, isEmergencyItem: false },
  { name: "Iron Tablets", saltComposition: "Ferrous Sulphate", price: "35.00", stock: 150, isEmergencyItem: false },
  { name: "Prednisolone 10mg", saltComposition: "Prednisolone", price: "65.00", stock: 90, isEmergencyItem: false },
  { name: "Salbutamol Inhaler", saltComposition: "Salbutamol", price: "180.00", stock: 60, isEmergencyItem: true },
  { name: "Doxycycline 100mg", saltComposition: "Doxycycline", price: "75.00", stock: 100, isEmergencyItem: false },
  { name: "Metronidazole 400mg", saltComposition: "Metronidazole", price: "55.00", stock: 110, isEmergencyItem: false },
  { name: "Clopidogrel 75mg", saltComposition: "Clopidogrel", price: "95.00", stock: 80, isEmergencyItem: false },
  { name: "Aspirin 75mg", saltComposition: "Aspirin", price: "15.00", stock: 210, isEmergencyItem: true },
  { name: "Glucose Powder", saltComposition: "Dextrose", price: "30.00", stock: 160, isEmergencyItem: true },
  { name: "Ondansetron 4mg", saltComposition: "Ondansetron", price: "45.00", stock: 95, isEmergencyItem: true },
  { name: "Multivitamin Capsules", saltComposition: "Vitamin Complex", price: "65.00", stock: 140, isEmergencyItem: false },
  { name: "Zinc Tablets", saltComposition: "Zinc Sulphate", price: "28.00", stock: 150, isEmergencyItem: true },
  { name: "Thyroxine 50mcg", saltComposition: "Levothyroxine", price: "70.00", stock: 85, isEmergencyItem: false },
  { name: "Topical Pain Spray", saltComposition: "Diclofenac + Menthol", price: "120.00", stock: 60, isEmergencyItem: true },
  { name: "Cefixime 200mg", saltComposition: "Cefixime", price: "150.00", stock: 70, isEmergencyItem: false },
  { name: "Rabeprazole 20mg", saltComposition: "Rabeprazole", price: "85.00", stock: 90, isEmergencyItem: false },
  { name: "Fluconazole 150mg", saltComposition: "Fluconazole", price: "95.00", stock: 75, isEmergencyItem: false },
];

const removedMedicineNames = new Set([
  "Ranitidine 150mg",
  "Clarithromycin 500mg",
  "Insulin Injection",
  "Tramadol 50mg",
  "Prednisolone 10mg",
  "Clopidogrel 75mg",
  "Thyroxine 50mcg",
  "Cefixime 200mg",
  "Rabeprazole 20mg",
  "Fluconazole 150mg",
]);

async function run() {
  const [pharmacy] = await db
    .select()
    .from(pharmacies)
    .where(eq(pharmacies.storeName, "Apollo Pharmacy Apollo Hospitals"))
    .limit(1);

  if (!pharmacy) throw new Error("Apollo pharmacy not found");

  const existing = await db
    .select({ name: medicines.name })
    .from(medicines)
    .where(eq(medicines.pharmacyId, pharmacy.id));

  const existingNames = new Set(existing.map((m) => m.name));

  const filtered = seedList.filter((m) => !removedMedicineNames.has(m.name));

  const toInsert = filtered
    .filter((m) => !existingNames.has(m.name))
    .map((m) => ({
      pharmacyId: pharmacy.id,
      name: m.name,
      saltComposition: m.saltComposition,
      price: m.price,
      stock: m.stock,
      isEmergencyItem: m.isEmergencyItem,
    }));

  if (toInsert.length > 0) {
    await db.insert(medicines).values(toInsert);
  }

  console.log(JSON.stringify({
    pharmacyId: pharmacy.id,
    inserted: toInsert.length,
    removedCount: removedMedicineNames.size,
    removedMedicines: Array.from(removedMedicineNames),
  }, null, 2));
}

run().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
