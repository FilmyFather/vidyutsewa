/* VidyutSewa By Yuvraj - ONE shared release source for Android and Windows.
   Edit this file for every update: add the new version at the TOP of VS_CHANGELOG and change VS_RELEASE.version.
   CHANGELOG.md and the GitHub release notes are generated from it: node tools/gen-changelog.js */
(function () {
  window.VS_RELEASE = {
    version: '1.2.4',
    graceDays: 15, // used only if the update manifest has no valid graceDays
    manifestUrl: 'https://raw.githubusercontent.com/FilmyFather/vidyutsewa/main/update/latest.json'
  };
  window.VS_CHANGELOG = [
  {
    "v": "1.2.4",
    "date": "2026-12-08",
    "items": [
      "Official Receipts Saved Two Ways After Paying On The Official Page In The App: The Receipt Page Printed To PDF And The View Receipt PDF, In Old And New Applications Both",
      "Payment Receipt History By Consumer Number: The Last Six Months With Bill Amount, Paid Amount And Paid Date From The Official Site",
      "Official Pages Now Open In English Instead Of Marathi",
      "Fixed Light Bill Payment QR Not Loading In The App; The Official Page Inside Still Asks For Its Captcha Before It Shows The QR",
      "Mobile Number And Email Update Now In Guest Services: Opens The Official MSEDCL Consumer Contact Page, No Login Needed",
      "Bill And Receipt History Now Work Even When The Phone DNS Fails: The App Falls Back To DNS-Over-HTTPS For The Official Host",
      "Add Old Application Is Now Always Visible: In The Applications Screen And On Desktop Too",
      "Official Pages Like Bill Payment And Contact Update Now Open At Phone Size Instead Of A Tiny Desktop Page",
      "Pay In Your UPI App For Bill And Security Deposit: Copy The Consumer Number, Pay In Your UPI App With No Captcha, Then Check The Payment In The App. The Official Receipt PDF Comes From The Official Page Only",
      "Payment Receipt History Now Shows The Six Months The Official Site Has, With The Paid Amount And Paid Date For Each Month"
    ]
  },
  {
    "v": "1.2.3",
    "date": "2026-12-08",
    "items": [
      "Fixed 1.2.2: Old App-Made Receipt Pictures And Summary Buttons Are Removed, Only The Official Receipt PDF Is Shown",
      "Old Saved Receipts Are Cleaned On Start And The Official Receipt Is Fetched Again Automatically",
      "Re-Upload Failure Now Shows What The Official Page Said And The File Size, To Find The Exact Reason"
    ]
  },
  {
    "v": "1.2.2",
    "date": "2026-12-08",
    "items": [
      "Telegram OTP Login And Sync Screen: Sign In With Your Number, Get The OTP On Telegram And Sync Applications Across Devices",
      "Bill History And Payment Receipt History Now In The Three-Line Menu, Bill Screen Stays Simple",
      "Name Correction Re-Upload Now Picks The PAN Card Option Automatically And Shows Uploaded And Confirmed Only After The Official Page Count Goes Up",
      "Official Receipts Only: The App No Longer Draws Its Own Receipt, And Shows Official Receipt Not Available Yet With A Retry Button If The PDF Is Missing",
      "Mobile Number And Email Update Removed From The App Menu",
      "Corrected The 1.2.1 Notes: The Number Update And Telegram Login Screens Were Not Part Of That Release"
    ]
  },
  {
    "v": "1.2.1",
    "date": "2026-12-08",
    "items": [
      "Fixed Document Upload: Document Types Are Selected Before Files, So Auto Re-Upload After Rejection Works",
      "Pay Name-Change Processing Fee By UPI QR Inside The App",
      "Receipts Saved As Both Transaction Summary Image And Official Receipt PDF",
      "Bill Payment QR Flow: Type The Captcha In The App And The UPI QR Loads Automatically, For Energy Bill And Security Deposit Both",
      "Pay Fee Card Shows The Actual Official Demand Amount"
    ]
  },
  {
    "v": "1.2.0",
    "date": "2026-12-05",
    "items": [
      "Clean New Application Screen With Five Services: Change Of Name, Correction Of Address, Change Load Or Demand, New Connection Request And PD Amnesty Scheme",
      "Direct WSS Login On Name, Address And Load Services, With Guest Services Opening Without Login",
      "Auto-Login In Settings: Save Or Update MSEDCL Login Username And Password Securely On Your Device",
      "Fixed Add Consumer Button And Added Multi-Select With Select All To Remove Consumers",
      "Arrears And Security Deposit Arrears Check Before Applying For Name, Address Or Load Change",
      "Bill Section Upgrade: Twelve Months Bill History PDFs, Paid Badge With Receipt Download, Security Deposit Arrears, Registered Mobile Call Or WhatsApp PDF And Long-Press Chip Remove",
      "Official Mahavitaran QR Bill Payment Flow With Five-Minute Timer, Automatic Status Check And Receipt PDF Auto-Save",
      "Approved Applications Auto-Delete Attached PDFs, Stop Auto Re-Upload, Share A WhatsApp Acknowledgement Card And Check Current Name Or Address On The Latest Bill",
      "Popup-Safe Auto Re-Upload Fix For Rejected Applications And Clear Or Reset Button For Recent Activity",
      "Full-Screen Windows Desktop UI With Left Sidebar Navigation And Password Keyboard Input Fix"
    ]
  },
  {
    "v": "1.1.4",
    "date": "2026-11-07",
    "items": [
      "Submit Fix: The App Now Knows When The Official Site Accepted The Application And Shows An Application Submitted Screen",
      "Application Number Is Shown Big, With Copy And Open Official Page Buttons",
      "Submit Can Not Be Tapped Twice: After The First Submit The Button Is Locked To Avoid A Duplicate Application",
      "Result Unclear Screen: If The Site Shows No Number, The App Says Check Your SMS Instead Of Showing The Old Form Again",
      "Before Submit The App Checks The Official Page: Declaration Ticked, Place And OTP Filled",
      "New I Agree To The Terms And Conditions Box On The Last Screen",
      "Name Does Not Match Aadhaar Now Shows A Clear Message And Takes You Back To Edit The Name",
      "Login OTP Screen Shows Which Mobile Or Email The OTP Was Sent To"
    ]
  },
  {
    "v": "1.1.3",
    "date": "2026-11-06",
    "items": [
      "Windows Setup Installer: Installs Like A Normal App, With Desktop And Start Menu Shortcuts",
      "What's New Screen With The Full Version History (Settings, About)",
      "What's New Opens By Itself Once After Every Update",
      "New Version Available Pop-Up With Update Now And Later Buttons",
      "A Version Stops Working 15 Days After A New Update Is Released, Until You Update",
      "The Update Check Sends Nothing About You And Never Blocks If You Are Offline"
    ]
  },
  {
    "v": "1.1.2",
    "date": "2026-11-05",
    "items": [
      "Aadhaar Step Fixed: The Number Is Now Typed One Digit At A Time, Like The Official Site Expects",
      "Aadhaar Linked Mobile Is Fetched From The Official Site; Correct Generate OTP And Verify OTP Buttons",
      "The Official Site's OTP Pop-Up Text (Which Email Or Mobile Got The OTP) Is Shown In The App",
      "M/S: One Single Name Line, Counted Together With M/S In The 50 Character Limit",
      "All Names Are Typed In Capital Letters",
      "Consumer List Shows Names With A Search Box (Name Or Number)",
      "Diagnostics And Copy Button On Every Step"
    ]
  },
  {
    "v": "1.1.1",
    "date": "2026-11-05",
    "items": [
      "Login Fix: The App Now Presses The Real Generate OTP Button Of The Official Site",
      "Waits For The Official Page To Answer And Keeps The Captcha Unless The Site Rejects It",
      "Better Diagnostics With Page Title, Address And Error Text"
    ]
  },
  {
    "v": "1.1.0",
    "date": "2026-11-05",
    "items": [
      "First Native Change Of Name Flow: Login, Consumer, Details, Aadhaar, OTP And Submit Inside The App",
      "Live Name Length Counter Out Of 50",
      "Documents Upload From The App; Payment On The Official Page Inside The App",
      "Receipt Is Saved As Image And PDF With A WhatsApp Share",
      "Windows App Runs The Same Flow In A Hidden Window"
    ]
  },
  {
    "v": "1.0.1",
    "date": "2026-11-04",
    "items": [
      "Files Up To 1 MB Are Not Compressed; Bigger Files Are Gently Compressed Under 1 MB",
      "Clean Upload File Names",
      "New Spelling Correction Mode With A Single PDF",
      "Install Fix: Signed For Android 5.0 And Newer"
    ]
  },
  {
    "v": "1.0.0",
    "date": "2026-11-03",
    "items": [
      "First Release: Track Name Change Applications, Bills And Documents On Android And Windows",
      "Four Themes: Royal Electric, Emerald Luxe, Sunset Power And Purple Aurora, Each In Dark And Light",
      "Hindi And Marathi Language Support; Nothing Is Collected, Everything Stays On Your Device"
    ]
  }
];
})();
