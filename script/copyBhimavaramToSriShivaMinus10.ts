import { db } from "../server/db.ts";
import { pharmacies, medicines } from "../shared/schema.ts";
import { eq } from "drizzle-orm";

function subtractTen(price: string): string {
  const n = Number(price);
  if (!Number.isFinite(n)) return "0.00";
  return (n - 10).toFixed(2);
}

async function run() {
  const [source] = await db
    .select()
    .from(pharmacies)
    .where(eq(pharmacies.storeName, "Apollo Pharmacy Bhimavaram"))
    .limit(1);

  const [target] = await db
    .select()
    .from(pharmacies)
    .where(eq(pharmacies.storeName, "Sri Shiva Medicals and Generals"))
    .limit(1);

  if (!source || !target) {
    throw new Error("Source or target pharmacy not found");
  }

  const sourceMeds = await db
    .select()
    .from(medicines)
    .where(eq(medicines.pharmacyId, source.id));

  const targetMeds = await db
    .select({ name: medicines.name })
    .from(medicines)
    .where(eq(medicines.pharmacyId, target.id));

  const existingNames = new Set(targetMeds.map((m) => m.name));

  const toInsert = sourceMeds
    .filter((m) => !existingNames.has(m.name))
    .map((m) => ({
      pharmacyId: target.id,
      name: m.name,
      saltComposition: m.saltComposition,
      price: subtractTen(m.price),
      stock: m.stock,
      category: m.category,
      isEmergencyItem: m.isEmergencyItem,
      requiresPrescription: m.requiresPrescription,
    }));

  if (toInsert.length > 0) {
    await db.insert(medicines).values(toInsert);
  }

  console.log(
    JSON.stringify(
      {
        sourceId: source.id,
        targetId: target.id,
        sourceCount: sourceMeds.length,
        inserted: toInsert.length,
        preview: toInsert.slice(0, 5).map((m) => ({ name: m.name, price: m.price })),
      },
      null,
      2,
    ),
  );
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
