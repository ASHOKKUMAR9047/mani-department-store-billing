import urllib.request
import json
import urllib.parse
import subprocess
import time
import os
import shutil

ARTIFACT_DIR = "/Users/jrajini/.gemini/antigravity/brain/f01a9276-1526-466c-8ace-1e753e0fae5e"
EDGE_BIN = "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"

def capture_screens():
    # 1. Login as Ashok (real demo shop owner)
    req = urllib.request.Request(
        "http://localhost:5000/api/auth/login",
        data=json.dumps({"username": "ashok", "password": "Owner@123"}).encode('utf-8'),
        headers={'Content-Type': 'application/json'}
    )
    with urllib.request.urlopen(req) as res:
        auth_data = json.loads(res.read().decode())
    
    token = auth_data["token"]
    user_json = json.dumps({
        "id": auth_data["userId"],
        "name": auth_data["name"],
        "username": auth_data["username"],
        "role": auth_data["role"],
        "roleName": "ShopOwner"
    })
    shop_name = auth_data.get("shopName", "Ashok Department Store")
    shop_id = auth_data.get("shopId", "")

    user_data_dir = "/tmp/edge_shopsmart_profile"
    shutil.rmtree(user_data_dir, ignore_errors=True)
    os.makedirs(user_data_dir, exist_ok=True)

    # Prime localStorage via auth.html
    auth_query = urllib.parse.urlencode({
        "token": token,
        "user": user_json,
        "shopName": shop_name,
        "shopId": shop_id,
        "redirect": "/"
    })
    auth_url = f"http://localhost:5173/auth.html?{auth_query}"

    print("Authenticating Edge session...")
    subprocess.run([
        EDGE_BIN,
        "--headless",
        "--disable-gpu",
        f"--user-data-dir={user_data_dir}",
        "--window-size=1366,768",
        f"--screenshot=/tmp/primed.png",
        auth_url
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)

    pages = [
        {"name": "01_dashboard.png", "tab": "dashboard"},
        {"name": "02_products_catalog.png", "tab": "products"},
        {"name": "03_pos_billing_terminal.png", "tab": "pos"},
        {"name": "04_purchases_inward.png", "tab": "purchases"},
        {"name": "05_customers_khata.png", "tab": "customers"},
        {"name": "06_inventory_ledger.png", "tab": "inventory"},
        {"name": "07_profit_reports.png", "tab": "reports"}
    ]

    captured = []
    for p in pages:
        out_path = os.path.join(ARTIFACT_DIR, f"ui_{p['name']}")
        tmp_path = f"/tmp/{p['name']}"
        print(f"Capturing tab '{p['tab']}' to {p['name']}...")

        direct_url = f"http://localhost:5173/?tab={p['tab']}"

        subprocess.run([
            EDGE_BIN,
            "--headless",
            "--disable-gpu",
            f"--user-data-dir={user_data_dir}",
            "--window-size=1366,820",
            "--virtual-time-budget=3000",
            f"--screenshot={tmp_path}",
            direct_url
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        if os.path.exists(tmp_path) and os.path.getsize(tmp_path) > 1000:
            shutil.copyfile(tmp_path, out_path)
            captured.append(out_path)
            print(f"✓ Saved {out_path} ({os.path.getsize(out_path)} bytes)")
        else:
            print(f"✗ Failed to capture {p['name']}")

    print("\nCapture finished! Total images:", len(captured))

if __name__ == "__main__":
    capture_screens()
