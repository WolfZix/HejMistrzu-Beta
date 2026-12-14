export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "READY"
  | "COMPLETED"
  | "CANCELED";

export type PaymentStatus =
  | "PENDING"
  | "PAID"
  | "FAILED";
  
export interface OrderItem {
  productId: number;
  woocommerceId: number | null;
  variationId: number | null;
  productName: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: number;

  customerName: string;
  customerSurname: string;
  email: string;
  phone: string;

  companyName: string | null;
  nip: string | null;

  country: string;
  address: string;
  city: string;
  postalCode: string;

  deliveryMethod: DeliveryMethodType;
  paymentMethod: PaymentMethodType;

  inpostPointName: string | null;
  inpostPointAddress: string | null;
  inpostPointCity: string | null;
  inpostPointPostalCode: string | null;

  subtotal: number;
  shippingPrice: number;
  totalPrice: number;

  status: OrderStatus;
  paymentStatus: PaymentStatus;
  refundStatus: string;
  refundAmount: number | null;

  items: OrderItem[];
  createdAt: string;
}

export interface OrderUser {
  id: number;
  username: string;
  email: string;
}

export type DeliveryMethodType = 
  "InPost Paczkomat 24/7" |
  "InPost Kurier" |
  "InPost Paczkomat Pobranie" |
  "InPost Kurier Pobranie" |
  "Odbiór Osobisty";

export type PaymentMethodType = 
  "Przelewy24" |
  "Karta Kredytowa" |
  "Google Pay" |
  "BLIK" |
  "Płatność przy odbiorze";

export interface OrderData {
  name: string;
  surname: string;
  companyName: string;
  nip: string;
  email: string;
  phone: string;
  country: string;
  address: string;
  city: string;
  postalCode: string;
  deliveryMethod: DeliveryMethodType;
  paymentMethod: PaymentMethodType;
  inPostPoint: InPostPoint | null;
}

export type ValidationErrorsType = {
  name: string;
  surname: string;
  email: string;
  phone: string;
  country: string;
  address: string;
  city: string;
  postalCode: string;
  deliveryMethod: string;
  paymentMethod: string;
  inPostPoint: string;
  privacy: string;
  terms: string;
}

export interface InPostPoint {
  name: string;
  address: string;
  city: string;
  postalCode: string;
}