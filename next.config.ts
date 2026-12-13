import type { NextConfig } from "next";
import os from "os";

// Розумна функція, яка самостійно знаходить усі поточні IP-адреси вашого ноутбука
const getLocalIPs = (): string[] => {
  const interfaces = os.networkInterfaces();
  const ips: string[] = ['localhost']; // Завжди дозволяємо localhost
  
  for (const name of Object.keys(interfaces)) {
    const networkInterface = interfaces[name];
    if (!networkInterface) continue;
    
    for (const net of networkInterface) {
      // Нам потрібні тільки IPv4 адреси, які не є внутрішніми (не 127.0.0.1)
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
};

// Передаємо знайдені адреси в конфігурацію Next.js
const nextConfig: NextConfig = {
  allowedDevOrigins: getLocalIPs(),
};

export default nextConfig;