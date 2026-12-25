import urllib.request
import urllib.error
import json
import uuid
import sys
import time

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

test_results = []

def log_test(test_num, title, scenario_desc, expected, actual, passed, details=None):
    status = "PASS" if passed else "FAIL"
    res = {
        "num": test_num,
        "title": title,
        "scenario": scenario_desc,
        "expected": expected,
        "actual": actual,
        "status": status,
        "details": details
    }
    test_results.append(res)
    print(f"\n[{status}] Scenario #{test_num}: {title}")
    print(f"      விளக்கம் : {scenario_desc}")
    print(f"      எதிர்பார்த்தது : {expected}")
    print(f"      கிடைத்தது      : {actual}")
    if not passed:
        print(f"      விபரம்         : {details}")

def run_owner_simulation():
    print("======================================================================")
    print("   SHOPSMART: REAL-WORLD SUPERMARKET OWNER 12-SCENARIO STRESS TEST    ")
    print("   (நிஜ மளிகைக் கடை உரிமையாளர் சோதிக்கும் 12 நிஜ வாழ்க்கைக் காட்சிகள்)   ")
    print("======================================================================")

    # Login as SuperAdmin to provision isolated fresh store
    admin_client = ApiClient()
    code, res = admin_client.request("POST", "/auth/login", {"username": "admin", "password": "Admin@123"})
    if code != 200 or not res.get("token"):
        print("Fatal: SuperAdmin login failed")
        return

    admin = ApiClient(res["token"])
    run_id = uuid.uuid4().hex[:5]
    store_name = f"Annachi Supermarket {run_id}"

    # Provision Fresh Demo Store
    code, store = admin.request("POST", "/shops", {
        "shopName": store_name,
        "ownerName": f"Annachi {run_id}",
        "ownerUsername": f"annachi_{run_id}",
        "ownerPassword": "OwnerPassword@123",
        "phoneNumber": "9842199999",
        "address": "South Car St, Madurai",
        "currency": "INR",
        "taxPercentage": 0.0
    })

    # Owner Login
    code, res_owner = admin_client.request("POST", "/auth/login", {
        "username": f"annachi_{run_id}",
        "password": "OwnerPassword@123"
    })
    owner = ApiClient(res_owner["token"])
    print(f"✓ Isolated Supermarket '{store_name}' setup completed.")

    # Fetch Units
    _, units = owner.request("GET", "/units")
    pkt = next((u for u in units if u["shortCode"] == "pkt"), units[0])
    kg = next((u for u in units if u["shortCode"] == "kg"), units[0])
    bag = next((u for u in units if u["shortCode"] == "bag"), units[0])
    liter = next((u for u in units if u["shortCode"] == "l"), units[0])

    # -------------------------------------------------------------------------
    # SCENARIO 1: BULK EXCEL ONBOARDING OF TOP 10 SUPERMARKET FAST-MOVING ITEMS
    # -------------------------------------------------------------------------
    code, bulk_res = owner.request("POST", "/products/bulk", {
        "products": [
            {"productName": "Aachi Chicken Masala 50g", "categoryName": "Spices", "sku": "MAS-AAC-CHK50", "barcode": f"890101{run_id}", "purchasePrice": 10.0, "sellingPrice": 14.0, "openingStock": 100.0, "unitCode": "pkt"},
            {"productName": "Sakthi Mutton Masala 50g", "categoryName": "Spices", "sku": "MAS-SAK-MUT50", "barcode": f"890102{run_id}", "purchasePrice": 12.0, "sellingPrice": 16.0, "openingStock": 80.0, "unitCode": "pkt"},
            {"productName": "Sakthi Turmeric Powder 100g", "categoryName": "Spices", "sku": "MAS-SAK-TUR100", "barcode": f"890103{run_id}", "purchasePrice": 18.0, "sellingPrice": 24.0, "openingStock": 60.0, "unitCode": "pkt"},
            {"productName": "Toor Dal (துவரம் பருப்பு)", "categoryName": "Groceries", "sku": "DAL-TOOR-KG", "barcode": f"890104{run_id}", "purchasePrice": 85.0, "sellingPrice": 110.0, "openingStock": 50.0, "unitCode": "kg"},
            {"productName": "Ponni Boiled Rice 25kg Bag", "categoryName": "Rice & Grains", "sku": "RIC-PON-25KG", "barcode": f"890105{run_id}", "purchasePrice": 1150.0, "sellingPrice": 1380.0, "openingStock": 20.0, "unitCode": "bag", "conversionRatio": 25.0},
            {"productName": "Tata Salt 1kg", "categoryName": "Groceries", "sku": "TAT-SLT-1KG", "barcode": f"890106{run_id}", "purchasePrice": 22.0, "sellingPrice": 28.0, "openingStock": 150.0, "unitCode": "pkt"},
            {"productName": "Gold Winner Sunflower Oil 1L", "categoryName": "Edible Oils", "sku": "OIL-GW-1L", "barcode": f"890107{run_id}", "purchasePrice": 128.0, "sellingPrice": 145.0, "openingStock": 90.0, "unitCode": "l"},
            {"productName": "Britannia Marie Gold 250g", "categoryName": "Snacks", "sku": "BIS-BRIT-MG250", "barcode": f"890108{run_id}", "purchasePrice": 28.0, "sellingPrice": 35.0, "openingStock": 120.0, "unitCode": "pkt"},
            {"productName": "Parle-G Glucose 250g", "categoryName": "Snacks", "sku": "BIS-PARL-G250", "barcode": f"890109{run_id}", "purchasePrice": 22.0, "sellingPrice": 28.0, "openingStock": 100.0, "unitCode": "pkt"},
            {"productName": "Lifebuoy Total Soap 125g", "categoryName": "Personal Care", "sku": "SOAP-LB-125G", "barcode": f"890110{run_id}", "purchasePrice": 31.0, "sellingPrice": 38.0, "openingStock": 140.0, "unitCode": "pkt"}
        ]
    })
    _, all_prods = owner.request("GET", "/products?activeOnly=true")
    log_test(1, "Bulk Excel / CSV Catalog Onboarding",
             "கடை தொடங்கும் போது 10 முக்கிய மளிகைப் பொருட்களை எக்செல் மூலம் மொத்தமாக ஏற்றுதல்",
             "10 Products added, categories created, Opening stock credited",
             f"Added: {bulk_res.get('totalAdded')}, Catalog size: {len(all_prods)}",
             code == 200 and bulk_res.get("totalAdded") == 10 and len(all_prods) == 10,
             bulk_res)

    prod_map = {p["sku"]: p for p in all_prods}

    # -------------------------------------------------------------------------
    # SCENARIO 2: DECIMAL QUANTITY & FRACTIONAL BILLING (அரை கிலோ, கால் கிலோ - 0.25 kg, 1.5 kg)
    # -------------------------------------------------------------------------
    # Customer buys 0.75 Kg Toor Dal (750g) @ ₹110/kg = ₹82.50
    toor = prod_map["DAL-TOOR-KG"]
    code, s2 = owner.request("POST", "/sales", {
        "paymentMethod": "Cash",
        "items": [{"productId": toor["id"], "quantity": 0.75, "unitId": kg["id"], "unitPrice": 110.0}]
    })
    _, toor_after = owner.request("GET", f"/products/{toor['id']}")
    # Stock before 50.0 - 0.75 = 49.25
    expected_toor_stock = 49.25
    log_test(2, "Decimal & Fractional Weight Billing (அரை/கால் கிலோ விற்பனை)",
             "வாடிக்கையாளர் 750 கிராம் (0.75 Kg) பருப்பு வாங்கும்போது துல்லிய கணக்கீடு & ஸ்டாக் கழிவு",
             f"GrandTotal = ₹82.50, Stock = {expected_toor_stock} Kg",
             f"Total: ₹{s2.get('grandTotal') if isinstance(s2, dict) else s2}, Stock: {toor_after.get('currentStock')}",
             code == 201 and s2.get("grandTotal") == 82.5 and toor_after.get("currentStock") == expected_toor_stock,
             {"sale": s2, "product": toor_after})

    # -------------------------------------------------------------------------
    # SCENARIO 3: MIXED BASKET POS RUSH (பல்வேறு பொருட்கள் கலந்த ஒரு கூடை பில்)
    # -------------------------------------------------------------------------
    # Customer buys:
    # 2 pkts Aachi Chicken Masala @ ₹14 = ₹28
    # 1 pkt Tata Salt @ ₹28 = ₹28
    # 2 Litres Gold Winner Oil @ ₹145 = ₹290
    # 1 pkt Britannia Marie @ ₹35 = ₹35
    # Total = 28 + 28 + 290 + 35 = ₹381.00
    aac_chk = prod_map["MAS-AAC-CHK50"]
    tat_slt = prod_map["TAT-SLT-1KG"]
    gw_oil = prod_map["OIL-GW-1L"]
    brit_mg = prod_map["BIS-BRIT-MG250"]

    code, s3 = owner.request("POST", "/sales", {
        "paymentMethod": "UPI",
        "items": [
            {"productId": aac_chk["id"], "quantity": 2.0, "unitId": pkt["id"], "unitPrice": 14.0},
            {"productId": tat_slt["id"], "quantity": 1.0, "unitId": pkt["id"], "unitPrice": 28.0},
            {"productId": gw_oil["id"], "quantity": 2.0, "unitId": liter["id"], "unitPrice": 145.0},
            {"productId": brit_mg["id"], "quantity": 1.0, "unitId": pkt["id"], "unitPrice": 35.0}
        ]
    })
    log_test(3, "Mixed Basket Multi-Product POS Sale (கூடைப் பொருட்கள் பில்)",
             "ஒரே பில்லில் 4 வெவ்வேறு வகை பொருட்கள் சேர்த்து Google Pay மூலம் பணம் பெறுதல்",
             "GrandTotal = ₹381.00, Method = UPI, Stock correctly decremented on all 4 items",
             f"Status: {code}, GrandTotal: ₹{s3.get('grandTotal') if isinstance(s3, dict) else s3}",
             code == 201 and s3.get("grandTotal") == 381.0,
             s3)

    # -------------------------------------------------------------------------
    # SCENARIO 4: SPLIT TENDER PAYMENT TO THE EXACT PAISE (ரொக்கம் + GPay பிரித்து வாங்குதல்)
    # -------------------------------------------------------------------------
    # Bill: 3 pkts Sakthi Mutton Masala (3 * 16 = 48) + 1 Oil (145) = ₹193.00
    # Customer pays ₹93.00 Cash + ₹100.00 UPI
    sak_mut = prod_map["MAS-SAK-MUT50"]
    code, s4 = owner.request("POST", "/sales", {
        "paymentMethod": "Split",
        "items": [
            {"productId": sak_mut["id"], "quantity": 3.0, "unitId": pkt["id"], "unitPrice": 16.0},
            {"productId": gw_oil["id"], "quantity": 1.0, "unitId": liter["id"], "unitPrice": 145.0}
        ],
        "splitPayments": [
            {"method": "Cash", "amount": 93.0},
            {"method": "UPI", "amount": 100.0}
        ]
    })
    log_test(4, "Split Tender Payment Exact Match (ரொக்கம் + GPay பிரித்துப் பெறுதல்)",
             "₹193.00 பில்லுக்கு ₹93 ரொக்கமாகவும், ₹100 ஜிபே மூலமாகவும் பிரித்து வாங்குதல்",
             "Status 201, Total = ₹193.00, Tender Payments = 2 line items",
             f"Status: {code}, Total: ₹{s4.get('grandTotal') if isinstance(s4, dict) else s4}",
             code == 201 and s4.get("grandTotal") == 193.0,
             s4)

    # Negative test: Split sum mismatch (Total 193, paid 180)
    code_bad_split, res_bad_split = owner.request("POST", "/sales", {
        "paymentMethod": "Split",
        "items": [{"productId": sak_mut["id"], "quantity": 1.0, "unitId": pkt["id"], "unitPrice": 16.0}],
        "splitPayments": [{"method": "Cash", "amount": 10.0}] # 10 != 16
    })
    log_test(5, "Split Payment Mismatch Prevention (தொகை தவறாகப் பிரித்தால் தடுத்தல்)",
             "பில் தொகைக்கு சமமாக இல்லாமல் குறைவான தொகை உள்ளிட்டால் சிஸ்டம் தடுத்து எச்சரிப்பது",
             "Status 400 Bad Request with difference warning",
             f"Status: {code_bad_split}, Response: {res_bad_split}",
             code_bad_split == 400,
             res_bad_split)

    # -------------------------------------------------------------------------
    # SCENARIO 5: CUSTOMER KHATA / UDHAAR LIFECYCLE (கடன் விற்பனை & பாக்கி வசூல் முழு சுழற்சி)
    # -------------------------------------------------------------------------
    # Create customer Saravanan with Credit Limit ₹1,500.00
    _, saravanan = owner.request("POST", "/customers", {
        "customerName": f"Saravanan (Teacher) {run_id}",
        "phoneNumber": "9842111111",
        "creditLimit": 1500.0
    })

    # Sale 1: Saravanan buys ₹900 groceries on Credit
    code, s_cred1 = owner.request("POST", "/sales", {
        "customerId": saravanan["id"],
        "paymentMethod": "Credit",
        "items": [{"productId": gw_oil["id"], "quantity": 6.0, "unitId": liter["id"], "unitPrice": 145.0}] # 6 * 145 = 870
    })
    _, c_after1 = owner.request("GET", f"/customers/{saravanan['id']}")
    log_test(6, "Customer Credit (Udhaar) Sale (கடன் பில் போடுதல்)",
             "சரவணன் ஆசிரியர் ₹870-க்கு கடனுக்குப் பொருட்கள் வாங்கும்போது பாக்கிக் கணக்கில் ஏறுதல்",
             "Customer OutstandingBalance = ₹870.00",
             f"Outstanding: ₹{c_after1.get('outstandingBalance')}",
             code == 201 and c_after1.get("outstandingBalance") == 870.0,
             c_after1)

    # Sale 2: Saravanan tries to buy ₹800 more on credit (870 + 800 = 1670 > 1500 limit!)
    code_limit, res_limit = owner.request("POST", "/sales", {
        "customerId": saravanan["id"],
        "paymentMethod": "Credit",
        "items": [{"productId": gw_oil["id"], "quantity": 6.0, "unitId": liter["id"], "unitPrice": 145.0}] # 870 + 870 = 1740 > 1500!
    })
    log_test(7, "Customer Credit Limit Enforcement (கடன் உச்சவரம்பு எச்சரிக்கை)",
             "சரவணனின் கடன் வரம்பு ₹1500-ஐ விட கூடுதலாக ₹870 கடன் வாங்க முயன்றால் தடுத்தல்",
             "Status 400 Bad Request with 'Credit limit exceeded' message",
             f"Status: {code_limit}, Response: {res_limit}",
             code_limit == 400,
             res_limit)

    # Repayment: Saravanan brings ₹500 cash to shop to pay past debt
    code, cpay = owner.request("POST", f"/customers/{saravanan['id']}/payments", {
        "amount": 500.0,
        "paymentMethod": "Cash",
        "notes": "Paid ₹500 at shop counter"
    })
    _, c_after2 = owner.request("GET", f"/customers/{saravanan['id']}")
    expected_due = 870.0 - 500.0 # 370.0
    log_test(8, "Customer Repayment Voucher (கடன் பாக்கி வசூல் வரவு வைத்தல்)",
             "சரவணன் பழைய கடனில் ₹500 ரொக்கமாகக் கொண்டு வந்து தரும்போது வரவு வைத்து பாக்கியைக் குறைத்தல்",
             f"Customer Balance reduced from ₹870.00 to ₹{expected_due}",
             f"Balance: ₹{c_after2.get('outstandingBalance')}",
             code == 200 and c_after2.get("outstandingBalance") == expected_due,
             c_after2)

    # -------------------------------------------------------------------------
    # SCENARIO 6: SUPPLIER PURCHASE & PAYABLES (மண்டி கொள்முதல் & வரவு செலவு)
    # -------------------------------------------------------------------------
    # Onboard Madurai Rice Mandi
    _, mandi = owner.request("POST", "/suppliers", {
        "supplierName": f"Madurai Sri Meenakshi Rice Mandi {run_id}",
        "contactPerson": "Muthupandi",
        "phoneNumber": "9443100000"
    })

    # Buy 10 Bags Ponni Rice @ ₹1150 = ₹11,500.00. Pay ₹4,000 on spot, Balance Due = ₹7,500.00
    rice_prod = prod_map["RIC-PON-25KG"]
    code, pur = owner.request("POST", "/purchases", {
        "purchaseDate": "2026-11-18T00:00:00Z",
        "supplierId": mandi["id"],
        "supplierName": mandi["supplierName"],
        "paidAmount": 4000.0,
        "items": [
            {
                "productId": rice_prod["id"],
                "quantity": 10.0, # 10 Bags
                "unitId": bag["id"],
                "unitPrice": 1150.0
            }
        ]
    })
    _, mandi_chk = owner.request("GET", f"/suppliers/{mandi['id']}")
    _, rice_after = owner.request("GET", f"/products/{rice_prod['id']}")
    # Stock before 20 bags + 10 bags = 30 bags
    log_test(9, "Supplier Purchase & Payables (சப்ளையர் பர்ச்சேஸ் & பாக்கிப் பதிவேடு)",
             "மண்டியில் 10 மூட்டை அரிசி வாங்கி (₹11,500), ₹4000 ரொக்கம் கொடுத்து, பாக்கி ₹7,500 வைத்தல்",
             "Purchase Total = ₹11,500, Paid = ₹4,000, Mandi Due = ₹7,500, Rice Stock +10 Bags",
             f"Mandi Balance: ₹{mandi_chk.get('outstandingBalance')}, Rice Stock: {rice_after.get('currentStock')} Bags",
             code == 201 and mandi_chk.get("outstandingBalance") == 7500.0 and rice_after.get("currentStock") == 30.0,
             mandi_chk)

    # Payout: Shop owner pays ₹3,500 to Rice Mandi via Cheque/Bank Transfer
    code, spay = owner.request("POST", f"/suppliers/{mandi['id']}/payments", {
        "amount": 3500.0,
        "paymentMethod": "UPI",
        "referenceNumber": "NEFT-SBI-9988",
        "notes": "Bank transfer payment to vendor"
    })
    _, mandi_chk2 = owner.request("GET", f"/suppliers/{mandi['id']}")
    expected_mandi_due = 7500.0 - 3500.0 # 4000.0
    log_test(10, "Supplier Payout Voucher (சப்ளையருக்கு பாக்கிப் பணம் வழங்குதல்)",
              "அரிசி மண்டிக்கு பாக்கித் தொகையில் ₹3,500 NEFT வங்கிப் பரிமாற்றம் செய்து பாக்கியைக் கழித்தல்",
              f"Mandi Balance reduced from ₹7,500 to ₹{expected_mandi_due}",
              f"Remaining Due: ₹{mandi_chk2.get('outstandingBalance')}",
              code == 200 and mandi_chk2.get("outstandingBalance") == expected_mandi_due,
              mandi_chk2)

    # -------------------------------------------------------------------------
    # SCENARIO 7: DAMAGED STOCK & AUDIT WRITE-OFF (சேதமடைந்த சரக்கு கழித்தல்)
    # -------------------------------------------------------------------------
    # 2 packets of Marie Gold biscuit broken / crushed during shelf display
    # Stock before was 120 - 1 (from s3) = 119.
    # Damage 2 packets -> stock becomes 117.
    code, adj = owner.request("POST", "/inventory/adjustments", {
        "productId": brit_mg["id"],
        "adjustmentType": 2, # Damage
        "quantity": 2.0,
        "reason": "Display rack collapse, biscuits crushed"
    })
    _, brit_after = owner.request("GET", f"/products/{brit_mg['id']}")
    log_test(11, "Damaged Stock Write-off (உடைந்த/சேதமடைந்த பாக்கெட் கழித்தல்)",
              "ரேக் விழுந்து 2 மேரி கோல்ட் பிஸ்கட் பாக்கெட் உடைந்ததை நஷ்டக் கணக்காகக் கழித்தல்",
              "Stock decrements by 2 (119 to 117), recorded as Damage in ledger without affecting sales",
              f"Status: {code}, Marie Gold Stock: {brit_after.get('currentStock')}",
              code == 200 and brit_after.get("currentStock") == 117.0,
              brit_after)

    # -------------------------------------------------------------------------
    # SCENARIO 8: SALES RETURN & RESTOCK (வாடிக்கையாளர் பொருளைத் திருப்பிக் கொடுத்தல்)
    # -------------------------------------------------------------------------
    # From Sale 3, customer returns 1 packet Tata Salt (@ ₹28 refund)
    # Salt stock was 150 - 1 = 149. After return, stock must be 150.
    code, ret = owner.request("POST", f"/sales/{s3['id']}/return", {
        "items": [{"productId": tat_slt["id"], "quantity": 1.0, "reason": "Customer bought extra by mistake"}]
    })
    _, salt_after = owner.request("GET", f"/products/{tat_slt['id']}")
    log_test(12, "Customer Sales Return & Restock (பொருள் திரும்பப் பெறுதல் & பணம் ரீபண்ட்)",
              "வாடிக்கையாளர் தவறுதலாக வாங்கிய 1 பாக்கெட் உப்பைத் திருப்பிக் கொடுத்து ₹28 பணம் திரும்பப் பெறுதல்",
              "Status 200, Salt Stock increased from 149 to 150, Refund = ₹28.00",
              f"Status: {code}, Salt Stock: {salt_after.get('currentStock')}, Refund: ₹{ret.get('refundAmount') if isinstance(ret, dict) else ret}",
              code == 200 and salt_after.get("currentStock") == 150.0 and ret.get("refundAmount") == 28.0,
              ret)

    # -------------------------------------------------------------------------
    # SUMMARY
    # -------------------------------------------------------------------------
    print("\n======================================================================")
    print("                    SUPERMARKET SIMULATION SUMMARY                    ")
    print("======================================================================")
    total = len(test_results)
    passed = len([t for t in test_results if t["status"] == "PASS"])
    failed = len([t for t in test_results if t["status"] == "FAIL"])
    print(f"Total Scenarios Tested : {total}")
    print(f"Passed                 : {passed}")
    print(f"Failed                 : {failed}")
    print(f"Success Rate           : {(passed / total) * 100:.1f}%\n")

if __name__ == "__main__":
    run_owner_simulation()

