export type ServiceCategory = 'Hair' | 'Makeup' | 'Aesthetics' | 'Nails' | 'Mehendi';

export type BookingStatus =
  | 'awaiting_payment'
  | 'pending'
  | 'confirmed'
  | 'in_chair'
  | 'waiting'
  | 'completed'
  | 'late'
  | 'no_show'
  | 'cancelled'
  | 'expired';

export interface ServiceItem {
  id: number;
  category: ServiceCategory;
  name: string;
  description: string;
  price_pkr: number;
  duration_min: number;
  image_url: string;
  active: number;
  sort_order: number;
}

export interface ProductItem {
  id: number;
  category: string;
  name: string;
  size_label: string;
  price_pkr: number;
  in_stock: number;
  image_url: string;
  active: number;
  sort_order: number;
}

export interface BridalPackage {
  id: number;
  name: string;
  days_count: number;
  min_lead_days: number;
  base_price_pkr: number;
  summary: string;
  image_url: string;
  active: number;
  included_service_ids?: number[];
}

export interface BookingRecord {
  id: number;
  token_code: string;
  client_phone: string;
  client_name: string;
  source: 'online' | 'walkin' | 'vip';
  booking_date: string;
  group_id?: string | null;
  day_index?: number;
  package_id?: number | null;
  preferred_artist: string;
  status: BookingStatus;
  assigned_window_start?: string | null;
  assigned_window_end?: string | null;
  total_duration_min: number;
  subtotal_pkr: number;
  discount_pkr: number;
  total_pkr: number;
  notes?: string;
  created_at?: string;
}

export interface CartItem {
  product: ProductItem;
  qty: number;
}

export interface DevTicket {
  id: number;
  title: string;
  category: 'bug' | 'feature' | 'design' | 'urgent';
  message: string;
  status: 'open' | 'in_progress' | 'done';
  created_at: string;
}

export interface TrackResponse {
  found: boolean;
  booking?: BookingRecord;
  position?: number;
  ahead?: number;
  est_wait?: string;
  window_label?: string;
}
