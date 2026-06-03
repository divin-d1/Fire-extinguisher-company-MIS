import { createApp } from './app';
const PORT = Number(process.env.PORT) || 3004;
createApp().listen(PORT, () => console.log(`Inspection service on ${PORT}`));
