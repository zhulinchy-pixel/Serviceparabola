export interface TvPackage {
  id: string;
  category: string;
  name: string;
  duration: string;
  price: number;
}

export interface AppConfig {
  businessName: string;
  whatsappNumber: string;
  packages: TvPackage[];
}

export type ActiveTab = 'paket' | 'servis' | 'ai';

export type DeviceType = 'Parabola' | 'TV LED' | 'Receiver' | 'Elektronik Lain';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  suggestService?: boolean;
  detectedDevice?: DeviceType;
}
