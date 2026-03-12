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

const baseSeed: SeedMedicine[] = [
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

const extraTen: SeedMedicine[] = [
  { name: "Telmisartan 40mg", saltComposition: "Telmisartan", price: "68.00", stock: 120, isEmergencyItem: false },
  { name: "Serratiopeptidase 10mg", saltComposition: "Serratiopeptidase", price: "92.00", stock: 80, isEmergencyItem: false },
  { name: "Mupirocin Ointment", saltComposition: "Mupirocin", price: "145.00", stock: 60, isEmergencyItem: true },
  { name: "Linezolid 600mg", saltComposition: "Linezolid", price: "320.00", stock: 35, isEmergencyItem: false },
  { name: "Domperidone 10mg", saltComposition: "Domperidone", price: "42.00", stock: 110, isEmergencyItem: true },
  { name: "Levofloxacin 500mg", saltComposition: "Levofloxacin", price: "135.00", stock: 70, isEmergencyItem: false },
  { name: "Clonazepam 0.5mg", saltComposition: "Clonazepam", price: "88.00", stock: 50, isEmergencyItem: false },
  { name: "Naproxen 250mg", saltComposition: "Naproxen", price: "48.00", stock: 95, isEmergencyItem: true },
  { name: "Lactulose Syrup", saltComposition: "Lactulose", price: "125.00", stock: 75, isEmergencyItem: true },
  { name: "Amoxyclav 625mg", saltComposition: "Amoxicillin + Clavulanic Acid", price: "210.00", stock: 65, isEmergencyItem: false },
];

async function run() {
  const [pharmacy] = await db
    .select()
    .from(pharmacies)
    .where(eq(pharmacies.storeName, "Raraju Medicals & Generals"))
    .limit(1);

  if (!pharmacy) throw new Error("Raraju pharmacy not found");

  const existing = await db
    .select({ name: medicines.name })
    .from(medicines)
    .where(eq(medicines.pharmacyId, pharmacy.id));

  const existingNames = new Set(existing.map((m) => m.name));
  const combined = [...baseSeed, ...extraTen];

  const toInsert = combined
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
    extraTenAdded: extraTen.map((m) => m.name),
  }, null, 2));
}

run().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
