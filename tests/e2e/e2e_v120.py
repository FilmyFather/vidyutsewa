#!/usr/bin/env python3
"""
VidyutSewa By Yuvraj v1.2.0 — Comprehensive End-To-End Test on REAL Electron App + Local HTTPS Mock.
Tests ALL 16 features & fixes (never touches the real MSEDCL site!):
  1. Clean 5-service New Application screen (no clutter)
  2. Direct WSS Login on Name / Address / Load + Guest URLs without login
  3. Settings Auto-Login save/prefill/clear + sidebar status badge
  4. Fix Add Consumer (#addButton + #consumerNumber + #BU + #txtOTP + #btnSubmitOTP)
  5. Multi-Select & Remove Consumers (Select All + per-row checkboxes + #removeFromAccountButton)
  6. Arrears & SD Arrears Gate (>0 blocked with red screen + Pay Bill Now; <=0 including negative allowed)
  7. Recent Activity Clear / Reset button
  8. Saved Bill Consumer Chips (single-tap load + long-press/right-click remove)
  9. Last 12 Months Bill History & PDF Download
 10. Bill Paid Badge + Download Official Receipt + Security Deposit Arrears
 11. Registered Mobile on Bill Card -> Call & WhatsApp Latest Bill PDF modal
 12. Popup-Safe Auto Re-Upload (handles JS alert/confirm + DataTransfer file attach)
 13. Official Mahavitaran QR Bill Payment (checkbox + Bill/SD toggle + QR + 5-min timer + status poll -> Paid + Receipt auto-save)
 14. Approved State Upgrades (auto-delete docs, stop auto-reupload, hide pending UI, WhatsApp Ack Card PNG, Check Current Name On Bill + upcoming bill date)
 15. Real Full-Screen Windows Desktop UI (Left Sidebar + wide 100% workspace + 4 themes + pulsing red heart footer)
 16. Windows EXE Password Keyboard Input Bug FIX (real hardware keyboard typing into BOTH Settings Auto-Login Password & WSS Login Password while hidden dw loads MSEDCL!)
"""
import asyncio, base64, hashlib, json, os, re, shutil, signal, ssl, subprocess, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright

PROJECT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/vs120-e2e"
os.makedirs(OUT, exist_ok=True)

# Tiny valid 1x1 PNG (for mock QR) and minimal valid PDF
PNG_QR = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAIAAAACAAQMAAAD58POIAAAABlBMVEUAAAD///+l2Z/dAAAACXBIWXMAAA7EAAAOxAGVKw4bAAAAJElEQVRIx2NgGAWjYBSMglEwCkbBKBgFo2AUjIJRMApGwfAGAABgAAE1jT3ZAAAAAElFTkSuQmCC"
)
PDF_BYTES = b"%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>endobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer<< /Size 4 /Root 1 0 R >>\nstartxref\n190\n%%EOF\n"

STATE = {
    "consumers": [
        {"no": "001122334455", "bu": "4708", "name": "SANJAY BHURALAL SUTHAR", "arrears": "1850", "sd": "500"},
        {"no": "002233445566", "bu": "4708", "name": "RAHUL DEEPAK JOSHI", "arrears": "-120", "sd": "0"},
        {"no": "003344556677", "bu": "4708", "name": "MEERA ANIL PATIL", "arrears": "0", "sd": "0"},
    ],
    "pending_add": None,
    "reupload_docs": 0,
    "bill_paid": {"001122334455": True, "002233445566": False},
    "qr_polls": 0,
    "log": [],
}

class MockHandler(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send_raw(self, body, ct="text/html; charset=utf-8", code=200):
        b = body.encode("utf-8") if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ct)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self): self.handle_req("GET")
    def do_POST(self): self.handle_req("POST")

    def handle_req(self, method):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        ln = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(ln) if ln > 0 else b""
        body_str = raw.decode("utf-8", "replace")
        form = {k: v[0] for k, v in parse_qs(body_str).items()} if "x-www-form-urlencoded" in (self.headers.get("Content-Type") or "") else {}
        act = form.get("uiActionName") or q.get("uiActionName") or ""
        STATE["log"].append((method, u.path, act))

        # Bill PDF & Receipt PDF & QR PNG
        if u.path == "/BD" or u.path == "/REC":
            return self.send_raw(PDF_BYTES, "application/pdf")
        if u.path == "/qr.png":
            return self.send_raw(PNG_QR, "image/png")

        # Mobile App Bill APIs
        if "/App_Requests/RecentBill" in u.path or "/App_Requests/PreviousBill" in u.path:
            cno = q.get("cno", "001122334455")
            mth = q.get("mth") or "2611"
            is_paid = bool(STATE["bill_paid"].get(cno, False))
            name = "OLD CONSUMER NAME" if cno == "001122334455" else "RAHUL DEEPAK JOSHI"
            resp = {
                "responseStatus": "SUCCESS", "consumerExistYN": "Y",
                "sdPayments": {"sdArrears": "500" if cno == "001122334455" else "0"},
                "bill": {
                    "consumerNumber": cno, "consumerName": name,
                    "billingUnit": "4708", "billingUnitName": "VASAI RD URBAN",
                    "consumption": "175", "billMonthYYMM": mth, "billDate": "15-Nov-26",
                    "billNumber": "B998811", "billAmount": "1910", "dueDate": "05-Dec-26",
                    "afterDueDateAmount": "1930", "promptPayDate": "22-Nov-26", "promptPayAmount": "1890",
                    "consumerStatus": "LIVE", "showBillYN": "Y",
                    "enablePaymentYN": "N" if is_paid else "Y",
                    "billPaidYN": "Y" if is_paid else "N",
                    "mobileNo": "98XXXXXX10",
                    "consumerAddress": "FLAT 402 ROSE APT PUNE",
                    "receiptNo": "RCP881122" if is_paid else "",
                    "receiptDocument": {"webUrl": "https://billpdf.mahadiscom.in/REC?k=paid123"} if is_paid else {},
                    "billDocument": {"webUrl": f"https://billpdf.mahadiscom.in/BD?k={cno}_{mth}"}
                }
            }
            return self.send_raw(json.dumps(resp), "application/json")

        if "/App_Requests/GetBillHistory" in u.path:
            cno = q.get("consumerno", "001122334455")
            hist = [{"billMonthYYMM": f"26{m:02d}", "billAmount": str(1500 + m * 30), "billPaidYN": "Y", "billDocument": {"webUrl": f"https://billpdf.mahadiscom.in/BD?k={cno}_26{m:02d}"}} for m in range(11, 0, -1)]
            return self.send_raw(json.dumps({"billHistory": hist}), "application/json")

        if "/App_Requests/getPaymentHistory" in u.path:
            cno = q.get("consumerno", "001122334455")
            if cno == "002233445566" and STATE["qr_polls"] >= 1:
                STATE["bill_paid"]["002233445566"] = True
            items = []
            if STATE["bill_paid"].get(cno):
                items.append({"billMonthYYMM": "2611", "receiptNo": "RCP881122", "paidAmount": "1910", "paymentStatus": "PAID", "receiptUrl": "https://billpdf.mahadiscom.in/REC?k=paid123"})
            return self.send_raw(json.dumps({"paymentHistory": items}), "application/json")

        # ChangeNameUploadDoc.aspx (Popup-safe Auto Re-Upload mock!)
        if "ChangeNameUploadDoc.aspx" in u.path:
            if method == "POST":
                STATE["reupload_docs"] = 2
            cnt = STATE["reupload_docs"]
            html = f"""<!doctype html><html><head><title>Change Name Status</title></head><body>
            <script>if({cnt}===0){{window.alert('Please verify documents before upload.');}}</script>
            <table id="DVConsumerInfo"><tr><td>Application ID</td><td>88001122</td></tr>
            <tr><td>Consumer No</td><td>001122334455</td></tr>
            <tr><td>Application Status</td><td>{'Document Re-Uploaded Successfully' if cnt>=2 else 'Rejected - Re-upload Documents'}</td></tr>
            <tr><td>No Of Documents Uploaded</td><td>{cnt}</td></tr></table>
            <form method="post" enctype="multipart/form-data" onsubmit="return confirm('Confirm upload documents?')">
            <input type="file" id="fuAgreement" name="fuAgreement">
            <input type="file" id="fuFormX" name="fuFormX">
            <button type="submit" id="btnUpload" name="btnUpload" value="Upload">Upload</button>
            </form></body></html>"""
            return self.send_raw(html)

        # Official Bill Payment (QR Flow)
        if act == "getViewPayBill":
            if method == "POST" or q.get("step") == "qr":
                STATE["qr_polls"] += 1
                paid = STATE["qr_polls"] >= 2
                if paid:
                    STATE["bill_paid"]["002233445566"] = True
                    return self.send_raw('<html><head><title>Payment Receipt</title></head><body><h2>Payment Successful</h2><p>Status: PAID</p><a href="https://billpdf.mahadiscom.in/REC?k=qrpaid">Download Receipt PDF</a></body></html>')
                return self.send_raw('<html><head><title>Mahavitaran QR Pay</title></head><body><h2>Scan UPI QR To Pay</h2><img id="qrCode" alt="UPI QR" src="/qr.png" width="160" height="160"><p>Waiting for payment...</p></body></html>')
            return self.send_raw("""<html><head><title>View And Pay Bill</title></head><body>
            <form method="post" action="/wss/wss?uiActionName=getViewPayBill&step=qr">
            <input id="consumerNumber" name="consumerNumber" type="text">
            <input type="checkbox" id="chkTerms" name="chkTerms"> I Agree
            <label><input type="radio" name="payType" value="bill" checked> Bill Payment</label>
            <label><input type="radio" name="payType" value="sd"> Additional Security Deposit</label>
            <button type="submit" id="btnPayNow">Pay Now</button>
            </form></body></html>""")

        # Guest Services (No Login)
        if act in ("getNewConnectionRequest", "getPDAmnestyGuestUserDetailsLink"):
            return self.send_raw(f"<html><head><title>{act}</title></head><body><h1>Guest Portal: {act}</h1></body></html>")

        # WSS Login
        if act in ("getHome", "getCustAccountLogin", ""):
            html = """<!doctype html><html><head><title>Registered User Login</title></head><body>
            <form name="loginForm" id="loginForm" method="post" action="wss" onsubmit="return false">
            <input type="hidden" name="uiActionName" id="uiActionName">
            <label>Login Name *</label><input id="loginId" name="loginId" type="text">
            <label>Password *</label><input id="password" name="password" type="password">
            <canvas id="captcha" width="100" height="40"></canvas>
            <label>Captcha *</label><input id="txtInput" type="text">
            <button type="button" id="loginButton" onclick="doLogin()">Generate OTP</button>
            </form>
            <script>
            var c=document.getElementById('captcha').getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,100,40);c.fillStyle='#111';c.font='20px monospace';c.fillText('AB12CD',10,28);
            function doLogin(){
              document.getElementById('uiActionName').value='postCustAccountLogin';
              document.loginForm.submit();
            }
            </script></body></html>"""
            return self.send_raw(html)

        # WSS Manage My Account (with REAL #addButton, #consumerNumber, #BU, #trOTP/#txtOTP/#btnSubmitOTP, #removeFromAccountButton, #btnChangeOfNameRequest, #btnCorrectionOfAddress, #btnNewConnetionRequest!)
        if act in ("postCustAccountLogin", "myAccount"):
            rows = "".join(
                f'<tr><td><input type="radio" name="radCustList" id="radCustList" value="{c["no"]}" onclick="radioCheck(this)"></td>'
                f'<td title="{c["name"]}">{c["no"]}</td><td>{c["bu"]}</td><td>VASAI RD</td></tr>'
                for c in STATE["consumers"]
            )
            html = f"""<!doctype html><html><head><title>Manage My Account</title></head><body>
            <div>Account Name : YUVI SHOP | <a href="wss?uiActionName=logout">Logout</a></div>
            <form id="accForm" method="post" action="wss">
            <input type="hidden" name="uiActionName" id="uiActionName">
            <input type="hidden" name="hdnConsumerNumber" id="hdnConsumerNumber">
            <input type="hidden" name="hdnBu" id="hdnBu">
            <select id="consumerType"><option value="1">LT Consumer</option></select>
            <input id="consumerNumber" maxlength="12" type="text">
            <select id="BU"><option value="-1">---Select---</option><option value="4708">4708 VASAI RD</option><option value="4709">4709 THANE</option></select>
            <button type="submit" id="addButton" onclick="return addConsumer();">Add</button>
            <table><tr id="trOTP" style="display:none"><td><input id="txtOTP" maxlength="7"></td><td><button type="submit" id="btnSubmitOTP" onclick="return validateOTP();">Submit OTP</button></td></tr></table>
            <table id="grdCustList"><tr><th>Sel</th><th>Consumer No</th><th>BU</th><th>Office</th></tr>{rows}</table>
            <button type="button" id="btnChangeOfNameRequest" onclick="go('changeOfName')">Change Of Name</button>
            <button type="button" id="btnCorrectionOfAddress" onclick="go('corrAddress')">Correction of Address</button>
            <button type="button" id="btnNewConnetionRequest" onclick="go('changeLoad')">Change Load/Demand</button>
            <button type="button" id="removeFromAccountButton" onclick="removeConsumer()">Remove</button>
            </form>
            <script>
            function radioCheck(r){{document.getElementById('hdnConsumerNumber').value=r.value;document.getElementById('hdnBu').value='4708';}}
            function go(a){{document.getElementById('uiActionName').value=a;document.getElementById('accForm').submit();}}
            function addConsumer(){{
              var c=document.getElementById('consumerNumber').value;
              fetch('wss?uiActionName=ajaxAddStart&cno='+encodeURIComponent(c));
              document.getElementById('trOTP').style.display='table-row';
              return false;
            }}
            function validateOTP(){{
              var c=document.getElementById('consumerNumber').value;
              var o=document.getElementById('txtOTP').value;
              document.getElementById('uiActionName').value='finishAddConsumer';
              var hi=document.createElement('input');hi.type='hidden';hi.name='newCno';hi.value=c;document.getElementById('accForm').appendChild(hi);
              document.getElementById('accForm').submit();
              return false;
            }}
            function removeConsumer(){{
              var c=document.getElementById('hdnConsumerNumber').value;
              if(c && confirm('Are you sure you want to remove the consumer no')){{
                document.getElementById('uiActionName').value='doRemoveConsumer';
                document.getElementById('accForm').submit();
              }}
            }}
            </script></body></html>"""
            return self.send_raw(html)

        if act == "ajaxAddStart":
            STATE["pending_add"] = q.get("cno")
            return self.send_raw('"OTP_SENT"', "application/json")

        if act == "finishAddConsumer":
            nc = form.get("newCno") or STATE.get("pending_add") or "009988776655"
            if not any(c["no"] == nc for c in STATE["consumers"]):
                STATE["consumers"].append({"no": nc, "bu": "4708", "name": "NEW ADDED CONSUMER", "arrears": "0", "sd": "0"})
            self.send_response(302); self.send_header("Location", "wss?uiActionName=myAccount"); self.end_headers(); return

        if act == "doRemoveConsumer":
            rem = form.get("hdnConsumerNumber", "")
            STATE["consumers"] = [c for c in STATE["consumers"] if c["no"] != rem]
            self.send_response(302); self.send_header("Location", "wss?uiActionName=myAccount"); self.end_headers(); return

        if act in ("changeOfName", "corrAddress", "changeLoad"):
            cno = form.get("hdnConsumerNumber") or STATE["consumers"][0]["no"]
            c = next((x for x in STATE["consumers"] if x["no"] == cno), STATE["consumers"][0])
            html = f"""<!doctype html><html><head><title>Mahavitaran - Change Of Name Request</title></head><body>
            <form id="cf">
            <table>
            <tr><td>Consumer Number *</td><td><input readonly value="{c['no']}"></td></tr>
            <tr><td>Consumer Name :</td><td><input readonly value="{c['name']}"></td></tr>
            <tr><td>Current Arrears:</td><td><input id="txtCurrentArrears" readonly value="{c['arrears']}"></td></tr>
            <tr><td>Current SD Arrears:</td><td><input id="txtCurrentSDArrears" readonly value="{c['sd']}"></td></tr>
            <tr><td>First Name : *</td><td><select id="ddlTitle"><option value="">--Select--</option><option value="Mr">Mr</option><option value="M/S">M/S</option></select><input id="txtFirstName" type="text"></td></tr>
            <tr><td>Middle Name :</td><td><input id="txtMiddleName" type="text"></td></tr>
            <tr><td>Last Name :*</td><td><input id="txtLastName" type="text"></td></tr>
            <tr><td>Email ID: *</td><td><input id="txtEmail" type="text"></td></tr>
            <tr><td>Mobile number:*</td><td><input id="txtMobile" type="text"></td></tr>
            <tr><td>Select a reason*:</td><td><select id="ddlReason"><option value="">--Select--</option><option value="Ownership Change">Ownership Change</option><option value="Spelling Correction">Spelling Correction</option></select></td></tr>
            </table>
            <button type="button" id="SubmitButton">Submit</button>
            </form></body></html>"""
            return self.send_raw(html)

        return self.send_raw("ok")

def make_cert(tmp):
    key = os.path.join(tmp, "k.pem")
    crt = os.path.join(tmp, "c.pem")
    subprocess.run([
        "openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes",
        "-keyout", key, "-out", crt, "-days", "2", "-subj", "/CN=*.mahadiscom.in"
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return crt, key

async def run():
    tmp = tempfile.mkdtemp(prefix="vs120-e2e-")
    crt, key = make_cert(tmp)
    srv = ThreadingHTTPServer(("127.0.0.1", 0), MockHandler)
    port = srv.server_address[1]
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(crt, key)
    srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    ud = os.path.join(tmp, "userdata")
    os.makedirs(ud, exist_ok=True)
    electron_bin = os.path.join(PROJECT, "desktop", "node_modules", ".bin", "electron")
    env = os.environ.copy()
    env["VS_TEST_CREDS"] = "1"
    env["VS_NO_MAXIMIZE"] = "1"
    rules = f"MAP wss.mahadiscom.in 127.0.0.1:{port},MAP mobileapp.mahadiscom.in 127.0.0.1:{port},MAP billpdf.mahadiscom.in 127.0.0.1:{port},MAP css.mahadiscom.in 127.0.0.1:{port}"
    el_log = open(os.path.join(OUT, "electron.log"), "w")
    proc = subprocess.Popen([
        "xvfb-run", "-a", "-s", "-screen 0 1440x900x24",
        electron_bin, os.path.join(PROJECT, "desktop"),
        "--no-sandbox", "--disable-gpu", "--remote-debugging-port=9335",
        f"--user-data-dir={ud}",
        f"--host-resolver-rules={rules}",
        "--ignore-certificate-errors"
    ], env=env, stdout=el_log, stderr=subprocess.STDOUT, start_new_session=True)

    results = []
    errors = []
    def check(name, cond, extra=""):
        results.append((name, bool(cond), str(extra)[:180]))
        print(("PASS " if cond else "FAIL ") + name + (f" | {extra}" if extra and not cond else ""))

    try:
        # Wait for CDP
        pa = None
        async with async_playwright() as p:
            b = None
            for _ in range(40):
                try:
                    b = await p.chromium.connect_over_cdp("http://127.0.0.1:9335")
                    break
                except Exception:
                    await asyncio.sleep(0.5)
            assert b is not None, "Could not connect to Electron CDP"
            for _ in range(30):
                for pg in b.contexts[0].pages:
                    if pg.url.startswith("app://"):
                        pa = pg; break
                if pa: break
                await asyncio.sleep(0.3)
            assert pa is not None, "Main app:// page not found"
            pa.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))

            # Wait past splash screen + first-run mode selection
            await pa.wait_for_timeout(2400)
            if await pa.locator("#m-shop").count():
                await pa.fill("#m-shop", "Yuvi Online Services")
                await pa.click("text=Continue")
                await pa.wait_for_timeout(400)
            # Dismiss What's New if auto-opened on first launch
            if await pa.locator("text=What's New").count() and await pa.locator("button:has-text('Close')").count():
                await pa.click("button:has-text('Close')")
                await pa.wait_for_timeout(300)

            # ---- TEST 15: Real Full-Screen Windows Desktop UI ----
            dims = await pa.evaluate("({w: window.innerWidth, h: window.innerHeight, sb: !!document.querySelector('.sidebar') && getComputedStyle(document.querySelector('.sidebar')).display !== 'none', scrW: document.querySelector('.screen').getBoundingClientRect().width, foot: document.querySelector('.foot') ? document.querySelector('.foot').innerText : ''})")
            check("15. Full-Screen Desktop UI (width>=1200, sidebar visible, screen>820px, footer present)",
                  dims["w"] >= 1200 and dims["sb"] and dims["scrW"] > 900 and "Yuvraj Chauhan" in dims["foot"], dims)
            await pa.screenshot(path=os.path.join(OUT, "01-desktop-dashboard.png"))

            # ---- TEST 3 & 16a: Settings Auto-Login + REAL Keyboard Typing into Password ----
            await pa.click(".sidebar >> text=Settings & Login")
            await pa.wait_for_timeout(300)
            await pa.click("#set-wss-user")
            await pa.keyboard.type("yuvishop")
            await pa.click("#set-wss-pass")
            await pa.keyboard.type("Pass@123!")
            pass_val = await pa.input_value("#set-wss-pass")
            check("16a. Real Electron keyboard typing into Settings Auto-Login Password", pass_val == "Pass@123!", repr(pass_val))
            # Eye toggle switches password <-> text
            t0 = await pa.get_attribute("#set-wss-pass", "type")
            await pa.click("#set-wss-pass + button")
            t1 = await pa.get_attribute("#set-wss-pass", "type")
            check("16b. Settings Password show/hide eye toggle", t0 == "password" and t1 == "text", f"{t0}->{t1}")
            await pa.click("#set-wss-save")
            await pa.wait_for_timeout(350)
            badge = await pa.inner_text("#set-cred-badge")
            check("3a. Auto-Login saved badge shown", "Saved On Device" in badge, badge)

            # ---- TEST 1 & 2: Clean 5-Service New Application + Direct WSS Login ----
            await pa.click(".sidebar >> text=New Application")
            await pa.wait_for_timeout(300)
            na_txt = await pa.inner_text("#content")
            has_all5 = all(s in na_txt for s in [
                "Apply For Change Of Name", "Apply For Correction Of Address",
                "Apply For Change Load / Demand", "New Connection Request", "PD Amnesty Scheme"
            ])
            no_clutter = ("Service Fee" not in na_txt) and ("Use Manual Mode" not in na_txt) and ("Application Type" not in na_txt)
            check("1. Clean 5-Service New Application screen (no clutter)", has_all5 and no_clutter, na_txt[:180])
            await pa.screenshot(path=os.path.join(OUT, "02-new-application.png"))

            # Click Apply For Change Of Name -> Direct Login + Auto-Login prefill + Real Keyboard Typing while hidden dw loads!
            await pa.click("text=Apply For Change Of Name")
            await pa.wait_for_selector("#login-pass", timeout=15000)
            await pa.wait_for_function("!(window.NAUI_state && NAUI_state().busy)", timeout=15000)
            await pa.wait_for_timeout(300)
            pre_u = await pa.input_value("#login-user")
            pre_p = await pa.input_value("#login-pass")
            check("2 & 3b. Direct Login + Auto-Login pre-filled Username & Password", pre_u == "yuvishop" and pre_p == "Pass@123!", f"{pre_u}/{len(pre_p)}")

            # CRITICAL TEST 16c: Clear #login-pass and type via REAL hardware keyboard events while hidden dw is alive!
            await pa.click("#login-pass")
            await pa.keyboard.press("Control+A")
            await pa.keyboard.press("Backspace")
            await pa.keyboard.type("RealKey@99")
            typed_p = await pa.input_value("#login-pass")
            check("16c. Real Electron keyboard typing into WSS Login Password (hidden dw alive, focusable:false)", typed_p == "RealKey@99", repr(typed_p))

            # Complete login -> Manage My Account
            await pa.fill('[data-k="login.captcha"]', "AB12CD")
            await pa.click('button.pri:has-text("Login")')
            await pa.wait_for_selector("#cons-list", timeout=15000)
            await pa.wait_for_function("!(window.NAUI_state && NAUI_state().busy)", timeout=15000)
            await pa.wait_for_timeout(300)
            cnt0 = await pa.evaluate("NAUI_state().accounts.length")
            check("4a. Landed on Manage My Account with 3 consumers", cnt0 == 3, cnt0)

            # ---- TEST 4: Add Consumer (#addButton + #btnSubmitOTP) ----
            await pa.click('button:has-text("Add Consumer")')
            await pa.wait_for_selector("#add-cno", timeout=8000)
            await pa.fill("#add-cno", "009988776655")
            await pa.select_option("#add-bu", "4708")
            await pa.click("#add-cons-go")
            await pa.wait_for_selector("#add-otp", timeout=10000)
            await pa.fill("#add-otp", "123456")
            await pa.click('button:has-text("Submit OTP")')
            await pa.wait_for_function("window.NAUI_state && !NAUI_state().busy && NAUI_state().accounts.length === 4", timeout=15000)
            cnt1 = await pa.evaluate("NAUI_state().accounts.length")
            check("4b. Add Consumer (#addButton + #btnSubmitOTP) added consumer -> 4 total", cnt1 == 4, cnt1)

            # ---- TEST 5: Multi-Select & Remove Consumers (#removeFromAccountButton) ----
            await pa.click('#cons-list .chk-box >> nth=2')
            await pa.click('#cons-list .chk-box >> nth=3')
            await pa.wait_for_timeout(200)
            rem_txt = await pa.inner_text("#cons-rem")
            check("5a. Multi-select shows Remove Selected (2)", "2" in rem_txt, rem_txt)
            await pa.click("#cons-rem")
            await pa.wait_for_selector('.sheetwrap button:has-text("Remove")', timeout=5000)
            await pa.click('.sheetwrap button:has-text("Remove")')
            await pa.wait_for_function("window.NAUI_state && !NAUI_state().busy && NAUI_state().accounts.length === 2", timeout=15000)
            cnt2 = await pa.evaluate("NAUI_state().accounts.length")
            check("5b. Multi-Select Remove (#removeFromAccountButton) removed 2 consumers -> 2 left", cnt2 == 2, cnt2)

            # ---- TEST 6: Arrears & SD Arrears Gate ----
            # Consumer 0 (001122334455) has Current Arrears = 1850, Current SD Arrears = 500 -> MUST BLOCK!
            await pa.click('#cons-list button:has-text("Select") >> nth=0')
            await pa.wait_for_selector('text=Arrears Pending', timeout=15000)
            ar_txt = await pa.inner_text("#content")
            check("6a. Arrears > 0 blocked with exact amounts + Pay Bill Now",
                  "1850" in ar_txt and "500" in ar_txt and "Pay Bill Now" in ar_txt, ar_txt[:180])
            await pa.screenshot(path=os.path.join(OUT, "03-arrears-gate.png"))
            # Back -> select consumer 1 (002233445566) with Current Arrears = -120, SD = 0 -> MUST PASS!
            await pa.click('button:has-text("OK / Back")')
            await pa.wait_for_selector("#cons-list", timeout=15000)
            await pa.wait_for_function("!(window.NAUI_state && NAUI_state().busy)", timeout=15000)
            await pa.click('#cons-list button:has-text("Select") >> nth=1')
            await pa.wait_for_function("window.NAUI_state && !NAUI_state().busy && NAUI_state().step === 'form'", timeout=15000)
            check("6b. Arrears <= 0 (negative -120 & 0) allowed into Change Of Name form", True)

            # ---- TEST 8, 9, 10, 11: Bill Section (Paid, Receipt, SD Arrears, 12-Month History, Mobile Call/WA, Chip Remove) ----
            await pa.click(".sidebar >> text=Bill Download & Pay")
            await pa.wait_for_selector("#b-cno", timeout=8000)
            await pa.fill("#b-cno", "001122334455")
            await pa.click("#b-go")
            await pa.wait_for_selector("#bill-paid-badge", timeout=10000)
            await pa.wait_for_timeout(500)
            bh_count = await pa.locator(".bh-row").count()
            bill_txt = await pa.inner_text("#content")
            check("9 & 10. Bill shows Paid badge, Download Receipt, SD Arrears ₹500, and 12-Month History",
                  bh_count == 12 and "Download Receipt" in bill_txt and "500" in bill_txt, f"months={bh_count}")
            await pa.screenshot(path=os.path.join(OUT, "04-desktop-bill-12mo.png"))
            # Click Registered Mobile -> Call & WhatsApp Latest Bill PDF modal
            await pa.click("#bill-mob-btn")
            await pa.wait_for_selector("#bm-call", timeout=5000)
            has_wa_btn = await pa.locator("#bm-wa").is_visible()
            check("11. Registered Mobile modal shows Call & WhatsApp Latest Bill PDF", has_wa_btn)
            await pa.click('.sheetwrap button:has-text("Close")')
            # Right-click saved chip -> Remove confirmation
            await pa.locator(".saved-chip").first.click(button="right")
            await pa.wait_for_selector('.sheetwrap button:has-text("Remove")', timeout=5000)
            await pa.click('.sheetwrap button:has-text("Remove")')
            await pa.wait_for_timeout(300)
            check("8. Saved consumer chip removed via right-click/long-press", await pa.locator(".saved-chip").count() == 0)

            # ---- TEST 13: Official Mahavitaran QR Bill Payment ----
            await pa.fill("#b-cno", "002233445566")
            await pa.click("#b-go")
            await pa.wait_for_selector("#b-pay", timeout=10000)
            await pa.click("#b-pay")
            await pa.wait_for_selector("#bp-start", timeout=8000)
            await pa.click("#bp-start")
            await pa.wait_for_selector("#bp-qr-img", timeout=12000)
            tm_txt = await pa.inner_text("#bp-timer")
            check("13a. Official QR Bill Payment displays QR image + 5:00 countdown timer", "Left" in tm_txt, tm_txt)
            await pa.click('button:has-text("Check Status Now")')
            await pa.wait_for_selector('text=Payment Successful', timeout=12000)
            saved_recs = await pa.evaluate("VS.state.billReceipts.length")
            check("13b. QR Payment Paid status auto-downloads & saves Official Receipt PDF in vault", saved_recs >= 1, saved_recs)

            # ---- TEST 12: Popup-Safe Auto Re-Upload ----
            reup_res = await pa.evaluate("""(async () => {
                const a = { id: '88001122', consumerNo: '001122334455', newName: 'TEST APPLICANT', oldName: 'OLD CONSUMER NAME', status: 'rejected', docMode: 'normal', docs: { agreement: { name: 'Agreement_88001122.pdf', size: 100 }, formx: { name: 'FormX_88001122.pdf', size: 100 } }, docsUploaded: 0 };
                VS.upsertApp(a);
                const pdfB64 = btoa('%PDF-1.4\\n%%EOF\\n');
                await Native.call('saveDoc', { id: '88001122', slot: 'agreement', name: 'Agreement_88001122.pdf', b64: pdfB64 });
                await Native.call('saveDoc', { id: '88001122', slot: 'formx', name: 'FormX_88001122.pdf', b64: pdfB64 });
                await VS.reupload(a, { docsUploaded: 0 });
                return { state: a.reuploadState, err: a.reuploadError || '', diag: a.reuploadDiag || '' };
            })()""")
            check("12. Popup-safe Auto Re-Upload succeeded against alert/confirm mock", reup_res["state"] == "done", reup_res)

            # ---- TEST 14: Approved Application Upgrades ----
            appr_res = await pa.evaluate("""(async () => {
                const a = VS.findApp('88001122');
                a.status = 'approved'; a.approvedAt = Date.now();
                await VS.cleanupApprovedDocs(a);
                VS.changed();
                return { docsCount: Object.keys(a.docs || {}).length, stopped: !!a.autoReuploadStopped, deleted: !!a.docsDeleted };
            })()""")
            check("14a. Approved app auto-deleted docs & stopped Auto Re-Upload",
                  appr_res["docsCount"] == 0 and appr_res["stopped"] and appr_res["deleted"], appr_res)
            await pa.evaluate("UI.go('detail', { id: '88001122' })")
            await pa.wait_for_selector("#wa-ack-btn", timeout=8000)
            det_txt = await pa.inner_text("#content")
            check("14b. Approved detail hides Re-Upload & shows WhatsApp Ack Card + Check Current Name On Bill",
                  ("Re-Upload" not in det_txt or "Auto Re-Upload Stopped" in det_txt) and ("Share Status On WhatsApp" in det_txt) and ("Check Current Name On Bill" in det_txt), det_txt[:220])
            await pa.click("#chk-bill-btn")
            await pa.wait_for_selector("text=Upcoming Bill Date", timeout=10000)
            bc_txt = await pa.inner_text("#content")
            check("14c. Check Current Name On Bill detects old name & shows Upcoming Bill Date (15-Dec-2026)",
                  "15-Dec-2026" in bc_txt, bc_txt[-260:])
            await pa.screenshot(path=os.path.join(OUT, "05-approved-detail.png"))

            # ---- TEST 7: Recent Activity Clear / Reset Button ----
            await pa.evaluate("UI.go('notifs')")
            await pa.wait_for_selector("#clr-act-btn", timeout=6000)
            await pa.click("#clr-act-btn")
            await pa.wait_for_selector('.sheetwrap button:has-text("Clear / Reset")', timeout=5000)
            await pa.click('.sheetwrap button:has-text("Clear / Reset")')
            await pa.wait_for_timeout(300)
            nt_txt = await pa.inner_text("#content")
            check("7. Recent Activity Clear / Reset wiped activity list cleanly", "No Notifications Yet" in nt_txt, nt_txt[:120])

            # Mobile viewport sanity screenshot (proves narrow Android layout still crisp with bottom nav!)
            await pa.set_viewport_size({"width": 412, "height": 840})
            await pa.evaluate("UI.tab('home')")
            await pa.wait_for_timeout(300)
            mob_nav = await pa.evaluate("getComputedStyle(document.querySelector('.sidebar')).display === 'none' && getComputedStyle(document.querySelector('.nav')).display !== 'none'")
            check("15b. Mobile narrow viewport hides desktop sidebar & shows bottom nav", mob_nav)
            await pa.screenshot(path=os.path.join(OUT, "06-mobile-home.png"))

            check("0. Zero uncaught JS pageerrors", len(errors) == 0, errors)
    finally:
        try: os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
        except Exception: pass
        srv.shutdown()
        el_log.close()
        shutil.rmtree(tmp, ignore_errors=True)

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"\n=== E2E v1.2.0 SUMMARY: {passed}/{len(results)} PASSED ===")
    json.dump({"passed": passed, "total": len(results), "results": results, "errors": errors}, open(os.path.join(OUT, "result.json"), "w"), indent=2)
    sys.exit(0 if passed == len(results) else 1)

if __name__ == "__main__":
    asyncio.run(run())
