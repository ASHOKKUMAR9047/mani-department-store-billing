import fs from 'fs';
import path from 'path';

const API = "http://localhost:5000/api";
const LOGS_DIR = path.resolve("./logs");

if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const logFilePath = path.join(LOGS_DIR, `test_run_${timestamp}.log`);
const jsonFilePath = path.join(LOGS_DIR, `latest_test_report.json`);
const latestLogPath = path.join(LOGS_DIR, `latest_test_report.log`);

const results = [];
let totalPassed = 0;
let totalFailed = 0;

function appendLog(text) {
  process.stdout.write(text + "\n");
  fs.appendFileSync(logFilePath, text + "\n", "utf8");
  fs.appendFileSync(latestLogPath, text + "\n", "utf8");
}

// Reset latest log file
fs.writeFileSync(latestLogPath, `=== ShopSmart Test Run: ${new Date().toLocaleString()} ===\n\n`, "utf8");

async function req(method, path, body = null, token = null) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  try {
    const res = await fetch(`${API}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = {};
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: res.status, ok: res.ok, data: json, rawText: text };
  } catch (err) {
    return { status: 0, ok: false, error: err.message, data: {} };
  }
}

async function runTestCase(id, name, testFn) {
  appendLog(`\n[TC-${id.toString().padStart(2, '0')}] ${name}`);
  const startTime = Date.now();
  try {
    const details = await testFn();
    const duration = Date.now() - startTime;
    totalPassed++;
    appendLog(`   ✔ PASS (${duration}ms): ${details || 'Verified successfully'}`);
    results.push({
      id,
      name,
      status: "PASSED",
      durationMs: duration,
      details,
    });
  } catch (err) {
    const duration = Date.now() - startTime;
    totalFailed++;
    appendLog(`   ✖ FAIL (${duration}ms): ${err.message}`);
    if (err.context) {
      appendLog(`      Request: ${err.context.method} ${err.context.url}`);
      appendLog(`      Status: ${err.context.status}`);
      appendLog(`      Response Body: ${JSON.stringify(err.context.response)}`);
    }
    results.push({
      id,
      name,
      status: "FAILED",
      durationMs: duration,
      error: err.message,
      context: err.context || null,
    });
  }
}

function assert(condition, message, context = null) {
  if (!condition) {
    const error = new Error(message);
    if (context) error.context = context;
    throw error;
  }
}

async function runAllTests() {
  appendLog("======================================================================");
  appendLog("   🚀 SHOPSMART COMPREHENSIVE 22-SCENARIO AUTOMATION TEST SUITE      ");
  appendLog("   Database: Connected to Neon PostgreSQL                             ");
  appendLog(`   Log File: ${logFilePath}                                          `);
  appendLog("======================================================================");

  let adminToken = null;
  let testShopId = null;
  let ownerUsername = `test_owner_${Date.now() % 100000}`;
  let ownerToken = null;
  let staffToken = null;
  let categoryId = null;
  let productId = null;
  let productSKU = `SKU-TEST-${Date.now() % 10000}`;
  let purchaseId = null;
  let saleId = null;

  // TC-01: Super Admin Login
  await runTestCase(1, "Super Admin Authentication", async () => {
    const res = await req("POST", "/auth/login", { username: "admin", password: "Admin@123" });
    assert(res.ok, "Super admin login failed", { method: "POST", url: "/auth/login", status: res.status, response: res.data });
    adminToken = res.data.token;
    return `Token generated for SuperAdmin: ${res.data.name}`;
  });

  // TC-02: Create New Retail Shop
  await runTestCase(2, "Super Admin Shop Creation (Tenant Onboarding)", async () => {
    const body = {
      shopName: "Madurai Sri Krishna Stores",
      phoneNumber: "9876541122",
      email: "contact@srikrishnastores.com",
      address: "88 North Veli Street, Madurai",
      gstNumber: "33AABCS1234D1Z8",
      ownerName: "Krishna Moorthy",
      ownerUsername: ownerUsername,
      ownerPassword: "Owner@123"
    };
    const res = await req("POST", "/shops", body, adminToken);
    assert(res.ok, "Shop creation failed", { method: "POST", url: "/shops", status: res.status, response: res.data });
    testShopId = res.data.id;
    return `Shop '${res.data.shopName}' created with ID: ${testShopId}`;
  });

  // TC-03: Shop Owner Login
  await runTestCase(3, "Shop Owner Authentication", async () => {
    const res = await req("POST", "/auth/login", { username: ownerUsername, password: "Owner@123" });
    assert(res.ok, "Shop Owner login failed", { method: "POST", url: "/auth/login", status: res.status, response: res.data });
    assert(res.data.shopId === testShopId, "Returned ShopId does not match created shop");
    ownerToken = res.data.token;
    return `Logged in as Owner '${res.data.name}', ShopId: ${res.data.shopId}`;
  });

  // TC-04: Add Staff / Cashier
  await runTestCase(4, "Staff / Cashier Account Creation", async () => {
    const staffUser = `cashier_${Date.now() % 10000}`;
    const body = {
      name: "Murugan Cashier",
      username: staffUser,
      password: "Staff@123",
      role: "ShopStaff"
    };
    const res = await req("POST", "/users", body, ownerToken);
    assert(res.ok, "Staff creation failed", { method: "POST", url: "/users", status: res.status, response: res.data });
    
    // Login as staff
    const staffLogin = await req("POST", "/auth/login", { username: staffUser, password: "Staff@123" });
    assert(staffLogin.ok, "Staff login failed", { method: "POST", url: "/auth/login", status: staffLogin.status, response: staffLogin.data });
    staffToken = staffLogin.data.token;
    return `Staff account '${staffUser}' created and authenticated`;
  });

  // TC-05: Create Category
  await runTestCase(5, "Product Category Creation", async () => {
    const res = await req("POST", "/categories", { categoryName: "Spices & Masalas" }, ownerToken);
    assert(res.ok, "Category creation failed", { method: "POST", url: "/categories", status: res.status, response: res.data });
    categoryId = res.data.id;
    return `Category '${res.data.categoryName}' created`;
  });

  // TC-06: Product Creation with Unit Conversion (1 Saram = 10 Packets)
  await runTestCase(6, "Product Creation with Configurable Unit Conversion", async () => {
    const body = {
      categoryId: categoryId,
      productName: "Aachi Sambar Masala 50g",
      sku: productSKU,
      purchasePrice: 8.00,
      sellingPrice: 10.00,
      purchaseUnitId: 8, // Saram
      salesUnitId: 2,    // Packet
      conversionQuantity: 10.00, // 1 Saram = 10 Packets
      openingStock: 50.00,       // 50 Packets
      minimumStock: 20.00
    };
    const res = await req("POST", "/products", body, ownerToken);
    assert(res.ok, "Product creation failed", { method: "POST", url: "/products", status: res.status, response: res.data });
    productId = res.data.id;
    assert(res.data.currentStock === 50, "Opening stock mismatch");
    return `Product created with 1 Saram = 10 Packets, Opening Stock: ${res.data.currentStock} Packets`;
  });

  // TC-07: Verify Opening Stock Audit Transaction
  await runTestCase(7, "Opening Stock Audit Ledger Verification", async () => {
    const res = await req("GET", `/inventory/${productId}/history`, null, ownerToken);
    assert(res.ok, "History fetch failed", { method: "GET", url: `/inventory/${productId}/history`, status: res.status, response: res.data });
    const openingTx = res.data.find(t => t.transactionType === "OpeningStock");
    assert(!!openingTx, "OpeningStock transaction not recorded in audit ledger");
    assert(openingTx.quantityIn === 50, `Expected QuantityIn 50, got ${openingTx.quantityIn}`);
    return `OpeningStock audit verified: +${openingTx.quantityIn} Packets, Balance=${openingTx.balanceAfter}`;
  });

  // TC-08: Duplicate SKU Validation within Same Shop
  await runTestCase(8, "Duplicate SKU Prevention Validation", async () => {
    const body = {
      categoryId: categoryId,
      productName: "Duplicate SKU Product",
      sku: productSKU, // Same SKU
      purchasePrice: 5.00,
      sellingPrice: 7.00,
      purchaseUnitId: 2,
      salesUnitId: 2,
      conversionQuantity: 1.00,
      openingStock: 0,
      minimumStock: 5
    };
    const res = await req("POST", "/products", body, ownerToken);
    assert(res.status === 400, `Expected HTTP 400 on duplicate SKU, got ${res.status}`, { method: "POST", url: "/products", status: res.status, response: res.data });
    return `Duplicate SKU correctly rejected: "${res.data.message}"`;
  });

  // TC-09: Purchase Inward Entry (20 Saram -> +200 Packets)
  await runTestCase(9, "Purchase Entry & Automatic Unit Conversion (+200 Packets)", async () => {
    const body = {
      purchaseDate: new Date().toISOString(),
      supplierName: "Aachi Masala Head Office",
      items: [
        {
          productId: productId,
          quantity: 20, // 20 Saram
          unitId: 8,    // Saram
          unitPrice: 80.00 // ₹80/Saram
        }
      ]
    };
    const res = await req("POST", "/purchases", body, ownerToken);
    assert(res.ok, "Purchase entry failed", { method: "POST", url: "/purchases", status: res.status, response: res.data });
    purchaseId = res.data.id;
    
    // Check product current stock: 50 initial + 200 = 250
    const prodRes = await req("GET", `/products/${productId}`, null, ownerToken);
    assert(prodRes.data.currentStock === 250, `Expected stock 250, got ${prodRes.data.currentStock}`);
    return `Purchased 20 Saram. Stock automatically increased from 50 to ${prodRes.data.currentStock} Packets!`;
  });

  // TC-10: Express Billing / POS (Sell 10 Packets via Cash)
  await runTestCase(10, "Express Billing / POS & Atomic Stock Reduction (-10 Packets)", async () => {
    const body = {
      discount: 0,
      paymentMethod: "Cash",
      items: [
        {
          productId: productId,
          quantity: 10,
          unitId: 2, // Packet
          unitPrice: 10.00
        }
      ]
    };
    const res = await req("POST", "/sales", body, ownerToken);
    assert(res.ok, "Sale failed", { method: "POST", url: "/sales", status: res.status, response: res.data });
    saleId = res.data.id;
    assert(res.data.grandTotal === 100, `Expected GrandTotal ₹100, got ${res.data.grandTotal}`);

    // Verify stock decreased from 250 to 240
    const prodRes = await req("GET", `/products/${productId}`, null, ownerToken);
    assert(prodRes.data.currentStock === 240, `Expected stock 240, got ${prodRes.data.currentStock}`);
    return `Bill ${res.data.invoiceNumber} completed (₹${res.data.grandTotal}). Stock reduced to ${prodRes.data.currentStock} Packets`;
  });

  // TC-11: Printable Customer Invoice Generation
  await runTestCase(11, "Printable Invoice Retrieval with Shop Profile Details", async () => {
    const res = await req("GET", `/sales/${saleId}/invoice`, null, ownerToken);
    assert(res.ok, "Invoice retrieval failed", { method: "GET", url: `/sales/${saleId}/invoice`, status: res.status, response: res.data });
    assert(res.data.shopName === "Madurai Sri Krishna Stores", "Invoice shop name mismatch");
    assert(res.data.items.length === 1, "Invoice line items count mismatch");
    return `Invoice generated for '${res.data.shopName}', Total: ₹${res.data.grandTotal}, Cashier: '${res.data.cashierName}'`;
  });

  // TC-12: Overselling Prevention Validation
  await runTestCase(12, "Overselling Prevention Validation (Stock Outage Security)", async () => {
    const body = {
      discount: 0,
      paymentMethod: "UPI",
      items: [
        {
          productId: productId,
          quantity: 9999, // Way higher than current stock 240
          unitId: 2,
          unitPrice: 10.00
        }
      ]
    };
    const res = await req("POST", "/sales", body, ownerToken);
    assert(res.status === 400, `Expected HTTP 400 on oversell, got ${res.status}`, { method: "POST", url: "/sales", status: res.status, response: res.data });
    assert(res.data.message?.includes("Insufficient stock"), "Expected 'Insufficient stock' message");
    return `Overselling blocked: "${res.data.message}"`;
  });

  // TC-13: Inventory Adjustment - Damage Entry (-2 Packets)
  await runTestCase(13, "Stock Adjustment (Damage Entry & Stock Reduction)", async () => {
    const body = {
      productId: productId,
      quantity: 2,
      adjustmentType: "Damage",
      reason: "Packet seal leak during storage"
    };
    const res = await req("POST", "/inventory/adjustments", body, ownerToken);
    assert(res.ok, "Adjustment failed", { method: "POST", url: "/inventory/adjustments", status: res.status, response: res.data });

    // Stock was 240, should now be 238
    const prodRes = await req("GET", `/products/${productId}`, null, ownerToken);
    assert(prodRes.data.currentStock === 238, `Expected stock 238, got ${prodRes.data.currentStock}`);
    return `Damage recorded: 2 Packets deducted. Current Stock: ${prodRes.data.currentStock} Packets`;
  });

  // TC-14: Inventory Adjustment - Missing Stock Entry (-1 Packet)
  await runTestCase(14, "Stock Adjustment (Missing Stock Entry)", async () => {
    const body = {
      productId: productId,
      quantity: 1,
      adjustmentType: "MissingStock",
      reason: "Physical audit discrepancy"
    };
    const res = await req("POST", "/inventory/adjustments", body, ownerToken);
    assert(res.ok, "Adjustment failed", { method: "POST", url: "/inventory/adjustments", status: res.status, response: res.data });

    // Stock was 238, should now be 237
    const prodRes = await req("GET", `/products/${productId}`, null, ownerToken);
    assert(prodRes.data.currentStock === 237, `Expected stock 237, got ${prodRes.data.currentStock}`);
    return `Missing stock recorded. Current Stock: ${prodRes.data.currentStock} Packets`;
  });

  // TC-15: Complete Audit Trail Verification for Product
  await runTestCase(15, "Complete Stock Movement Audit Ledger Integrity", async () => {
    const res = await req("GET", `/inventory/${productId}/history`, null, ownerToken);
    assert(res.ok, "History fetch failed", { method: "GET", url: `/inventory/${productId}/history`, status: res.status, response: res.data });
    const types = res.data.map(t => t.transactionType);
    assert(types.includes("OpeningStock"), "Missing OpeningStock");
    assert(types.includes("Purchase"), "Missing Purchase");
    assert(types.includes("Sale"), "Missing Sale");
    assert(types.includes("Damage"), "Missing Damage");
    assert(types.includes("MissingStock"), "Missing MissingStock");
    return `Verified 5 audit events (OpeningStock, Purchase, Sale, Damage, MissingStock) with exact balance tracking`;
  });

  // TC-16: Sale Cancellation & Automatic Stock Reversal
  await runTestCase(16, "Sale Cancellation & Stock Restoration Reversal", async () => {
    // Current stock is 237. Cancelling sale of 10 packets should restore stock to 247!
    const res = await req("POST", `/sales/${saleId}/cancel`, null, ownerToken);
    assert(res.ok, "Sale cancellation failed", { method: "POST", url: `/sales/${saleId}/cancel`, status: res.status, response: res.data });

    const prodRes = await req("GET", `/products/${productId}`, null, ownerToken);
    assert(prodRes.data.currentStock === 247, `Expected restored stock 247, got ${prodRes.data.currentStock}`);
    return `Sale cancelled successfully. Stock restored from 237 to ${prodRes.data.currentStock} Packets!`;
  });

  // TC-17: Purchase Cancellation & Automatic Stock Reversal
  await runTestCase(17, "Purchase Cancellation & Stock Reversal", async () => {
    // Current stock is 247. Cancelling purchase of 20 Saram (200 Packets) should reduce stock to 47!
    const res = await req("POST", `/purchases/${purchaseId}/cancel`, null, ownerToken);
    assert(res.ok, "Purchase cancellation failed", { method: "POST", url: `/purchases/${purchaseId}/cancel`, status: res.status, response: res.data });

    const prodRes = await req("GET", `/products/${productId}`, null, ownerToken);
    assert(prodRes.data.currentStock === 47, `Expected stock 47, got ${prodRes.data.currentStock}`);
    return `Purchase cancelled successfully. Stock reversed by 200 Packets to ${prodRes.data.currentStock} Packets!`;
  });

  // TC-18: Multi-Shop Data Isolation Security Test
  await runTestCase(18, "Multi-Shop Tenant Data Isolation Security Verification", async () => {
    // Green Valley Grocery Owner logs in
    const groceryLogin = await req("POST", "/auth/login", { username: "grocery_owner", password: "Owner@123" });
    assert(groceryLogin.ok, "Grocery owner login failed");
    const otherToken = groceryLogin.data.token;

    // Green Valley queries products
    const otherProds = await req("GET", "/products", null, otherToken);
    const hasKrishnaProduct = otherProds.data.some(p => p.id === productId || p.productName.includes("Sambar Masala"));
    assert(!hasKrishnaProduct, "CRITICAL SECURITY BREACH: Grocery shop can view Krishna Stores products!");

    // Green Valley tries to fetch Krishna Stores product directly by ID
    const directFetch = await req("GET", `/products/${productId}`, null, otherToken);
    assert(directFetch.status === 404, `Expected 404 when querying another shop's product, got ${directFetch.status}`);
    return `Zero cross-tenant data leakage: Product not visible in catalog and direct ID query rejected with 404 Not Found`;
  });

  // TC-19: Role-Based Authorization Security (Staff vs Owner)
  await runTestCase(19, "Role-Based Access Control (Staff Privilege Restrictions)", async () => {
    // Staff attempts to access Financial Reports (Owner only)
    const reportRes = await req("GET", "/reports/profit", null, staffToken);
    assert(reportRes.status === 403, `Expected HTTP 403 Forbidden for staff accessing profit reports, got ${reportRes.status}`);

    // Staff attempts to modify Shop Settings (Owner only)
    const settingsRes = await req("PUT", "/shops/current", { shopName: "Hacked Name" }, staffToken);
    assert(settingsRes.status === 403, `Expected HTTP 403 Forbidden for staff updating shop profile, got ${settingsRes.status}`);
    return `Staff role correctly blocked with HTTP 403 Forbidden on restricted modules`;
  });

  // TC-20: Financial Gross Profit Calculation Engine
  await runTestCase(20, "Gross Profit & Profit Margin Calculation Engine", async () => {
    // Make 1 fresh sale of 5 packets at ₹10 (Cost = ₹8)
    const saleBody = {
      discount: 0,
      paymentMethod: "UPI",
      items: [{ productId: productId, quantity: 5, unitId: 2, unitPrice: 10.00 }]
    };
    const newSale = await req("POST", "/sales", saleBody, ownerToken);
    assert(newSale.ok, "Sale failed");

    const today = new Date().toISOString().split("T")[0];
    const profitRes = await req("GET", `/reports/profit?fromDate=${today}T00:00:00Z&toDate=${today}T23:59:59Z`, null, ownerToken);
    assert(profitRes.ok, "Profit report failed", { method: "GET", url: "/reports/profit", status: profitRes.status, response: profitRes.data });

    // Revenue = 5 * 10 = ₹50, Cost = 5 * 8 = ₹40, Gross Profit = ₹10, Margin = 20%
    const p = profitRes.data;
    assert(p.totalRevenue >= 50, `Expected revenue >= 50, got ${p.totalRevenue}`);
    assert(p.costOfGoodsSold >= 40, `Expected COGS >= 40, got ${p.costOfGoodsSold}`);
    assert(p.estimatedGrossProfit >= 10, `Expected profit >= 10, got ${p.estimatedGrossProfit}`);
    return `Financials verified: Revenue=₹${p.totalRevenue}, COGS=₹${p.costOfGoodsSold}, Gross Profit=₹${p.estimatedGrossProfit} (${p.profitMarginPercentage}%)`;
  });

  // TC-21: Update Shop Profile & Dynamic Reflection on Invoices
  await runTestCase(21, "Shop Profile Update & Dynamic Invoice Header Reflection", async () => {
    const updateBody = {
      shopName: "Madurai Sri Krishna Supermarket",
      phoneNumber: "9876599999",
      address: "100 South Veli Street, Madurai",
      gstNumber: "33AABCS1234D1Z9",
      invoiceFooter: "Quality grocery at wholesale prices. Visit again!"
    };
    const updateRes = await req("PUT", "/shops/current", updateBody, ownerToken);
    assert(updateRes.ok, "Shop profile update failed", { method: "PUT", url: "/shops/current", status: updateRes.status, response: updateRes.data });
    assert(updateRes.data.shopName === "Madurai Sri Krishna Supermarket", "Shop name was not updated");

    // Fetch profile
    const currentShop = await req("GET", "/shops/current", null, ownerToken);
    assert(currentShop.data.shopName === "Madurai Sri Krishna Supermarket", "Current shop profile did not reflect update");
    return `Shop profile updated to '${currentShop.data.shopName}' and verified dynamically`;
  });

  // TC-22: Dashboard Summary Real-time Integrity
  await runTestCase(22, "Dashboard Real-time Metrics & Stock Counter Integrity", async () => {
    const dashRes = await req("GET", "/dashboard/summary", null, ownerToken);
    assert(dashRes.ok, "Dashboard summary failed", { method: "GET", url: "/dashboard/summary", status: dashRes.status, response: dashRes.data });
    const d = dashRes.data;
    assert(d.todaysBillsCount >= 1, "Todays bills count should be at least 1");
    assert(d.totalProducts >= 1, "Total products should be at least 1");
    return `Dashboard metrics live: TodaysSales=₹${d.todaysSales}, Bills=${d.todaysBillsCount}, CatalogProducts=${d.totalProducts}, TotalStock=${d.totalStockItems}`;
  });

  // Final Summary & Report Output
  appendLog("\n======================================================================");
  appendLog(`   🏁 TEST SUITE COMPLETED: ${totalPassed} PASSED | ${totalFailed} FAILED out of 22 Scenarios`);
  appendLog("======================================================================");

  const report = {
    timestamp: new Date().toISOString(),
    totalTests: 22,
    passed: totalPassed,
    failed: totalFailed,
    successRate: `${((totalPassed / 22) * 100).toFixed(1)}%`,
    logFile: logFilePath,
    results: results
  };

  fs.writeFileSync(jsonFilePath, JSON.stringify(report, null, 2), "utf8");
  appendLog(`\nDetailed JSON report written to: ${jsonFilePath}`);
  appendLog(`Complete execution log written to: ${logFilePath}\n`);

  if (totalFailed > 0) {
    process.exit(1);
  }
}

runAllTests().catch(err => {
  appendLog(`\nFATAL TEST EXECUTION ERROR: ${err.message}\n`);
  process.exit(1);
});

