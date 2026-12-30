import { createApp } from './app.js';

const PORT = Number(process.env.PORT ?? 4000);
const app = createApp();

app.listen(PORT, () => {
  console.log(`CareSync EHR API running on http://localhost:${PORT} (docs: /docs)`);
});

