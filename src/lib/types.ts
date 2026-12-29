export type Service = { id: string; name: string; description: string; price: number; duration_minutes: number; is_active: boolean; sort_order: number };
export type OrderService = { service_id: string | null; name: string; price: number };
export type Order = {
  id: string; customer_name: string; customer_phone: string; car_photo_url: string | null;
  box_id: number | null; washer_id: string | null; washer_name: string | null;
  scheduled_at: string | null; started_at: string | null; completed_at: string | null; created_at: string;
  status: "NEW" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"; source: string; client_location: string | null;
  total_price: number; duration_minutes: number; washer_earnings: number | null; services: OrderService[];
};
export type Washer = { id: string; login: string; full_name: string; is_active: boolean; salary_type: "PERCENT" | "FIXED"; salary_value: number; cars: number; earned: number };
