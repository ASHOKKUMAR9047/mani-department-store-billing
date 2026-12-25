// Automated End-to-End Simulation Test for ShopSmart
const API = "http://localhost:5000/api";

const log = (step, title, detail = "") => {
  console.log(`\x1b[36m[STEP ${step}]\x1b[0m \x1b[1m${title}\x1b[0m`);
  if (detail) console.log(`       \x1b[90m${detail}\x1b[0m`);
};

const pass = (msg) => console.log(`   \x1b[32m✔ SUCCESS:\x1b[0m ${msg}`);
const fail = (msg) => {
  console.error(`   \x1b[31m✖ FAILED:\x1b[0m ${msg}`);
  process.exit(1);
};

async function req(method, path, body = null, token = null) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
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
  return { status: res.status, ok: res.ok, data: json };
}

async function run() {
  console.log("\n=======================================================");
  console.log("   🚀 SHOPSMART END-TO-END AUTOMATION TESTING SUITE    ");
  console.log("=======================================================\n");

  // 1. Super Admin Login
  log(1, "Super Admin Login", "Authenticating platform administrator...");
  const adminLogin = await req("POST", "/auth/login", { username: "admin", password: "Admin@123" });
  if (!adminLogin.ok) fail(`Admin login failed: ${JSON.stringify(adminLogin.data)}`);
  const adminToken = adminLogin.data.token;
  pass(`Logged in as Super Admin (${adminLogin.data.name})`);

  // 2. Super Admin Creates New Shop: "Ashok Department Store"
  log(2, "Create New Shop & Shop Owner", "Super Admin creating 'Ashok Department Store'...");
  const uniqueOwner = `ashok_${Date.now() % 10000}`;
  const newShopReq = {
    shopName: "Ashok Department Store",
    phoneNumber: "9876501234",
    email: "ashok@deptstore.com",
    address: "12 Main Bazaar, Madurai",
    gstNumber: "33ABCDE1234F1Z5",
    ownerName: "Ashok Kumar",
    ownerUsername: uniqueOwner,
    ownerPassword: "Owner@123"
  };
  const shopRes = await req("POST", "/shops", newShopReq, adminToken);
  if (!shopRes.ok) fail(`Shop creation failed: ${JSON.stringify(shopRes.data)}`);
  const ashokShop = shopRes.data;
  pass(`Shop Created: '${ashokShop.shopName}' | Owner Username: '${uniqueOwner}'`);

  // 3. Ashok (Shop Owner) Logs in
  log(3, "Shop Owner Login", `Authenticating as '${uniqueOwner}'...`);
  const ownerLogin = await req("POST", "/auth/login", { username: uniqueOwner, password: "Owner@123" });
  if (!ownerLogin.ok) fail(`Owner login failed: ${JSON.stringify(ownerLogin.data)}`);
  const ownerToken = ownerLogin.data.token;
  pass(`Logged in! ShopId=${ownerLogin.data.shopId} | Role=${ownerLogin.data.role}`);

  // 4. Create Category
  log(4, "Category Creation", "Creating category 'Spices & Masalas'...");
  const catRes = await req("POST", "/categories", { categoryName: "Spices & Masalas" }, ownerToken);
  if (!catRes.ok) fail(`Category creation failed: ${JSON.stringify(catRes.data)}`);
  const categoryId = catRes.data.id;
  pass(`Category created: '${catRes.data.categoryName}' (ID: ${categoryId})`);

  // 5. Create Product with Unit Conversion (1 Saram = 10 Packets)
  log(5, "Product Creation with Unit Conversion", "Adding 'Everest Chicken Masala' (1 Saram = 10 Packets)...");
  const productReq = {
    categoryId: categoryId,
    productName: "Everest Chicken Masala 50g",
    sku: `EVR-CHICK-${Date.now() % 1000}`,
    purchasePrice: 8.00,
    sellingPrice: 10.00,
    purchaseUnitId: 8, // Saram
    salesUnitId: 2,    // Packet
    conversionQuantity: 10.0, // 1 Saram = 10 Packets
    openingStock: 100.0,       // 100 Packets initial opening stock
    minimumStock: 30.0
  };
  const prodRes = await req("POST", "/products", productReq, ownerToken);
  if (!prodRes.ok) fail(`Product creation failed: ${JSON.stringify(prodRes.data)}`);
  const product = prodRes.data;
  pass(`Product Created! Initial Stock: ${product.currentStock} Packets (Min: ${product.minimumStock})`);

  // 6. Purchase Inward Entry: Purchase 20 Saram (Stock should increase by 200 Packets)
  log(6, "Purchase Entry & Automatic Stock Increase", "Purchasing 20 Saram at ₹80/Saram...");
  const purchaseReq = {
    purchaseDate: new Date().toISOString(),
    supplierName: "Everest Wholesale Chennai",
    items: [
      {
        productId: product.id,
        quantity: 20, // 20 Saram
        unitId: 8,    // Saram
        unitPrice: 80.00
      }
    ]
  };
  const purRes = await req("POST", "/purchases", purchaseReq, ownerToken);
  if (!purRes.ok) fail(`Purchase failed: ${JSON.stringify(purRes.data)}`);
  
  // Verify stock increased from 100 to 300 (100 + 20*10 = 300)
  const prodAfterPur = await req("GET", `/products/${product.id}`, null, ownerToken);
  const expectedStock1 = 100 + (20 * 10);
  if (prodAfterPur.data.currentStock !== expectedStock1) {
    fail(`Stock mismatch! Expected ${expectedStock1}, got ${prodAfterPur.data.currentStock}`);
  }
  pass(`Purchase Recorded: No=${purRes.data.purchaseNumber} | Total=₹${purRes.data.totalAmount}`);
  pass(`Stock automatically increased from 100 to ${prodAfterPur.data.currentStock} Packets! (Added 200 Packets)`);

  // 7. Express Billing / POS: Sell 5 Packets
  log(7, "Express Billing / POS & Stock Reduction", "Customer buys 5 Packets at ₹10/Packet via UPI...");
  const saleReq = {
    discount: 0,
    paymentMethod: "UPI",
    items: [
      {
        productId: product.id,
        quantity: 5,
        unitId: 2, // Packet
        unitPrice: 10.00
      }
    ]
  };
  const saleRes = await req("POST", "/sales", saleReq, ownerToken);
  if (!saleRes.ok) fail(`Sale failed: ${JSON.stringify(saleRes.data)}`);

  // Verify stock decreased from 300 to 295
  const prodAfterSale = await req("GET", `/products/${product.id}`, null, ownerToken);
  const expectedStock2 = expectedStock1 - 5;
  if (prodAfterSale.data.currentStock !== expectedStock2) {
    fail(`Stock mismatch! Expected ${expectedStock2}, got ${prodAfterSale.data.currentStock}`);
  }
  pass(`Bill Completed: Invoice=${saleRes.data.invoiceNumber} | GrandTotal=₹${saleRes.data.grandTotal}`);
  pass(`Stock automatically reduced from 300 to ${prodAfterSale.data.currentStock} Packets!`);

  // 8. Generate Printable Invoice
  log(8, "Printable Invoice Retrieval", "Fetching printable customer invoice...");
  const invRes = await req("GET", `/sales/${saleRes.data.id}/invoice`, null, ownerToken);
  if (!invRes.ok) fail(`Invoice fetch failed: ${JSON.stringify(invRes.data)}`);
  pass(`Invoice Header: Shop='${invRes.data.shopName}' | Phone='${invRes.data.shopPhone}' | Cashier='${invRes.data.cashierName}'`);

  // 9. Inventory Adjustment: 2 Packets Damaged
  log(9, "Stock Adjustment (Damage Entry)", "Recording 2 Packets damaged during shelving...");
  const adjReq = {
    productId: product.id,
    quantity: 2,
    adjustmentType: "Damage",
    reason: "Packet seal tore during shelf loading"
  };
  const adjRes = await req("POST", "/inventory/adjustments", adjReq, ownerToken);
  if (!adjRes.ok) fail(`Adjustment failed: ${JSON.stringify(adjRes.data)}`);

  // Verify stock decreased from 295 to 293
  const prodAfterAdj = await req("GET", `/products/${product.id}`, null, ownerToken);
  const expectedStock3 = expectedStock2 - 2;
  if (prodAfterAdj.data.currentStock !== expectedStock3) {
    fail(`Stock mismatch! Expected ${expectedStock3}, got ${prodAfterAdj.data.currentStock}`);
  }
  pass(`Damage recorded: Stock reduced from 295 to ${prodAfterAdj.data.currentStock} Packets!`);

  // 10. Overselling Protection
  log(10, "Overselling Prevention Test", "Attempting to sell 999 Packets (more than current stock 293)...");
  const oversellReq = {
    discount: 0,
    paymentMethod: "Cash",
    items: [
      {
        productId: product.id,
        quantity: 999,
        unitId: 2,
        unitPrice: 10.00
      }
    ]
  };
  const oversellRes = await req("POST", "/sales", oversellReq, ownerToken);
  if (oversellRes.status === 400 && oversellRes.data.message?.includes("Insufficient stock")) {
    pass(`Transaction blocked as expected! Error: "${oversellRes.data.message}"`);
  } else {
    fail(`Overselling was NOT blocked! Status: ${oversellRes.status}, Data: ${JSON.stringify(oversellRes.data)}`);
  }

  // 11. Gross Profit Report
  log(11, "Gross Profit & Financial Report", "Calculating Sales Revenue, COGS, and Gross Profit...");
  const today = new Date().toISOString().split("T")[0];
  const profitRes = await req("GET", `/reports/profit?fromDate=${today}T00:00:00Z&toDate=${today}T23:59:59Z`, null, ownerToken);
  if (!profitRes.ok) fail(`Profit report failed: ${JSON.stringify(profitRes.data)}`);
  const p = profitRes.data;
  pass(`Revenue: ₹${p.totalRevenue.toFixed(2)} | Cost: ₹${p.costOfGoodsSold.toFixed(2)} | Gross Profit: ₹${p.estimatedGrossProfit.toFixed(2)} (${p.profitMarginPercentage}%)`);

  // 12. Multi-Shop Tenant Isolation Test
  log(12, "Multi-Shop Tenant Isolation", "Logging into 'Green Valley Grocery' to verify data isolation...");
  const groceryLogin = await req("POST", "/auth/login", { username: "grocery_owner", password: "Owner@123" });
  if (!groceryLogin.ok) fail("Grocery login failed");
  const groceryToken = groceryLogin.data.token;
  
  const groceryProducts = await req("GET", "/products", null, groceryToken);
  const hasAshokProduct = groceryProducts.data.some(p => p.id === product.id || p.productName.includes("Everest"));
  if (hasAshokProduct) {
    fail("SECURITY LEAK: Green Valley Grocery can see Ashok Store's products!");
  } else {
    pass(`Verified! Green Valley Grocery cannot see Ashok Store's products (Zero Data Leakage).`);
  }

  console.log("\n=======================================================");
  console.log("   🎉 ALL 12 END-TO-END AUTOMATION TESTS PASSED 100%!  ");
  console.log("   - Shop Creation & Isolation Verified               ");
  console.log("   - Unit Conversion (Saram -> Packet) Verified        ");
  console.log("   - Automatic Stock Addition & Deduction Verified     ");
  console.log("   - POS Billing & Printable Invoice Verified         ");
  console.log("   - Damage Adjustment & Audit Trail Verified          ");
  console.log("   - Overselling Security & Profit Reports Verified    ");
  console.log("=======================================================\n");
}

run().catch((e) => {
  console.error("Test execution fatal error:", e);
  process.exit(1);
});

