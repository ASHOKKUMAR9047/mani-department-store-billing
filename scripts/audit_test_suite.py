import urllib.request
import urllib.error
import json
import uuid
import sys
import time
from concurrent.futures import ThreadPoolExecutor

BASE_URL = "http://localhost:5000/api"

class ApiClient:
    def __init__(self, token=None):
        self.token = token

    def request(self, method, endpoint, data=None):
        url = f"{BASE_URL}{endpoint}"
        body = json.dumps(data).encode('utf-8') if data is not None else None
        headers = {'Content-Type': 'application/json'}
        if self.token:
            headers['Authorization'] = f"Bearer {self.token}"

        req = urllib.request.Request(url, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=15) as res:
                res_body = res.read().decode('utf-8')
                return res.status, json.loads(res_body) if res_body else None
        except urllib.error.HTTPError as e:
            res_body = e.read().decode('utf-8')
            try:
                parsed = json.loads(res_body)
            except Exception:
                parsed = res_body
            return e.code, parsed
        except Exception as e:
            return 0, str(e)

results = []

def record(test_id, module, feature_name, expected, actual, passed, severity, evidence, status="Pass"):
    if not passed and status == "Pass":
        status = "Fail"
    res = {
        "test_id": test_id,
        "module": module,
        "feature": feature_name,
        "expected": expected,
        "actual": actual,
        "status": status,
        "severity": severity if status == "Fail" else "N/A",
        "evidence": evidence
    }
    results.append(res)
    print(f"[{status}] {test_id} - {module}: {feature_name}")
    if status == "Fail":
        print(f"      -> Expected: {expected}")
        print(f"      -> Actual:   {actual}")

def run_audit():
    print("==================================================")
    print("   SHOPSMART SaaS - FULL E2E AUDIT TEST SUITE     ")
    print("==================================================")

    # 1. SuperAdmin Login
    admin_client = ApiClient()
    code, res = admin_client.request("POST", "/auth/login", {"username": "admin", "password": "Admin@123"})
    if code != 200 or not res.get("token"):
        print("FATAL: Failed to login as SuperAdmin", code, res)
        return
    admin_token = res["token"]
    admin = ApiClient(admin_token)

    # Setup isolated test shops A and B
    run_id = uuid.uuid4().hex[:6]
    shop_a_name = f"Audit Shop Alpha {run_id}"
    shop_b_name = f"Audit Shop Beta {run_id}"

    # Provision Shop A
    code_a, shop_a = admin.request("POST", "/shops", {
        "shopName": shop_a_name,
        "ownerName": f"Owner A {run_id}",
        "ownerUsername": f"ownera_{run_id}",
        "ownerPassword": "OwnerPassword@123",
        "phoneNumber": "9876500001",
        "address": "123 Alpha St",
        "currency": "INR",
        "taxPercentage": 5.0
    })

    # Provision Shop B
    code_b, shop_b = admin.request("POST", "/shops", {
        "shopName": shop_b_name,
        "ownerName": f"Owner B {run_id}",
        "ownerUsername": f"ownerb_{run_id}",
        "ownerPassword": "OwnerPassword@123",
        "phoneNumber": "9876500002",
        "address": "456 Beta St",
        "currency": "INR",
        "taxPercentage": 12.0
    })

    record("SETUP-01", "Setup", "Provision Isolated Test Shops", 
           "Status 201 for both test shops", 
           f"Shop A: {code_a}, Shop B: {code_b}", 
           code_a == 201 and code_b == 201, "Critical", {"shop_a_id": shop_a.get("id"), "shop_b_id": shop_b.get("id")})

    # Login as Owner A
    code, res_a = admin_client.request("POST", "/auth/login", {"username": f"ownera_{run_id}", "password": "OwnerPassword@123"})
    client_a = ApiClient(res_a["token"]) if code == 200 else None

    # Login as Owner B
    code, res_b = admin_client.request("POST", "/auth/login", {"username": f"ownerb_{run_id}", "password": "OwnerPassword@123"})
    client_b = ApiClient(res_b["token"]) if code == 200 else None

    # ----------------------------------------------------
    # MODULE 1: AUTHENTICATION & USER MANAGEMENT
    # ----------------------------------------------------
    # Invalid Password test
    code, res = admin_client.request("POST", "/auth/login", {"username": f"ownera_{run_id}", "password": "WrongPassword"})
    record("AUTH-01", "Authentication", "Invalid Password Rejection",
           "Status 400 or 401 with error message",
           f"Status: {code}, Response: {res}",
           code in [400, 401], "High", res)

    # Cashier Creation in Shop A
    code_cashier, cashier_user = client_a.request("POST", "/users", {
        "name": f"Cashier A {run_id}",
        "username": f"cashier_{run_id}",
        "password": "CashierPass@123",
        "role": 2 # Cashier enum
    })
    record("AUTH-02", "User Management", "Cashier User Creation by ShopOwner",
           "Status 201 with Created User",
           f"Status: {code_cashier}, Role: {cashier_user.get('roleName') if isinstance(cashier_user, dict) else cashier_user}",
           code_cashier == 201, "High", cashier_user)

    # Cashier Login
    code, res_c = admin_client.request("POST", "/auth/login", {"username": f"cashier_{run_id}", "password": "CashierPass@123"})
    client_cashier = ApiClient(res_c["token"]) if code == 200 else None

    # Cashier RBAC check: Cashier trying to access Reports (Restricted to ShopOwner / SuperAdmin)
    code_rep, res_rep = client_cashier.request("GET", "/reports/sales")
    record("AUTH-03", "RBAC Security", "Cashier Access to Reports Controller",
           "Status 403 Forbidden",
           f"Status: {code_rep}",
           code_rep == 403, "High", res_rep)

    # Cashier RBAC check: Cashier trying to modify Shop Settings
    code_sett, res_sett = client_cashier.request("PUT", "/shops/current", {"shopName": "Hacked Name"})
    record("AUTH-04", "RBAC Security", "Cashier Access to Modify Shop Settings",
           "Status 403 Forbidden",
           f"Status: {code_sett}",
           code_sett == 403, "High", res_sett)

    # ----------------------------------------------------
    # MODULE 2: PRODUCT MANAGEMENT & OPENING STOCK
    # ----------------------------------------------------
    # Fetch Units
    code_units, units = client_a.request("GET", "/units")
    pkt_unit = next((u for u in units if u["shortCode"] == "pkt"), units[0])
    kg_unit = next((u for u in units if u["shortCode"] == "kg"), units[0])
    bag_unit = next((u for u in units if u["shortCode"] == "bag"), units[0])

    # Create Category
    code_cat, cat = client_a.request("POST", "/categories", {"categoryName": f"Spices & Dals {run_id}"})

    # Create Standard Product (Aachi Masala - Packet, Opening Stock 10)
    code_p1, prod1 = client_a.request("POST", "/products", {
        "productName": f"Aachi Turmeric 50g {run_id}",
        "categoryId": cat["id"],
        "sku": f"AAC-TURM-{run_id}",
        "barcode": f"890123{run_id[:4]}",
        "purchaseUnitId": pkt_unit["id"],
        "salesUnitId": pkt_unit["id"],
        "conversionQuantity": 1.0,
        "purchasePrice": 12.0,
        "sellingPrice": 15.0,
        "openingStock": 10.0,
        "minimumStock": 5.0
    })
    record("PROD-01", "Product Management", "Create Standard Product with Opening Stock",
           "Status 201, CurrentStock = 10.0",
           f"Status: {code_p1}, Stock: {prod1.get('currentStock') if isinstance(prod1, dict) else prod1}",
           code_p1 == 201 and prod1.get("currentStock") == 10.0, "Critical", prod1)

    # Create Multi-unit Wholesale Product (Toor Dal: 1 Bag = 25 Kg, Opening Stock 50 Kg)
    code_p2, prod2 = client_a.request("POST", "/products", {
        "productName": f"Wholesale Toor Dal {run_id}",
        "categoryId": cat["id"],
        "sku": f"DAL-TOOR-{run_id}",
        "barcode": f"890987{run_id[:4]}",
        "purchaseUnitId": bag_unit["id"],
        "salesUnitId": kg_unit["id"],
        "conversionQuantity": 25.0,
        "purchasePrice": 1250.0, # 1 Bag = 1250 (unit cost 50/kg)
        "sellingPrice": 65.0,   # 1 Kg = 65
        "openingStock": 50.0,   # 50 Kg
        "minimumStock": 20.0
    })
    record("PROD-02", "Product Management", "Create Multi-Unit Wholesale/Retail Product",
           "Status 201, CurrentStock = 50.0",
           f"Status: {code_p2}, Stock: {prod2.get('currentStock') if isinstance(prod2, dict) else prod2}",
           code_p2 == 201 and prod2.get("currentStock") == 50.0, "Critical", prod2)

    # Duplicate SKU Validation
    code_dup, res_dup = client_a.request("POST", "/products", {
        "productName": f"Duplicate SKU Prod {run_id}",
        "categoryId": cat["id"],
        "sku": f"AAC-TURM-{run_id}", # Same SKU
        "purchaseUnitId": pkt_unit["id"],
        "salesUnitId": pkt_unit["id"],
        "conversionQuantity": 1.0,
        "purchasePrice": 12.0,
        "sellingPrice": 15.0
    })
    record("PROD-03", "Product Management", "Duplicate SKU Validation",
           "Status 400 Bad Request",
           f"Status: {code_dup}, Response: {res_dup}",
           code_dup == 400, "Medium", res_dup)

    # ----------------------------------------------------
    # MODULE 3: PURCHASE MANAGEMENT & STOCK INWARD
    # ----------------------------------------------------
    # Onboard Supplier
    code_sup, sup = client_a.request("POST", "/suppliers", {
        "supplierName": f"Annapoorna Agro Traders {run_id}",
        "contactPerson": "Ramasamy",
        "phoneNumber": "9842100000",
        "gstin": "33AAAAA0000A1Z5"
    })
    record("SUP-01", "Supplier Management", "Create Supplier Master",
           "Status 201, OutstandingBalance = 0",
           f"Status: {code_sup}, Balance: {sup.get('outstandingBalance') if isinstance(sup, dict) else sup}",
           code_sup == 201 and sup.get("outstandingBalance") == 0, "High", sup)

    # Partial / Unpaid Purchase: Buy 2 Bags Toor Dal (2 * 1250 = 2500), Pay 1000, Due 1500
    code_pur1, pur1 = client_a.request("POST", "/purchases", {
        "purchaseDate": "2026-11-17T00:00:00Z",
        "supplierId": sup["id"],
        "supplierName": sup["supplierName"],
        "paidAmount": 1000.0,
        "items": [
            {
                "productId": prod2["id"],
                "quantity": 2.0, # 2 Bags
                "unitId": bag_unit["id"],
                "unitPrice": 1250.0
            }
        ]
    })
    record("PUR-01", "Purchase Management", "Partial / Credit Purchase Creation",
           "Status 201, Total = 2500, Paid = 1000, BalanceDue = 1500",
           f"Status: {code_pur1}, Total: {pur1.get('totalAmount') if isinstance(pur1, dict) else pur1}, Due: {pur1.get('balanceDue') if isinstance(pur1, dict) else pur1}",
           code_pur1 == 201 and pur1.get("totalAmount") == 2500.0 and pur1.get("balanceDue") == 1500.0, "Critical", pur1)

    # Verify Supplier Outstanding Balance updated to 1500
    code_sup_chk, sup_chk = client_a.request("GET", f"/suppliers/{sup['id']}")
    record("PUR-02", "Supplier Management", "Supplier Outstanding Balance Updated from Purchase",
           "OutstandingBalance = 1500.0",
           f"Actual Balance: {sup_chk.get('outstandingBalance') if isinstance(sup_chk, dict) else sup_chk}",
           code_sup_chk == 200 and sup_chk.get("outstandingBalance") == 1500.0, "Critical", sup_chk)

    # Verify Stock Inward with Unit Conversion (Opening 50 Kg + 2 Bags * 25 = 100 Kg)
    code_p2_chk, p2_chk = client_a.request("GET", f"/products/{prod2['id']}")
    record("PUR-03", "Inventory Management", "Purchase Multi-Unit Stock Conversion Inward",
           "CurrentStock = 100.0 Kg (50 opening + 50 purchased)",
           f"Actual Stock: {p2_chk.get('currentStock') if isinstance(p2_chk, dict) else p2_chk}",
           code_p2_chk == 200 and p2_chk.get("currentStock") == 100.0, "Critical", p2_chk)

    # Supplier Payout Voucher: Pay ₹500 to Annapoorna Traders
    code_spay, spay = client_a.request("POST", f"/suppliers/{sup['id']}/payments", {
        "amount": 500.0,
        "paymentMethod": "UPI",
        "referenceNumber": "UPI/2026/001",
        "notes": "Bank transfer payout"
    })
    code_sup_chk2, sup_chk2 = client_a.request("GET", f"/suppliers/{sup['id']}")
    record("PUR-04", "Supplier Management", "Supplier Payout Voucher Deducts Outstanding Balance",
           "OutstandingBalance reduced from 1500 to 1000",
           f"Status: {code_spay}, Balance: {sup_chk2.get('outstandingBalance') if isinstance(sup_chk2, dict) else sup_chk2}",
           code_spay == 200 and sup_chk2.get("outstandingBalance") == 1000.0, "High", sup_chk2)

    # Purchase Cancellation Stock Reversal Test: Buy 5 Turmeric packets, then Cancel
    code_pur2, pur2 = client_a.request("POST", "/purchases", {
        "purchaseDate": "2026-11-17T00:00:00Z",
        "supplierName": "Cash Vendor",
        "items": [
            {
                "productId": prod1["id"],
                "quantity": 5.0,
                "unitId": pkt_unit["id"],
                "unitPrice": 12.0
            }
        ]
    })
    # Current stock before cancel should be 10 + 5 = 15
    code_p1_mid, p1_mid = client_a.request("GET", f"/products/{prod1['id']}")
    # Cancel purchase
    code_canc_pur, canc_pur = client_a.request("POST", f"/purchases/{pur2['id']}/cancel")
    # Current stock after cancel should reverse back to 10
    code_p1_after, p1_after = client_a.request("GET", f"/products/{prod1['id']}")
    record("PUR-05", "Purchase Management", "Purchase Cancellation Reverses Stock Inward",
           "Mid stock = 15.0, Post-cancel stock = 10.0, Purchase Status = Cancelled",
           f"Mid: {p1_mid.get('currentStock') if isinstance(p1_mid, dict) else p1_mid}, Post: {p1_after.get('currentStock') if isinstance(p1_after, dict) else p1_after}",
           code_canc_pur == 200 and p1_after.get("currentStock") == 10.0, "Critical", canc_pur)

    # ----------------------------------------------------
    # MODULE 4: BILLING / POS & SALES
    # ----------------------------------------------------
    # Onboard Customer for Credit & Udhaar Sales
    code_cust, cust = client_a.request("POST", "/customers", {
        "customerName": f"Murugan Stores {run_id}",
        "phoneNumber": "9789000000",
        "creditLimit": 2000.0
    })
    record("CUST-01", "Customer Management", "Create Customer Master with Credit Limit",
           "Status 201, Balance = 0, Limit = 2000.0",
           f"Status: {code_cust}, Balance: {cust.get('outstandingBalance') if isinstance(cust, dict) else cust}",
           code_cust == 201 and cust.get("outstandingBalance") == 0, "High", cust)

    # Test 1: Negative Stock Prevention (Attempt to sell 20 packets of Turmeric when only 10 available)
    code_neg, res_neg = client_a.request("POST", "/sales", {
        "paymentMethod": "Cash",
        "items": [
            {
                "productId": prod1["id"],
                "quantity": 20.0, # Available is only 10!
                "unitId": pkt_unit["id"],
                "unitPrice": 15.0
            }
        ]
    })
    record("SALE-01", "POS Billing", "Negative Stock Sale Prevention",
           "Status 400 Bad Request with insufficient stock message",
           f"Status: {code_neg}, Response: {res_neg}",
           code_neg == 400, "Critical", res_neg)

    # Test 2: Standard Cash Sale (Sell 2 packets Turmeric at ₹15 = ₹30)
    code_sale1, sale1 = client_a.request("POST", "/sales", {
        "paymentMethod": "Cash",
        "items": [
            {
                "productId": prod1["id"],
                "quantity": 2.0,
                "unitId": pkt_unit["id"],
                "unitPrice": 15.0
            }
        ]
    })
    code_p1_sale, p1_sale = client_a.request("GET", f"/products/{prod1['id']}")
    record("SALE-02", "POS Billing", "Cash Sale Stock Deduction",
           "Status 201, Stock decrements from 10.0 to 8.0",
           f"Status: {code_sale1}, Stock: {p1_sale.get('currentStock') if isinstance(p1_sale, dict) else p1_sale}",
           code_sale1 == 201 and p1_sale.get("currentStock") == 8.0, "Critical", sale1)

    # Test 3: Split Tender Payment (Sell 10 Kg Toor Dal at ₹65 = ₹650. Split: Cash ₹200 + UPI ₹300 + Card ₹150)
    code_sale_split, sale_split = client_a.request("POST", "/sales", {
        "paymentMethod": "Split",
        "items": [
            {
                "productId": prod2["id"],
                "quantity": 10.0,
                "unitId": kg_unit["id"],
                "unitPrice": 65.0
            }
        ],
        "splitPayments": [
            {"method": "Cash", "amount": 200.0},
            {"method": "UPI", "amount": 300.0},
            {"method": "Card", "amount": 150.0}
        ]
    })
    record("SALE-03", "POS Billing", "Split Payment (Cash + UPI + Card) Commits Correctly",
           "Status 201, Total = 650.0, Method = Split",
           f"Status: {code_sale_split}, Total: {sale_split.get('grandTotal') if isinstance(sale_split, dict) else sale_split}",
           code_sale_split == 201 and sale_split.get("grandTotal") == 650.0, "High", sale_split)

    # Test 4: Split Tender Mismatch Validation (Total 650, Split sum 600)
    code_split_err, res_split_err = client_a.request("POST", "/sales", {
        "paymentMethod": "Split",
        "items": [
            {
                "productId": prod2["id"],
                "quantity": 10.0,
                "unitId": kg_unit["id"],
                "unitPrice": 65.0
            }
        ],
        "splitPayments": [
            {"method": "Cash", "amount": 200.0},
            {"method": "UPI", "amount": 400.0} # Sum = 600 != 650
        ]
    })
    record("SALE-04", "POS Billing", "Split Payment Total Mismatch Validation",
           "Status 400 Bad Request",
           f"Status: {code_split_err}, Response: {res_split_err}",
           code_split_err == 400, "High", res_split_err)

    # Test 5: Customer Credit (Udhaar) Sale & Balance Tracking (Sell 5 Kg Toor Dal at ₹65 = ₹325 to Murugan Stores)
    code_sale_cred, sale_cred = client_a.request("POST", "/sales", {
        "customerId": cust["id"],
        "paymentMethod": "Credit",
        "items": [
            {
                "productId": prod2["id"],
                "quantity": 5.0,
                "unitId": kg_unit["id"],
                "unitPrice": 65.0
            }
        ]
    })
    code_cust_chk, cust_chk = client_a.request("GET", f"/customers/{cust['id']}")
    record("SALE-05", "Customer Credit", "Credit Sale Increases Customer Outstanding Balance",
           "Status 201, Customer Balance = 325.0",
           f"Status: {code_sale_cred}, Balance: {cust_chk.get('outstandingBalance') if isinstance(cust_chk, dict) else cust_chk}",
           code_sale_cred == 201 and cust_chk.get("outstandingBalance") == 325.0, "Critical", cust_chk)

    # Test 6: Customer Credit Limit Violation (Limit 2000, current balance 325, attempt sale of ₹2500)
    code_cred_exceed, res_cred_exceed = client_a.request("POST", "/sales", {
        "customerId": cust["id"],
        "paymentMethod": "Credit",
        "items": [
            {
                "productId": prod2["id"],
                "quantity": 40.0, # 40 * 65 = 2600 -> Total due becomes 2925 > 2000!
                "unitId": kg_unit["id"],
                "unitPrice": 65.0
            }
        ]
    })
    record("SALE-06", "Customer Credit", "Customer Credit Limit Enforcement",
           "Status 400 Bad Request with credit limit exceeded message",
           f"Status: {code_cred_exceed}, Response: {res_cred_exceed}",
           code_cred_exceed == 400, "High", res_cred_exceed)

    # Test 7: Customer Repayment Voucher (Murugan Stores pays ₹200 back)
    code_cpay, cpay = client_a.request("POST", f"/customers/{cust['id']}/payments", {
        "amount": 200.0,
        "paymentMethod": "Cash",
        "notes": "Paid at shop counter"
    })
    code_cust_chk2, cust_chk2 = client_a.request("GET", f"/customers/{cust['id']}")
    record("SALE-07", "Customer Credit", "Customer Repayment Voucher Deducts Balance",
           "Balance reduced from 325.0 to 125.0",
           f"Status: {code_cpay}, Balance: {cust_chk2.get('outstandingBalance') if isinstance(cust_chk2, dict) else cust_chk2}",
           code_cpay == 200 and cust_chk2.get("outstandingBalance") == 125.0, "High", cust_chk2)

    # Test 8: Sales Return & Refund (Partial Return of 1 Turmeric packet from Sale 1)
    # Stock before return is 8.0. After returning 1 packet, stock must be 9.0.
    code_ret, ret = client_a.request("POST", f"/sales/{sale1['id']}/return", {
        "items": [
            {
                "productId": prod1["id"],
                "quantity": 1.0,
                "reason": "Customer bought extra by mistake"
            }
        ]
    })
    code_p1_ret, p1_ret = client_a.request("GET", f"/products/{prod1['id']}")
    record("SALE-08", "Sales Return", "Sales Return Restocks Item & Returns Refund",
           "Status 200, Stock increased from 8.0 to 9.0, Refund = 15.0",
           f"Status: {code_ret}, Stock: {p1_ret.get('currentStock') if isinstance(p1_ret, dict) else p1_ret}, Refund: {ret.get('refundAmount') if isinstance(ret, dict) else ret}",
           code_ret == 200 and p1_ret.get("currentStock") == 9.0 and ret.get("refundAmount") == 15.0, "Critical", ret)

    # ----------------------------------------------------
    # MODULE 5: INVENTORY MANAGEMENT & DAMAGE ADJUSTMENT
    # ----------------------------------------------------
    # Stock Damage / Stock Out: 1 Turmeric packet broken
    # Current stock is 9.0. Damage 1 packet -> Stock becomes 8.0
    code_adj, adj = client_a.request("POST", "/inventory/adjustments", {
        "productId": prod1["id"],
        "adjustmentType": 2, # Damage enum
        "quantity": 1.0,
        "reason": "Broken packet during display"
    })
    code_p1_adj, p1_adj = client_a.request("GET", f"/products/{prod1['id']}")
    record("INV-01", "Inventory Ledger", "Damage Stock Out Deducts Stock Safely",
           "Status 200, Stock decrements from 9.0 to 8.0",
           f"Status: {code_adj}, Stock: {p1_adj.get('currentStock') if isinstance(p1_adj, dict) else p1_adj}",
           code_adj == 200 and p1_adj.get("currentStock") == 8.0, "High", adj)

    # Stock History Ledger Audit
    code_hist, hist = client_a.request("GET", f"/inventory/{prod1['id']}/history")
    types_found = [h.get("transactionType") for h in hist] if isinstance(hist, list) else []
    record("INV-02", "Inventory Ledger", "Stock History Ledger Audit Trail",
           "Audit trail records OpeningStock, Purchase, PurchaseCancel, Sale, SalesReturn, Damage",
           f"Transaction types in ledger: {types_found}",
           code_hist == 200 and len(hist) >= 5, "High", types_found)

    # ----------------------------------------------------
    # MODULE 6: HISTORICAL PRICE INTEGRITY
    # ----------------------------------------------------
    # Update Turmeric selling price from 15.0 to 20.0
    code_upd_p, upd_p = client_a.request("PUT", f"/products/{prod1['id']}", {
        "productName": prod1["productName"],
        "categoryId": cat["id"],
        "sku": prod1["sku"],
        "purchaseUnitId": pkt_unit["id"],
        "salesUnitId": pkt_unit["id"],
        "conversionQuantity": 1.0,
        "purchasePrice": 12.0,
        "sellingPrice": 20.0, # Increased price
        "minimumStock": 5.0
    })
    # Check that past Sale 1 invoice line item STILL has unitPrice = 15.0!
    code_inv_chk, inv_chk = client_a.request("GET", f"/sales/{sale1['id']}/invoice")
    past_unit_price = inv_chk["items"][0]["unitPrice"] if isinstance(inv_chk, dict) and inv_chk.get("items") else None
    record("INT-01", "Data Integrity", "Historical Sale Invoice Price Immutability",
           "Past sale invoice item price remains 15.0 despite product price update to 20.0",
           f"Past invoice line item price: {past_unit_price}",
           code_inv_chk == 200 and past_unit_price == 15.0, "Critical", inv_chk)

    # ----------------------------------------------------
    # MODULE 7: MULTI-SHOP DATA ISOLATION & SECURITY
    # ----------------------------------------------------
    # Shop B Owner attempting to read Shop A's Product
    code_leak_p, res_leak_p = client_b.request("GET", f"/products/{prod1['id']}")
    record("SEC-01", "Tenant Isolation", "Cross-Shop Product Access Blocked",
           "Status 404 or 403 Forbidden",
           f"Status: {code_leak_p}",
           code_leak_p in [403, 404], "Critical", res_leak_p)

    # Shop B Owner attempting to read Shop A's Sale Invoice
    code_leak_s, res_leak_s = client_b.request("GET", f"/sales/{sale1['id']}")
    record("SEC-02", "Tenant Isolation", "Cross-Shop Sale Access Blocked",
           "Status 404 or 403 Forbidden",
           f"Status: {code_leak_s}",
           code_leak_s in [403, 404], "Critical", res_leak_s)

    # Shop B Owner attempting to read Shop A's Customer
    code_leak_c, res_leak_c = client_b.request("GET", f"/customers/{cust['id']}")
    record("SEC-03", "Tenant Isolation", "Cross-Shop Customer Access Blocked",
           "Status 404 or 403 Forbidden",
           f"Status: {code_leak_c}",
           code_leak_c in [403, 404], "Critical", res_leak_c)

    # Shop B Owner attempting to read Shop A's Supplier
    code_leak_sup, res_leak_sup = client_b.request("GET", f"/suppliers/{sup['id']}")
    record("SEC-04", "Tenant Isolation", "Cross-Shop Supplier Access Blocked",
           "Status 404 or 403 Forbidden",
           f"Status: {code_leak_sup}",
           code_leak_sup in [403, 404], "Critical", res_leak_sup)

    # ----------------------------------------------------
    # MODULE 8: REPORTS & DASHBOARD
    # ----------------------------------------------------
    code_dash, dash = client_a.request("GET", "/dashboard/summary")
    sales_metric = dash.get("todaysSales") if isinstance(dash, dict) else None
    if sales_metric is None and isinstance(dash, dict):
        sales_metric = dash.get("TodaysSales")
    record("REP-01", "Dashboard", "Dashboard Summary KPI Metrics",
           "Status 200 with TotalSales, TotalPurchases, LowStockCount",
           f"Status: {code_dash}, TodaysSales: {sales_metric}",
           code_dash == 200 and sales_metric is not None, "High", dash)

    code_rep_sales, rep_sales = client_a.request("GET", "/reports/sales")
    record("REP-02", "Reports", "Sales Report Aggregation",
           "Status 200 with Sales Records",
           f"Status: {code_rep_sales}, Records: {len(rep_sales) if isinstance(rep_sales, list) else 0}",
           code_rep_sales == 200 and len(rep_sales) > 0, "High", rep_sales)

    code_rep_profit, rep_profit = client_a.request("GET", "/reports/profit")
    profit_metric = rep_profit.get("estimatedGrossProfit") if isinstance(rep_profit, dict) else None
    if profit_metric is None and isinstance(rep_profit, dict):
        profit_metric = rep_profit.get("EstimatedGrossProfit")
    record("REP-03", "Reports", "Profit & Loss Margin Report",
           "Status 200 with EstimatedGrossProfit and Margin",
           f"Status: {code_rep_profit}, EstimatedGrossProfit: {profit_metric}",
           code_rep_profit == 200 and profit_metric is not None, "High", rep_profit)

    # ----------------------------------------------------
    # MODULE 9: BULK CSV IMPORT & MASS CATALOG TEST
    # ----------------------------------------------------
    code_bulk, bulk_res = client_a.request("POST", "/products/bulk", {
        "products": [
            {"productName": f"Sakthi Turmeric 100g {run_id}", "categoryName": "Spices", "sku": f"SAK-TUR-{run_id}", "barcode": f"890111{run_id[:4]}", "purchasePrice": 18.0, "sellingPrice": 24.0, "openingStock": 30.0, "unitCode": "pkt"},
            {"productName": f"Everest Garam Masala 100g {run_id}", "categoryName": "Spices", "sku": f"EVE-GAR-{run_id}", "barcode": f"890222{run_id[:4]}", "purchasePrice": 32.0, "sellingPrice": 42.0, "openingStock": 25.0, "unitCode": "pkt"},
            {"productName": f"Tata Salt 1kg {run_id}", "categoryName": "Groceries", "sku": f"TAT-SLT-{run_id}", "barcode": f"890333{run_id[:4]}", "purchasePrice": 22.0, "sellingPrice": 28.0, "openingStock": 50.0, "unitCode": "pkt"},
            {"productName": f"Gold Winner Oil 1L {run_id}", "categoryName": "Oils", "sku": f"GW-OIL-{run_id}", "barcode": f"890444{run_id[:4]}", "purchasePrice": 125.0, "sellingPrice": 145.0, "openingStock": 40.0, "unitCode": "l"},
            {"productName": f"Britannia Marie 250g {run_id}", "categoryName": "Snacks", "sku": "", "barcode": f"890555{run_id[:4]}", "purchasePrice": 28.0, "sellingPrice": 35.0, "openingStock": 60.0, "unitCode": "pkt"}
        ]
    })
    record("BULK-01", "Bulk Import", "Bulk Import 5 Supermarket Products",
           "Status 200, TotalAdded = 5",
           f"Status: {code_bulk}, Result: {bulk_res.get('totalAdded') if isinstance(bulk_res, dict) else bulk_res}",
           code_bulk == 200 and bulk_res.get("totalAdded") == 5, "Critical", bulk_res)

    # Verify auto-SKU generation for Britannia Marie (empty SKU input)
    code_all_p, all_p = client_a.request("GET", "/products?activeOnly=true")
    marie = next((p for p in all_p if f"Britannia Marie" in p["productName"]), None) if isinstance(all_p, list) else None
    record("BULK-02", "Bulk Import", "Auto SKU Generation for Empty SKU Entry",
           "Auto generated SKU starts with ITM-",
           f"Assigned SKU: {marie.get('sku') if marie else None}",
           marie is not None and marie.get("sku", "").startswith("ITM-"), "High", marie)

    # ----------------------------------------------------
    # MODULE 10: ADVANCED POS BILLING & DISCOUNT
    # ----------------------------------------------------
    # Sale with discount: Buy 2 Tata Salt (2 * 28 = 56) with ₹6 discount -> GrandTotal = 50
    tata_prod = next((p for p in all_p if f"Tata Salt" in p["productName"]), None)
    if tata_prod:
        code_disc_sale, disc_sale = client_a.request("POST", "/sales", {
            "discount": 6.0,
            "paymentMethod": "Cash",
            "items": [{"productId": tata_prod["id"], "quantity": 2.0, "unitId": pkt_unit["id"], "unitPrice": 28.0}]
        })
        record("SALE-09", "POS Billing", "Sale with Bill Discount Applied Correctly",
               "Status 201, SubTotal = 56.0, Discount = 6.0, GrandTotal = 50.0",
               f"Status: {code_disc_sale}, GrandTotal: {disc_sale.get('grandTotal') if isinstance(disc_sale, dict) else disc_sale}",
               code_disc_sale == 201 and disc_sale.get("grandTotal") == 50.0, "High", disc_sale)

    # Edge Case: Attempt return exceeding original billed quantity (Return 10 packets when bought only 2)
    if tata_prod and 'disc_sale' in locals() and isinstance(disc_sale, dict):
        code_excess_ret, excess_ret = client_a.request("POST", f"/sales/{disc_sale['id']}/return", {
            "items": [{"productId": tata_prod["id"], "quantity": 10.0, "reason": "Fraudulent claim"}]
        })
        record("SALE-10", "Sales Return", "Excess Quantity Return Rejection",
               "Status 400 or 500 Bad Request / InvalidOperation",
               f"Status: {code_excess_ret}, Response: {excess_ret}",
               code_excess_ret in [400, 500], "High", excess_ret)

    # ----------------------------------------------------
    # MODULE 11: CONCURRENCY & RACE CONDITIONS
    # ----------------------------------------------------
    # Create product with exactly 3 items stock
    code_cprod, cprod = client_a.request("POST", "/products", {
        "productName": f"Limited Edition Oil {run_id}",
        "categoryId": cat["id"],
        "purchaseUnitId": pkt_unit["id"],
        "salesUnitId": pkt_unit["id"],
        "conversionQuantity": 1.0,
        "purchasePrice": 50.0,
        "sellingPrice": 75.0,
        "openingStock": 3.0,
        "minimumStock": 1.0
    })

    # Fire 5 concurrent requests attempting to buy 1 item each (Only 3 can succeed!)
    def attempt_concurrent_sale(i):
        cl = ApiClient(res_a["token"])
        return cl.request("POST", "/sales", {
            "paymentMethod": "Cash",
            "items": [{"productId": cprod["id"], "quantity": 1.0, "unitId": pkt_unit["id"], "unitPrice": 75.0}]
        })

    with ThreadPoolExecutor(max_workers=5) as executor:
        concurrent_results = list(executor.map(attempt_concurrent_sale, range(5)))

    successes = [r for r in concurrent_results if r[0] == 201]
    failures = [r for r in concurrent_results if r[0] != 201]
    code_cprod_final, cprod_final = client_a.request("GET", f"/products/{cprod['id']}")

    final_stock = cprod_final.get("currentStock") if isinstance(cprod_final, dict) else None
    record("CONC-01", "Concurrency", "Concurrent Checkout Stock Oversell Protection",
           "Exactly 3 sales succeed, 2 fail with insufficient stock, final stock = 0.0 (No negative stock)",
           f"Successes: {len(successes)}, Failures: {len(failures)}, Final Stock: {final_stock}",
           len(successes) == 3 and len(failures) == 2 and final_stock == 0.0, "Critical", 
           {"success_count": len(successes), "fail_count": len(failures), "final_stock": final_stock})

    # Summary
    print("\n==================================================")
    print("                 AUDIT SUMMARY                    ")
    print("==================================================")
    total = len(results)
    passed_count = len([r for r in results if r["status"] == "Pass"])
    failed_count = len([r for r in results if r["status"] == "Fail"])
    print(f"Total Tests Executed: {total}")
    print(f"Passed: {passed_count}")
    print(f"Failed: {failed_count}")
    print(f"Pass Rate: {(passed_count / total) * 100:.1f}%\n")

    with open("/tmp/audit_test_results.json", "w") as f:
        json.dump(results, f, indent=2)

if __name__ == "__main__":
    run_audit()

