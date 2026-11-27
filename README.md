# Printzone — Tax Invoice Generator Web Application

A locally hosted single-page Tax Invoice Generator engineered for **Printzone (Quality Garment Printers)**, replicating the exact layout, typography, and structure of their physical bill book for seamless digital entry, direct A4/A5 paper printing, and clean PDF generation.

---

## Features

- **Exact Bill-Book Replica:**
  - Distinctive offset red print ink styling (`#a72328`) matching the physical bill book.
  - Authentic Printzone brand logo crest, typography, and subtitle.
  - Complete static header metadata: `GSTIN : 33DGZPS0613R1ZM`, Centered `TAX INVOICE`, Cell numbers, and Tirupur address.
  - Two-column split metadata box with `To M/s.` multi-line dotted customer address and `GSTIN :`.
  - Right metadata stack: `INVOICE NO.`, `Date :`, `D.C. No.`, `No.`, and boxed `TAMIL NADU CODE : [ 3 ][ 3 ]`.
  - Precision column grid for line items: `S.No.` | `Particulars` | `HSN Code` | `Qty` | `Unit Rate (Rs. | Ps.)` | `Amount (Rs. | Ps.)`.
  - **Ruled filler rows:** Maintains fixed physical bill height with authentic horizontal lines even for 1-item invoices.
  - 3-column bottom summary:
    - Terms & conditions, payment days, declaration, and auto-generated Indian Rupee words.
    - Bank details (HDFC Bank Tirupur, A/C No: 50200082300631, IFSC: HDFC0000445).
    - Summary math: TOTAL, Add SGST %, Add CGST %, ROUND OFF, and bold INVOICE TOTAL.
  - Signature footer: `Receiver's Signature / Company Seal` | `E. & O. E.` | `For Printzone`.

- **Live Calculations & Smart Features:**
  - Real-time row amount = `Qty × Unit Rate`, formatted into `Rs.` and `Ps.` columns.
  - Live subtotal, user-configurable SGST & CGST % with live calculation.
  - Automatic Round-Off calculation to nearest whole rupee.
  - **Native Indian Numbering System to Words Converter** (Crores, Lakhs, Thousands, Hundreds, Rupees, Paise) with manual override support.
  - **Smart Invoice Auto-Incrementing:** Starting invoice number is fully editable; clicking **Save & Next (+1)** saves the current invoice and advances the invoice number.
  - **Customer Autocomplete:** Stores repeat client names, branches, and GSTINs in browser `localStorage`.
  - **Saved Invoices Drawer:** Search, reload, duplicate/clone, delete, and re-print historical invoices.
  - **JSON Backup & Restore:** 1-click export of all saved bills to JSON file and instant import.
  - **Sample Bill #62:** 1-click button to load the exact sample bill from the physical photo for instant testing.
  - **Paper & Color Switcher:** Toggle between A4 and A5 paper sizes, and switch between Authentic Red Ink and Monochrome Black.
  - **Zero Browser Chrome on Print:** `@media print` rules strictly hide all toolbars, buttons, and input borders, outputting a crisp vector invoice sheet.

---

## How to Run

### Direct Launch
Double-click `start.bat` or simply open `index.html` in any modern web browser (Google Chrome, Microsoft Edge, Brave, Firefox).
No node modules, npm install, or internet connection is required.

---

## Keyboard Shortcuts

- `Ctrl + P` (or `Cmd + P`): Save bill silently & launch system Print / Save as PDF dialog.
- `Ctrl + S`: Save current bill to localStorage history.
- `Ctrl + N`: Start a new blank invoice with next invoice number and today's date.
- `Tab`: Seamlessly move through table cells with instantaneous auto-calculation.
