# ShopSmart – Multi-Shop Retail Billing & Inventory Management SaaS

ShopSmart is a production-ready, multi-tenant Retail Billing (POS) and Inventory Management SaaS designed for small and medium-sized shops.

---

## 🌟 Key Features

1. **Multi-Shop Tenant Isolation:** Complete database and API query isolation using server-side validated JWT `ShopId` claims. A shop can never access another shop's products, sales, inventory, or customers.
2. **Atomic POS Billing & Stock Deduction:** Sale creation, customer invoice generation, and stock deduction occur within a single database transaction. Prevents overselling and rolls back on failure.
3. **Product Unit Conversions:** Configurable unit conversion per product (e.g., 1 Saram = 10 Packets). Purchase 20 Saram $\rightarrow$ inventory increases automatically by 200 Packets.
4. **Complete Stock Audit Trail (`StockTransactions`):** Immutable double-entry ledger tracking all stock movements (Opening Stock, Purchase, Sale, Damage, Missing, Adjustment, Cancellations).
5. **Gross Profit & Financial Reports:** Automatic calculation of Cost of Goods Sold (COGS) and Estimated Gross Profit based on historical purchase cost snapshots.
6. **Printable Invoices:** Clean receipt view formatted for 80mm thermal and standard receipt printers with dynamic shop details from the database.

---

## 🛠️ Technology Stack

- **Backend:** ASP.NET Core Web API (.NET 9) with Clean Architecture (Domain, Application, Infrastructure, Api)
- **ORM:** Entity Framework Core 9.0
- **Database:** Neon Serverless PostgreSQL (with isolated local file SQLite fallback)
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS
- **Authentication:** JWT Bearer Authentication with Role-Based Access Control (`SuperAdmin`, `ShopOwner`, `ShopStaff`)

---

## 🚀 Quick Start Guide

### 1. Run the Backend API

```bash
cd backend
dotnet run --project src/ShopSmart.Api/ShopSmart.Api.csproj --urls "http://localhost:5000"
```

The database tables will be created automatically, and default seed data (units, demo shops, products, and users) will be populated.

- **API Base URL:** `http://localhost:5000/api`
- **Swagger / OpenAPI:** `http://localhost:5000/openapi/v1.json`

### 2. Plug In Your Neon Database

Open `backend/src/ShopSmart.Api/appsettings.json` and set your Neon connection string:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "postgres://user:password@ep-xyz.ap-southeast-1.aws.neon.tech/shopsmart?sslmode=require"
  }
}
```

*Note: If `DefaultConnection` is left blank, ShopSmart automatically uses a project-isolated local file database (`shopsmart.db`) so no system databases are touched.*

### 3. Run the Frontend

```bash
cd frontend
npm run dev
```

Open your browser at `http://localhost:5173`.

---

## 🔑 Pre-Configured Demo Accounts

| Account / Role | Username | Password | Features Tested |
|---|---|---|---|
| **🌶️ Spice King Masala Owner** | `masala_owner` | `Owner@123` | Unit conversion (1 Saram = 10 Packets), POS billing, damage adjustments |
| **🌿 Green Valley Grocery Owner** | `grocery_owner` | `Owner@123` | Multi-category grocery, weight-based decimal units (Kg), staff management |
| **🛒 Grocery Cashier (Staff)** | `grocery_staff` | `Staff@123` | Express Billing / POS terminal (reports and settings restricted) |
| **👑 Platform Super Admin** | `admin` | `Admin@123` | Platform-wide shop creation, owner provisioning |

---

## 🧪 Automated Test Suite

Run the full xUnit test suite verifying all 22 mandatory business and security rules:

```bash
cd backend
dotnet test tests/ShopSmart.Tests/ShopSmart.Tests.csproj
```

**Verified Scenarios:**
- [x] Multi-shop tenant data isolation (Shop A cannot read Shop B's data)
- [x] Purchase unit conversion (20 Saram $\rightarrow$ 200 Packets stock increase)
- [x] POS billing atomic stock reduction (3 Packets sold $\rightarrow$ stock decreases by 3)
- [x] Overselling prevention validation (selling more than current stock throws error)
- [x] Damage & missing inventory adjustments with audit trail
- [x] Sale cancellation with automatic stock restoration
- [x] Purchase cancellation with automatic stock reversal

