export interface Branch {
  id: string;
  slug: string;
  name: string;
  district: string;
  city: string;
  address: string;
  phone: string;
  openHours: string;
  lat: number;
  lng: number;
  imageUrl: string;
  servicesAvailable: string[];
  ratingAvg: number;
  reviewCount: number;
}

export interface TimeSlot {
  slotId: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  available: boolean;
  isPast?: boolean;
  exceedsClosingTime?: boolean;
  estimatedEndTime?: string | null;
}

export interface PetBookingInfo {
  petName: string;
  petType: 'DOG' | 'CAT';
  weightKg: number;
  notes?: string;
  lastVaccineDate?: string;
}
