import { prisma } from '../src/db/client.js';
import { seedDatabase } from '../src/db/seedData.js';

async function main() {
  await seedDatabase(prisma);
  console.log('Seeded CareSync EHR synthetic dataset successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

