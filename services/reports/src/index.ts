import { createApp } from './app';
const PORT = Number(process.env.PORT) || 3005;
createApp().listen(PORT, () => console.log(`Report service on ${PORT}`));
