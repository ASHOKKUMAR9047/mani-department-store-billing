import urllib.request
import json

BASE = "http://localhost:5000/api"

# Login as Ashok
req = urllib.request.Request(
    f"{BASE}/auth/login",
    data=json.dumps({"username": "ashok", "password": "Owner@123"}).encode('utf-8'),
    headers={'Content-Type': 'application/json'}
)
with urllib.request.urlopen(req) as res:
    token = json.loads(res.read())["token"]

headers = {'Content-Type': 'application/json', 'Authorization': f'Bearer {token}'}

# 1. Bulk Import 10 products
prods = [
    {"productName": "Aachi Chicken Masala 50g", "categoryName": "Spices", "sku": "MAS-AAC-CHK50", "barcode": "8901012026", "purchasePrice": 10.0, "sellingPrice": 14.0, "openingStock": 100.0, "unitCode": "pkt"},
    {"productName": "Sakthi Mutton Masala 50g", "categoryName": "Spices", "sku": "MAS-SAK-MUT50", "barcode": "8901022026", "purchasePrice": 12.0, "sellingPrice": 16.0, "openingStock": 80.0, "unitCode": "pkt"},
    {"productName": "Sakthi Turmeric Powder 100g", "categoryName": "Spices", "sku": "MAS-SAK-TUR100", "barcode": "8901032026", "purchasePrice": 18.0, "sellingPrice": 24.0, "openingStock": 60.0, "unitCode": "pkt"},
    {"productName": "Toor Dal (துவரம் பருப்பு)", "categoryName": "Groceries", "sku": "DAL-TOOR-KG", "barcode": "8901042026", "purchasePrice": 85.0, "sellingPrice": 110.0, "openingStock": 50.0, "unitCode": "kg"},
    {"productName": "Ponni Boiled Rice 25kg Bag", "categoryName": "Rice & Grains", "sku": "RIC-PON-25KG", "barcode": "8901052026", "purchasePrice": 1150.0, "sellingPrice": 1380.0, "openingStock": 20.0, "unitCode": "bag", "conversionRatio": 25.0},
    {"productName": "Tata Salt 1kg", "categoryName": "Groceries", "sku": "TAT-SLT-1KG", "barcode": "8901062026", "purchasePrice": 22.0, "sellingPrice": 28.0, "openingStock": 150.0, "unitCode": "pkt"},
    {"productName": "Gold Winner Sunflower Oil 1L", "categoryName": "Edible Oils", "sku": "OIL-GW-1L", "barcode": "8901072026", "purchasePrice": 128.0, "sellingPrice": 145.0, "openingStock": 90.0, "unitCode": "l"},
    {"productName": "Britannia Marie Gold 250g", "categoryName": "Snacks", "sku": "BIS-BRIT-MG250", "barcode": "8901082026", "purchasePrice": 28.0, "sellingPrice": 35.0, "openingStock": 120.0, "unitCode": "pkt"},
    {"productName": "Parle-G Glucose 250g", "categoryName": "Snacks", "sku": "BIS-PARL-G250", "barcode": "8901092026", "purchasePrice": 22.0, "sellingPrice": 28.0, "openingStock": 100.0, "unitCode": "pkt"},
    {"productName": "Lifebuoy Total Soap 125g", "categoryName": "Personal Care", "sku": "SOAP-LB-125G", "barcode": "8901102026", "purchasePrice": 31.0, "sellingPrice": 38.0, "openingStock": 140.0, "unitCode": "pkt"}
]

req_bulk = urllib.request.Request(f"{BASE}/products/bulk", data=json.dumps({"products": prods}).encode('utf-8'), headers=headers)
urllib.request.urlopen(req_bulk)

# 2. Add customers
c1 = urllib.request.Request(f"{BASE}/customers", data=json.dumps({"customerName": "Saravanan (Teacher)", "phoneNumber": "9842111111", "creditLimit": 1500.0}).encode('utf-8'), headers=headers)
urllib.request.urlopen(c1)
c2 = urllib.request.Request(f"{BASE}/customers", data=json.dumps({"customerName": "Murugan Grocery Stores", "phoneNumber": "9789022222", "creditLimit": 3000.0}).encode('utf-8'), headers=headers)
urllib.request.urlopen(c2)

# 3. Add supplier
s1 = urllib.request.Request(f"{BASE}/suppliers", data=json.dumps({"supplierName": "Madurai Sri Meenakshi Rice Mandi", "contactPerson": "Muthupandi", "phoneNumber": "9443100000"}).encode('utf-8'), headers=headers)
urllib.request.urlopen(s1)

# 4. Fetch products to get IDs for sample sale
get_p = urllib.request.Request(f"{BASE}/products?activeOnly=true", headers=headers)
with urllib.request.urlopen(get_p) as res:
    all_p = json.loads(res.read())

p_chk = next(p for p in all_p if "Chicken" in p["productName"])
p_oil = next(p for p in all_p if "Gold Winner" in p["productName"])

# Create a sample sale
sale_req = urllib.request.Request(f"{BASE}/sales", data=json.dumps({
    "paymentMethod": "UPI",
    "items": [
        {"productId": p_chk["id"], "quantity": 2.0, "unitId": p_chk["salesUnitId"], "unitPrice": p_chk["sellingPrice"]},
        {"productId": p_oil["id"], "quantity": 1.0, "unitId": p_oil["salesUnitId"], "unitPrice": p_oil["sellingPrice"]}
    ]
}).encode('utf-8'), headers=headers)
urllib.request.urlopen(sale_req)

print("✓ Ashok store populated with realistic products, categories, customers, supplier, and sale!")

