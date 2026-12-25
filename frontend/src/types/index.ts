export type UserRole = 'SuperAdmin' | 'ShopOwner' | 'ShopStaff';
export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Split' | 'Credit';
export type PurchaseStatus = 'Completed' | 'Cancelled';
export type SaleStatus = 'Completed' | 'Cancelled';
export type StockTransactionType =
  | 'OpeningStock'
  | 'Purchase'
  | 'Sale'
  | 'PurchaseReturn'
  | 'SalesReturn'
  | 'Damage'
  | 'MissingStock'
  | 'Adjustment'
  | 'SaleCancellation'
  | 'PurchaseCancellation';

export interface User {
  id: string;
  shopId?: string;
  name: string;
  username: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface Shop {
  id: string;
  shopName: string;
  address?: string;
  phoneNumber: string;
  email?: string;
  gstNumber?: string;
  logoUrl?: string;
  invoiceFooter?: string;
  isActive: boolean;
  createdAt: string;
}

export interface Unit {
  id: number;
  unitName: string;
  shortCode: string;
  isDecimalAllowed: boolean;
}

export interface Category {
  id: string;
  categoryName: string;
  isActive: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  shopId: string;
  categoryId: string;
  categoryName: string;
  productName: string;
  sku?: string;
  barcode?: string;
  purchasePrice: number;
  sellingPrice: number;
  purchaseUnitId: number;
  purchaseUnitName: string;
  salesUnitId: number;
  salesUnitName: string;
  conversionQuantity: number;
  currentStock: number;
  minimumStock: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitId: number;
  unitName: string;
  conversionQuantityAtPurchase: number;
  baseQuantity: number;
  unitPrice: number;
  totalAmount: number;
}

export interface Purchase {
  id: string;
  purchaseNumber: string;
  purchaseDate: string;
  supplierId?: string;
  supplierName?: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  dueDate?: string;
  status: PurchaseStatus;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  items: PurchaseItem[];
}

export interface SalePayment {
  paymentMethod: PaymentMethod;
  amount: number;
  referenceNumber?: string;
}

export interface SaleItem {
  id: string;
  productId: string;
  productName: string;
  sku?: string;
  quantity: number;
  returnedQuantity: number;
  unitId: number;
  unitName: string;
  unitPrice: number;
  costPriceAtSale: number;
  totalAmount: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  saleDate: string;
  subTotal: number;
  discount: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  paymentMethod: PaymentMethod;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  status: SaleStatus;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  items: SaleItem[];
  payments?: SalePayment[];
}

export interface Invoice {
  saleId: string;
  invoiceNumber: string;
  saleDate: string;
  shopName: string;
  shopAddress?: string;
  shopPhone: string;
  gstNumber?: string;
  invoiceFooter?: string;
  subTotal: number;
  discount: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerPhone?: string;
  cashierName: string;
  items: SaleItem[];
  payments?: SalePayment[];
}

export interface Customer {
  id: string;
  customerName: string;
  phoneNumber: string;
  email?: string;
  address?: string;
  gstin?: string;
  creditLimit: number;
  outstandingBalance: number;
  isActive: boolean;
  createdAt: string;
}

export interface CustomerPayment {
  id: string;
  customerId: string;
  customerName: string;
  paymentDate: string;
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  notes?: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  supplierName: string;
  contactPerson?: string;
  phoneNumber: string;
  email?: string;
  gstin?: string;
  address?: string;
  outstandingBalance: number;
  isActive: boolean;
  createdAt: string;
}

export interface SupplierPayment {
  id: string;
  supplierId: string;
  supplierName: string;
  paymentDate: string;
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  notes?: string;
  createdAt: string;
}

export interface StockTransaction {
  id: string;
  productId: string;
  productName: string;
  transactionType: StockTransactionType;
  referenceId?: string;
  quantityIn: number;
  quantityOut: number;
  balanceAfter: number;
  notes?: string;
  createdByName: string;
  createdAt: string;
}

export interface CurrentStockItem {
  productId: string;
  productName: string;
  sku?: string;
  categoryName: string;
  currentStock: number;
  unitName: string;
  minimumStock: number;
  isLowStock: boolean;
  sellingPrice: number;
  purchasePrice: number;
}

export interface DashboardSummary {
  todaysSales: number;
  todaysBillsCount: number;
  totalProducts: number;
  totalStockItems: number;
  lowStockCount: number;
  todaysPurchases: number;
  todaysProfit?: number;
}

export interface RecentSaleSummary {
  id: string;
  invoiceNumber: string;
  saleDate: string;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  itemCount: number;
  customerName?: string;
  paidAmount?: number;
  balanceDue?: number;
}

export interface TopProduct {
  productId: string;
  productName: string;
  quantitySold: number;
  totalRevenue: number;
}

export interface ProfitReport {
  fromDate: string;
  toDate: string;
  totalRevenue: number;
  costOfGoodsSold: number;
  estimatedGrossProfit: number;
  profitMarginPercentage: number;
}

