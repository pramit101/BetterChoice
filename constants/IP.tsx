// Backend base URL, set in the root .env as EXPO_PUBLIC_API_URL.
//   Hosted:  https://<your-app>.up.railway.app
//   Local:   http://<your-laptop-ip>:3000  (phone and laptop on the same network)
// Restart Expo with `npx expo start -c` after changing it.
export const IP = (
  process.env.EXPO_PUBLIC_API_URL ?? "http://172.20.10.2:3000"
).replace(/\/+$/, "");
