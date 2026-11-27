/**
 * PRINTZONE TAX INVOICE GENERATOR
 * Core Application Engine - LocalStorage, Live Calculations, Indian Words Converter, Print Engine
 */

(function () {
  'use strict';

  // --- Constants & Storage Keys ---
  const STORAGE_KEY_INVOICES = 'pz_invoice_history_v1';
  const STORAGE_KEY_LAST_INV_NO = 'pz_last_invoice_number';
  const STORAGE_KEY_CUSTOMERS = 'pz_customer_directory_v1';
  const STORAGE_KEY_SETTINGS = 'pz_app_settings_v1';

  // 8 rows allows ample table lines while giving generous vertical clearance for physical signatures
  const MIN_TABLE_ROWS = 8;

  // --- State ---
  let state = {
    invoiceHistory: [],
    customerDirectory: [],
    settings: {
      paperSize: 'a4',
      theme: 'theme-red',
      defaultSgst: 2.5,
      defaultCgst: 2.5,
      defaultPaymentDays: 30
    },
    currentItems: [],
    isManualWordsOverride: false
  };

  // --- DOM Elements ---
  const elements = {
    // Toolbar
    btnLoadSample: document.getElementById('btnLoadSample'),
    btnNewInvoice: document.getElementById('btnNewInvoice'),
    btnSaveInvoice: document.getElementById('btnSaveInvoice'),
    btnSaveAndNext: document.getElementById('btnSaveAndNext'),
    btnHistory: document.getElementById('btnHistory'),
    btnPrint: document.getElementById('btnPrint'),
    paperSizeSelect: document.getElementById('paperSizeSelect'),
    themeSelect: document.getElementById('themeSelect'),
    historyCountBadge: document.getElementById('historyCountBadge'),

    // Invoice Container
    invoiceSheet: document.getElementById('invoiceSheet'),

    // Meta Fields
    sellerGstin: document.getElementById('sellerGstin'),
    customerName: document.getElementById('customerName'),
    customerAddress: document.getElementById('customerAddress'),
    customerCity: document.getElementById('customerCity'),
    customerGstin: document.getElementById('customerGstin'),
    customerList: document.getElementById('customerList'),
    invoiceNumber: document.getElementById('invoiceNumber'),
    invoiceDate: document.getElementById('invoiceDate'),
    dcNumber: document.getElementById('dcNumber'),
    refNumber: document.getElementById('refNumber'),
    stateCode1: document.getElementById('stateCode1'),
    stateCode2: document.getElementById('stateCode2'),

    // Line Items Table
    itemsTableBody: document.getElementById('itemsTableBody'),
    fillerRowsBody: document.getElementById('fillerRowsBody'),
    btnAddRow: document.getElementById('btnAddRow'),

    // Summary & Bottom
    paymentDays: document.getElementById('paymentDays'),
    amountInWords: document.getElementById('amountInWords'),
    subTotalRs: document.getElementById('subTotalRs'),
    subTotalPs: document.getElementById('subTotalPs'),
    sgstPercent: document.getElementById('sgstPercent'),
    sgstAmountRs: document.getElementById('sgstAmountRs'),
    sgstAmountPs: document.getElementById('sgstAmountPs'),
    cgstPercent: document.getElementById('cgstPercent'),
    cgstAmountRs: document.getElementById('cgstAmountRs'),
    cgstAmountPs: document.getElementById('cgstAmountPs'),
    roundOffRs: document.getElementById('roundOffRs'),
    roundOffPs: document.getElementById('roundOffPs'),
    grandTotalRs: document.getElementById('grandTotalRs'),
    grandTotalPs: document.getElementById('grandTotalPs'),

    // History Drawer
    historyDrawer: document.getElementById('historyDrawer'),
    btnCloseDrawer: document.getElementById('btnCloseDrawer'),
    historyListContainer: document.getElementById('historyListContainer'),
    historySearchInput: document.getElementById('historySearchInput'),
    btnExportJson: document.getElementById('btnExportJson'),
    importJsonFile: document.getElementById('importJsonFile'),

    // Toast
    toastContainer: document.getElementById('toastContainer')
  };

  // ==========================================================================
  // INITIALIZATION
  // ==========================================================================
  function init() {
    loadStoredData();
    applySettings();
    populateCustomerDatalist();
    updateHistoryBadge();

    // Attach Event Listeners
    setupEventListeners();

    // If URL has ?sample=1, load sample bill #62
    if (window.location.search.includes('sample')) {
      loadSampleInvoice();
    } else if (state.currentItems.length === 0) {
      // If starting fresh, set default invoice #63 and today's date
      resetToNewInvoice(false);
    }
  }

  function loadStoredData() {
    try {
      const storedInvoices = localStorage.getItem(STORAGE_KEY_INVOICES);
      if (storedInvoices) state.invoiceHistory = JSON.parse(storedInvoices);

      const storedCustomers = localStorage.getItem(STORAGE_KEY_CUSTOMERS);
      if (storedCustomers) state.customerDirectory = JSON.parse(storedCustomers);

      const storedSettings = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (storedSettings) state.settings = { ...state.settings, ...JSON.parse(storedSettings) };
    } catch (err) {
      console.error('Error loading localStorage data:', err);
      showToast('Could not load some local data', 'error');
    }
  }

  function saveStoredData() {
    try {
      localStorage.setItem(STORAGE_KEY_INVOICES, JSON.stringify(state.invoiceHistory));
      localStorage.setItem(STORAGE_KEY_CUSTOMERS, JSON.stringify(state.customerDirectory));
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(state.settings));
      updateHistoryBadge();
    } catch (err) {
      console.error('Error saving to localStorage:', err);
      showToast('Local storage save failed', 'error');
    }
  }

  function applySettings() {
    if (elements.paperSizeSelect) {
      elements.paperSizeSelect.value = state.settings.paperSize || 'a4';
      setPaperSize(state.settings.paperSize || 'a4');
    }

    if (elements.themeSelect) {
      elements.themeSelect.value = state.settings.theme || 'theme-red';
      setTheme(state.settings.theme || 'theme-red');
    }

    if (elements.sgstPercent) elements.sgstPercent.value = state.settings.defaultSgst ?? 2.5;
    if (elements.cgstPercent) elements.cgstPercent.value = state.settings.defaultCgst ?? 2.5;
    if (elements.paymentDays) elements.paymentDays.value = state.settings.defaultPaymentDays ?? 30;
  }

  // ==========================================================================
  // DATE & NUMBER HELPERS
  // ==========================================================================
  function getFormattedDate(d = new Date()) {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const yearShort = String(d.getFullYear()).slice(-2);
    return `${day}.${month}.${yearShort}`;
  }

  function splitRsPs(num) {
    if (num === '' || num === null || num === undefined || isNaN(num)) {
      return { rs: '', ps: '' };
    }
    const val = Number(num);
    const fixed = Math.abs(val).toFixed(2);
    const parts = fixed.split('.');
    const rs = parts[0];
    const ps = parts[1] || '00';
    return { rs, ps };
  }

  // ==========================================================================
  // INDIAN NUMBER TO WORDS CONVERTER
  // ==========================================================================
  function numberToIndianWords(num) {
    const amount = Number(num);
    if (isNaN(amount) || amount === 0) return 'Zero only';

    const units = [
      '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
      'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
      'Seventeen', 'Eighteen', 'Nineteen'
    ];

    const tens = [
      '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
    ];

    function convertTwoDigits(n) {
      if (n < 20) return units[n];
      const t = Math.floor(n / 10);
      const u = n % 10;
      return tens[t] + (u ? ' ' + units[u] : '');
    }

    function convertThreeDigits(n) {
      let str = '';
      const h = Math.floor(n / 100);
      const rem = n % 100;
      if (h > 0) {
        str += units[h] + ' Hundred';
        if (rem > 0) str += ' and ';
      }
      if (rem > 0) {
        str += convertTwoDigits(rem);
      }
      return str.trim();
    }

    const wholePart = Math.floor(Math.abs(amount));
    const paisePart = Math.round((Math.abs(amount) - wholePart) * 100);

    let words = '';

    if (wholePart === 0) {
      if (paisePart > 0) {
        return convertTwoDigits(paisePart) + ' Paise only';
      }
      return 'Zero only';
    }

    const crore = Math.floor(wholePart / 10000000);
    let rem = wholePart % 10000000;

    const lakh = Math.floor(rem / 100000);
    rem = rem % 100000;

    const thousand = Math.floor(rem / 1000);
    rem = rem % 1000;

    const hundredAndBelow = rem;

    let parts = [];

    if (crore > 0) {
      parts.push(convertThreeDigits(crore) + ' Crore');
    }
    if (lakh > 0) {
      parts.push(convertTwoDigits(lakh) + ' Lakh');
    }
    if (thousand > 0) {
      parts.push(convertTwoDigits(thousand) + ' Thousand');
    }
    if (hundredAndBelow > 0) {
      parts.push(convertThreeDigits(hundredAndBelow));
    }

    words = parts.join(' ');

    if (paisePart > 0) {
      words += ' and ' + convertTwoDigits(paisePart) + ' Paise';
    }

    words += ' only';
    return words;
  }

  // ==========================================================================
  // LINE ITEMS & TABLE LOGIC
  // ==========================================================================
  function createNewItem(sno = 1, particulars = '', hsn = '998822', qty = '', rate = '') {
    return {
      id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      sno: sno,
      particulars: particulars,
      hsn: hsn,
      qty: qty,
      rate: rate,
      amount: 0
    };
  }

  function renderTableRows() {
    elements.itemsTableBody.innerHTML = '';

    state.currentItems.forEach((item, index) => {
      const row = document.createElement('tr');
      row.className = 'item-data-row';
      row.dataset.id = item.id;

      const rateNum = parseFloat(item.rate);
      const hasRate = !isNaN(rateNum) && item.rate !== '';
      const rateParts = hasRate ? splitRsPs(rateNum) : { rs: '', ps: '' };

      const qtyNum = parseFloat(item.qty);
      const hasQty = !isNaN(qtyNum) && item.qty !== '';

      const hasAmount = hasRate && hasQty;
      const amountVal = hasAmount ? qtyNum * rateNum : 0;
      item.amount = amountVal;
      const amountParts = hasAmount ? splitRsPs(amountVal) : { rs: '', ps: '' };

      row.innerHTML = `
        <td class="cell-sno">${index + 1}</td>
        <td class="cell-particulars">
          <textarea class="particulars-textarea" rows="2" placeholder="Item description / Style No. / Fabric" spellcheck="false">${escapeHtml(item.particulars)}</textarea>
        </td>
        <td class="cell-hsn">
          <input type="text" class="table-input text-center input-hsn" value="${escapeHtml(item.hsn)}" placeholder="">
        </td>
        <td class="cell-qty">
          <input type="number" class="table-input text-center input-qty" value="${item.qty !== '' ? item.qty : ''}" step="any" placeholder="" min="0">
        </td>
        <td class="cell-rs">
          <input type="number" class="table-input text-right input-rate no-print-rate" value="${item.rate !== '' ? item.rate : ''}" step="any" placeholder="" min="0">
          <span class="print-val print-rate-rs">${rateParts.rs}</span>
        </td>
        <td class="cell-ps row-rate-ps">${rateParts.ps}</td>
        <td class="cell-rs row-amount-rs">${amountParts.rs}</td>
        <td class="cell-ps row-amount-ps">${amountParts.ps}</td>
        <td class="cell-action no-print">
          <button type="button" class="btn-del-row" title="Remove row" data-id="${item.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </td>
      `;

      elements.itemsTableBody.appendChild(row);
    });

    renderFillerRows();
    recalculateTotals();
  }

  // Maintains realistic paper bill page height with empty ruled rows
  function renderFillerRows() {
    elements.fillerRowsBody.innerHTML = '';
    const activeCount = state.currentItems.length;
    const fillerNeeded = Math.max(0, MIN_TABLE_ROWS - activeCount);

    for (let i = 0; i < fillerNeeded; i++) {
      const tr = document.createElement('tr');
      tr.className = 'filler-row';
      tr.innerHTML = `
        <td class="col-sno">&nbsp;</td>
        <td class="col-particulars"></td>
        <td class="col-hsn"></td>
        <td class="col-qty"></td>
        <td class="sub-col rs-col"></td>
        <td class="sub-col ps-col"></td>
        <td class="sub-col rs-col"></td>
        <td class="sub-col ps-col"></td>
        <td class="col-action no-print"></td>
      `;
      elements.fillerRowsBody.appendChild(tr);
    }
  }

  function addItemRow(particulars = '', hsn = '998822', qty = '', rate = '') {
    const nextSno = state.currentItems.length + 1;
    const item = createNewItem(nextSno, particulars, hsn, qty, rate);
    state.currentItems.push(item);
    renderTableRows();

    setTimeout(() => {
      const lastRow = elements.itemsTableBody.lastElementChild;
      if (lastRow) {
        const textarea = lastRow.querySelector('.particulars-textarea');
        if (textarea) textarea.focus();
      }
    }, 50);
  }

  function removeItemRow(id) {
    if (state.currentItems.length <= 1) {
      showToast('Invoice must have at least 1 item row', 'info');
      const first = state.currentItems[0];
      first.particulars = '';
      first.qty = '';
      first.rate = '';
      renderTableRows();
      return;
    }
    state.currentItems = state.currentItems.filter(item => item.id !== id);
    renderTableRows();
  }

  // ==========================================================================
  // REAL-TIME MATH & TAX CALCULATIONS
  // ==========================================================================
  function recalculateTotals() {
    let subtotal = 0;
    let hasAnyLineAmount = false;

    // Read values from table body inputs and sync state
    const rows = elements.itemsTableBody.querySelectorAll('.item-data-row');
    rows.forEach((row, index) => {
      const id = row.dataset.id;
      const item = state.currentItems.find(it => it.id === id);
      if (!item) return;

      const pText = row.querySelector('.particulars-textarea').value;
      const hsnText = row.querySelector('.input-hsn').value;
      const qtyVal = parseFloat(row.querySelector('.input-qty').value);
      const rateVal = parseFloat(row.querySelector('.input-rate').value);

      item.sno = index + 1;
      item.particulars = pText;
      item.hsn = hsnText;
      item.qty = isNaN(qtyVal) ? '' : qtyVal;
      item.rate = isNaN(rateVal) ? '' : rateVal;

      const hasValidQty = !isNaN(qtyVal);
      const hasValidRate = !isNaN(rateVal);

      let lineTotal = 0;
      if (hasValidQty && hasValidRate) {
        lineTotal = qtyVal * rateVal;
        item.amount = lineTotal;
        subtotal += lineTotal;
        hasAnyLineAmount = true;
      } else {
        item.amount = 0;
      }

      // Update line amount cells
      const rateParts = hasValidRate ? splitRsPs(rateVal) : { rs: '', ps: '' };
      const lineParts = (hasValidQty && hasValidRate) ? splitRsPs(lineTotal) : { rs: '', ps: '' };

      const printRateSpan = row.querySelector('.print-rate-rs');
      if (printRateSpan) printRateSpan.textContent = rateParts.rs;

      row.querySelector('.row-rate-ps').textContent = rateParts.ps;
      row.querySelector('.row-amount-rs').textContent = lineParts.rs;
      row.querySelector('.row-amount-ps').textContent = lineParts.ps;
    });

    // Subtotal & taxes
    if (hasAnyLineAmount && subtotal > 0) {
      const subtotalParts = splitRsPs(subtotal);
      elements.subTotalRs.textContent = subtotalParts.rs;
      elements.subTotalPs.textContent = subtotalParts.ps;

      // SGST & CGST
      const sgstPct = parseFloat(elements.sgstPercent.value) || 0;
      const cgstPct = parseFloat(elements.cgstPercent.value) || 0;

      const sgstAmount = Number(((subtotal * sgstPct) / 100).toFixed(2));
      const cgstAmount = Number(((subtotal * cgstPct) / 100).toFixed(2));

      const sgstParts = splitRsPs(sgstAmount);
      elements.sgstAmountRs.textContent = sgstParts.rs;
      elements.sgstAmountPs.textContent = sgstParts.ps;

      const cgstParts = splitRsPs(cgstAmount);
      elements.cgstAmountRs.textContent = cgstParts.rs;
      elements.cgstAmountPs.textContent = cgstParts.ps;

      // Pre-round total
      const totalBeforeRound = subtotal + sgstAmount + cgstAmount;
      const grandTotal = Math.round(totalBeforeRound);
      const roundOffDiff = Number((grandTotal - totalBeforeRound).toFixed(2));

      // Round Off display
      if (Math.abs(roundOffDiff) < 0.001) {
        elements.roundOffRs.textContent = '-';
        elements.roundOffPs.textContent = '';
      } else {
        const roParts = splitRsPs(Math.abs(roundOffDiff));
        const wholePart = Math.floor(Math.abs(roundOffDiff));
        if (wholePart === 0) {
          elements.roundOffRs.textContent = roundOffDiff < 0 ? '(-)' : '(+)';
        } else {
          elements.roundOffRs.textContent = (roundOffDiff < 0 ? '-' : '+') + wholePart;
        }
        elements.roundOffPs.textContent = roParts.ps;
      }

      // Grand Total
      const grandParts = splitRsPs(grandTotal);
      elements.grandTotalRs.textContent = grandParts.rs;
      elements.grandTotalPs.textContent = grandParts.ps;

      // Auto-generate words if user hasn't explicitly overridden
      if (!state.isManualWordsOverride) {
        elements.amountInWords.value = numberToIndianWords(grandTotal);
      }
    } else {
      elements.subTotalRs.textContent = '0';
      elements.subTotalPs.textContent = '00';
      elements.sgstAmountRs.textContent = '0';
      elements.sgstAmountPs.textContent = '00';
      elements.cgstAmountRs.textContent = '0';
      elements.cgstAmountPs.textContent = '00';
      elements.roundOffRs.textContent = '-';
      elements.roundOffPs.textContent = '';
      elements.grandTotalRs.textContent = '0';
      elements.grandTotalPs.textContent = '00';
      if (!state.isManualWordsOverride) {
        elements.amountInWords.value = 'Zero only';
      }
    }
  }

  // ==========================================================================
  // INVOICE STATE ACTIONS (New, Save, Save & Next, Load Sample)
  // ==========================================================================
  function resetToNewInvoice(incrementNumber = true) {
    if (incrementNumber) {
      const currentNo = parseInt(elements.invoiceNumber.value, 10);
      const nextNo = !isNaN(currentNo) ? currentNo + 1 : getStoredNextInvoiceNumber();
      elements.invoiceNumber.value = nextNo;
      localStorage.setItem(STORAGE_KEY_LAST_INV_NO, nextNo.toString());
    } else {
      const lastNo = getStoredNextInvoiceNumber();
      elements.invoiceNumber.value = lastNo;
    }

    elements.invoiceDate.value = getFormattedDate();
    elements.customerName.value = '';
    elements.customerAddress.value = '';
    elements.customerCity.value = '';
    elements.customerGstin.value = '';
    elements.dcNumber.value = '';
    elements.refNumber.value = '';
    elements.stateCode1.value = '3';
    elements.stateCode2.value = '3';
    elements.paymentDays.value = state.settings.defaultPaymentDays || 30;
    elements.sgstPercent.value = state.settings.defaultSgst ?? 2.5;
    elements.cgstPercent.value = state.settings.defaultCgst ?? 2.5;

    state.isManualWordsOverride = false;
    state.currentItems = [createNewItem(1, '', '998822', '', '')];
    renderTableRows();

    showToast(`Started New Invoice #${elements.invoiceNumber.value}`, 'info');
  }

  function getStoredNextInvoiceNumber() {
    const last = localStorage.getItem(STORAGE_KEY_LAST_INV_NO);
    if (last && !isNaN(parseInt(last, 10))) {
      return parseInt(last, 10);
    }
    return 63;
  }

  function saveCurrentInvoice(silent = false) {
    const invNo = elements.invoiceNumber.value.trim();
    if (!invNo) {
      showToast('Please enter an Invoice Number', 'error');
      elements.invoiceNumber.focus();
      return false;
    }

    recalculateTotals();

    const invoiceData = {
      id: 'inv_' + Date.now(),
      invoiceNumber: invNo,
      date: elements.invoiceDate.value.trim() || getFormattedDate(),
      sellerGstin: elements.sellerGstin.value.trim(),
      customer: {
        name: elements.customerName.value.trim(),
        address: elements.customerAddress.value.trim(),
        city: elements.customerCity.value.trim(),
        gstin: elements.customerGstin.value.trim()
      },
      dcNumber: elements.dcNumber.value.trim(),
      refNumber: elements.refNumber.value.trim(),
      stateCode: (elements.stateCode1.value + elements.stateCode2.value).trim(),
      paymentDays: elements.paymentDays.value,
      items: state.currentItems.map(it => ({ ...it })),
      taxes: {
        sgstPercent: parseFloat(elements.sgstPercent.value) || 0,
        cgstPercent: parseFloat(elements.cgstPercent.value) || 0
      },
      totals: {
        subTotal: parseFloat(elements.subTotalRs.textContent + '.' + elements.subTotalPs.textContent) || 0,
        grandTotal: parseFloat(elements.grandTotalRs.textContent + '.' + elements.grandTotalPs.textContent) || 0,
        amountInWords: elements.amountInWords.value.trim()
      },
      updatedAt: new Date().toISOString()
    };

    const existingIndex = state.invoiceHistory.findIndex(inv => inv.invoiceNumber === invNo);
    if (existingIndex >= 0) {
      state.invoiceHistory[existingIndex] = invoiceData;
    } else {
      state.invoiceHistory.unshift(invoiceData);
    }

    if (invoiceData.customer.name) {
      upsertCustomer(invoiceData.customer);
    }

    const numInt = parseInt(invNo, 10);
    if (!isNaN(numInt)) {
      localStorage.setItem(STORAGE_KEY_LAST_INV_NO, numInt.toString());
    }

    saveStoredData();

    if (!silent) {
      showToast(`Invoice #${invNo} saved successfully`, 'success');
    }
    return true;
  }

  function handleSaveAndNext() {
    if (saveCurrentInvoice(true)) {
      showToast(`Bill #${elements.invoiceNumber.value} saved. Opening next bill...`, 'success');
      resetToNewInvoice(true);
    }
  }

  // ==========================================================================
  // SAMPLE BILL LOADER (BILL #62 MATCHING USER'S PHOTO EXACTLY)
  // ==========================================================================
  function loadSampleInvoice() {
    elements.invoiceNumber.value = '62';
    elements.invoiceDate.value = '20.11.26';
    elements.sellerGstin.value = '33DGZPS0613R1ZM';
    elements.customerName.value = 'Gus Clothing Pvt Ltd';
    elements.customerAddress.value = 'Printing Division';
    elements.customerCity.value = 'Tirupur';
    elements.customerGstin.value = '';
    elements.dcNumber.value = '';
    elements.refNumber.value = '';
    elements.stateCode1.value = '3';
    elements.stateCode2.value = '3';
    elements.paymentDays.value = 30;
    elements.sgstPercent.value = 2.5;
    elements.cgstPercent.value = 2.5;

    state.currentItems = [
      createNewItem(1, 'CC 10974\nPant - Black', '998822', 260, 6.00)
    ];

    state.isManualWordsOverride = false;
    renderTableRows();

    showToast('Loaded sample bill #62 from physical photo', 'success');
  }

  // ==========================================================================
  // CUSTOMER AUTOCOMPLETE DIRECTORY
  // ==========================================================================
  function upsertCustomer(cust) {
    if (!cust.name) return;
    const cleanName = cust.name.trim();
    const existing = state.customerDirectory.find(
      c => c.name.toLowerCase() === cleanName.toLowerCase()
    );

    if (existing) {
      existing.address = cust.address || existing.address;
      existing.city = cust.city || existing.city;
      existing.gstin = cust.gstin || existing.gstin;
    } else {
      state.customerDirectory.push({
        name: cleanName,
        address: cust.address || '',
        city: cust.city || '',
        gstin: cust.gstin || ''
      });
    }

    populateCustomerDatalist();
  }

  function populateCustomerDatalist() {
    elements.customerList.innerHTML = '';
    state.customerDirectory.forEach(cust => {
      const option = document.createElement('option');
      option.value = cust.name;
      elements.customerList.appendChild(option);
    });
  }

  function handleCustomerSelect(name) {
    const cust = state.customerDirectory.find(
      c => c.name.toLowerCase() === name.trim().toLowerCase()
    );
    if (cust) {
      if (cust.address && !elements.customerAddress.value) elements.customerAddress.value = cust.address;
      if (cust.city && !elements.customerCity.value) elements.customerCity.value = cust.city;
      if (cust.gstin && !elements.customerGstin.value) elements.customerGstin.value = cust.gstin;
      showToast(`Auto-filled details for ${cust.name}`, 'info');
    }
  }

  // ==========================================================================
  // INVOICE HISTORY DRAWER & BACKUP EXPORT/IMPORT
  // ==========================================================================
  function toggleDrawer(open) {
    if (open) {
      renderHistoryList();
      elements.historyDrawer.classList.add('open');
      elements.historyDrawer.setAttribute('aria-hidden', 'false');
      elements.historySearchInput.focus();
    } else {
      elements.historyDrawer.classList.remove('open');
      elements.historyDrawer.setAttribute('aria-hidden', 'true');
    }
  }

  function renderHistoryList(query = '') {
    const list = elements.historyListContainer;
    list.innerHTML = '';

    const cleanQuery = query.toLowerCase().trim();
    const filtered = state.invoiceHistory.filter(inv => {
      if (!cleanQuery) return true;
      const noMatch = inv.invoiceNumber.toLowerCase().includes(cleanQuery);
      const clientMatch = inv.customer?.name?.toLowerCase().includes(cleanQuery);
      const dateMatch = inv.date?.toLowerCase().includes(cleanQuery);
      return noMatch || clientMatch || dateMatch;
    });

    if (filtered.length === 0) {
      list.innerHTML = `<div class="empty-history">${query ? 'No matching invoices found.' : 'No saved invoices yet.'}</div>`;
      return;
    }

    filtered.forEach(inv => {
      const card = document.createElement('div');
      card.className = 'history-card';
      const clientName = inv.customer?.name || 'Walk-in / Cash';
      const totalStr = inv.totals?.grandTotal ? `₹ ${inv.totals.grandTotal.toFixed(2)}` : '₹ 0.00';
      const itemCount = inv.items?.length || 0;

      card.innerHTML = `
        <div class="history-card-header">
          <span class="history-inv-no">Bill #${escapeHtml(inv.invoiceNumber)}</span>
          <span class="history-date">${escapeHtml(inv.date || '')}</span>
        </div>
        <div class="history-client">${escapeHtml(clientName)}</div>
        <div class="history-items-summary">${itemCount} item${itemCount === 1 ? '' : 's'}</div>
        <div class="history-card-footer">
          <span class="history-total">${totalStr}</span>
          <div class="history-actions">
            <button type="button" class="btn btn-xs btn-outline btn-history-load" data-id="${inv.id}">Open</button>
            <button type="button" class="btn btn-xs btn-outline btn-history-clone" data-id="${inv.id}" title="Clone with next Invoice No.">Clone</button>
            <button type="button" class="btn btn-xs btn-del-row btn-history-del" data-id="${inv.id}" title="Delete">✕</button>
          </div>
        </div>
      `;

      list.appendChild(card);
    });
  }

  function loadInvoiceFromHistory(id) {
    const inv = state.invoiceHistory.find(i => i.id === id);
    if (!inv) return;

    elements.invoiceNumber.value = inv.invoiceNumber || '';
    elements.invoiceDate.value = inv.date || getFormattedDate();
    elements.sellerGstin.value = inv.sellerGstin || '33DGZPS0613R1ZM';
    elements.customerName.value = inv.customer?.name || '';
    elements.customerAddress.value = inv.customer?.address || '';
    elements.customerCity.value = inv.customer?.city || '';
    elements.customerGstin.value = inv.customer?.gstin || '';
    elements.dcNumber.value = inv.dcNumber || '';
    elements.refNumber.value = inv.refNumber || '';

    const sc = inv.stateCode || '33';
    elements.stateCode1.value = sc[0] || '3';
    elements.stateCode2.value = sc[1] || '3';

    elements.paymentDays.value = inv.paymentDays || 30;
    elements.sgstPercent.value = inv.taxes?.sgstPercent ?? 2.5;
    elements.cgstPercent.value = inv.taxes?.cgstPercent ?? 2.5;

    state.currentItems = (inv.items && inv.items.length > 0)
      ? inv.items.map(it => ({ ...it, id: 'item_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5) }))
      : [createNewItem(1, '', '998822', '', '')];

    state.isManualWordsOverride = false;
    renderTableRows();

    toggleDrawer(false);
    showToast(`Loaded Bill #${inv.invoiceNumber}`, 'info');
  }

  function cloneInvoiceFromHistory(id) {
    const inv = state.invoiceHistory.find(i => i.id === id);
    if (!inv) return;

    loadInvoiceFromHistory(id);
    const nextNo = getStoredNextInvoiceNumber() + 1;
    elements.invoiceNumber.value = nextNo;
    elements.invoiceDate.value = getFormattedDate();
    localStorage.setItem(STORAGE_KEY_LAST_INV_NO, nextNo.toString());

    showToast(`Cloned Bill #${inv.invoiceNumber} into New Bill #${nextNo}`, 'success');
  }

  function deleteInvoiceFromHistory(id) {
    const inv = state.invoiceHistory.find(i => i.id === id);
    if (!inv) return;

    if (confirm(`Are you sure you want to delete Invoice #${inv.invoiceNumber}?`)) {
      state.invoiceHistory = state.invoiceHistory.filter(i => i.id !== id);
      saveStoredData();
      renderHistoryList(elements.historySearchInput.value);
      showToast(`Invoice #${inv.invoiceNumber} deleted`, 'info');
    }
  }

  function updateHistoryBadge() {
    const count = state.invoiceHistory.length;
    if (elements.historyCountBadge) {
      elements.historyCountBadge.textContent = count;
    }
  }

  // --- Backup JSON Export / Import ---
  function exportBackupJson() {
    const backupData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      invoices: state.invoiceHistory,
      customers: state.customerDirectory,
      settings: state.settings,
      lastInvoiceNumber: localStorage.getItem(STORAGE_KEY_LAST_INV_NO) || '63'
    };

    const jsonStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    a.href = url;
    a.download = `printzone_invoices_backup_${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('Exported invoice backup file', 'success');
  }

  function importBackupJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const data = JSON.parse(e.target.result);
        if (!data || !Array.isArray(data.invoices)) {
          throw new Error('Invalid JSON structure: missing invoices array');
        }

        const count = data.invoices.length;
        state.invoiceHistory = data.invoices;
        if (Array.isArray(data.customers)) {
          state.customerDirectory = data.customers;
          populateCustomerDatalist();
        }
        if (data.settings) {
          state.settings = { ...state.settings, ...data.settings };
          applySettings();
        }
        if (data.lastInvoiceNumber) {
          localStorage.setItem(STORAGE_KEY_LAST_INV_NO, data.lastInvoiceNumber.toString());
        }

        saveStoredData();
        renderHistoryList();
        showToast(`Imported ${count} invoices successfully!`, 'success');
      } catch (err) {
        console.error('Import error:', err);
        showToast('Error importing backup JSON: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
  }

  // ==========================================================================
  // PAPER SIZE & THEME HANDLERS
  // ==========================================================================
  function setPaperSize(size) {
    state.settings.paperSize = size;
    elements.invoiceSheet.classList.remove('a4-page', 'a5-page');
    if (size === 'a5') {
      elements.invoiceSheet.classList.add('a5-page');
    } else {
      elements.invoiceSheet.classList.add('a4-page');
    }
    saveStoredData();
  }

  function setTheme(theme) {
    state.settings.theme = theme;
    document.body.classList.remove('theme-red', 'theme-mono');
    document.body.classList.add(theme);
    saveStoredData();
  }

  // ==========================================================================
  // TOAST NOTIFICATIONS
  // ==========================================================================
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    elements.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 250);
    }, 2800);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ==========================================================================
  // EVENT LISTENERS SETUP
  // ==========================================================================
  function setupEventListeners() {
    elements.btnLoadSample.addEventListener('click', loadSampleInvoice);
    elements.btnNewInvoice.addEventListener('click', () => resetToNewInvoice(true));
    elements.btnSaveInvoice.addEventListener('click', () => saveCurrentInvoice(false));
    elements.btnSaveAndNext.addEventListener('click', handleSaveAndNext);
    elements.btnPrint.addEventListener('click', () => {
      saveCurrentInvoice(true);
      window.print();
    });

    elements.btnHistory.addEventListener('click', () => toggleDrawer(true));
    elements.btnCloseDrawer.addEventListener('click', () => toggleDrawer(false));

    elements.paperSizeSelect.addEventListener('change', (e) => setPaperSize(e.target.value));
    elements.themeSelect.addEventListener('change', (e) => setTheme(e.target.value));

    elements.btnAddRow.addEventListener('click', () => addItemRow());

    elements.itemsTableBody.addEventListener('input', (e) => {
      if (
        e.target.classList.contains('input-qty') ||
        e.target.classList.contains('input-rate') ||
        e.target.classList.contains('particulars-textarea') ||
        e.target.classList.contains('input-hsn')
      ) {
        recalculateTotals();
      }
    });

    elements.itemsTableBody.addEventListener('click', (e) => {
      const delBtn = e.target.closest('.btn-del-row');
      if (delBtn) {
        const id = delBtn.dataset.id;
        removeItemRow(id);
      }
    });

    elements.sgstPercent.addEventListener('input', recalculateTotals);
    elements.cgstPercent.addEventListener('input', recalculateTotals);

    elements.amountInWords.addEventListener('input', () => {
      state.isManualWordsOverride = true;
    });

    elements.customerName.addEventListener('change', (e) => {
      handleCustomerSelect(e.target.value);
    });

    elements.historySearchInput.addEventListener('input', (e) => {
      renderHistoryList(e.target.value);
    });

    elements.historyListContainer.addEventListener('click', (e) => {
      const loadBtn = e.target.closest('.btn-history-load');
      if (loadBtn) {
        loadInvoiceFromHistory(loadBtn.dataset.id);
        return;
      }
      const cloneBtn = e.target.closest('.btn-history-clone');
      if (cloneBtn) {
        cloneInvoiceFromHistory(cloneBtn.dataset.id);
        return;
      }
      const delBtn = e.target.closest('.btn-history-del');
      if (delBtn) {
        deleteInvoiceFromHistory(delBtn.dataset.id);
        return;
      }
    });

    elements.btnExportJson.addEventListener('click', exportBackupJson);
    elements.importJsonFile.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importBackupJson(e.target.files[0]);
        e.target.value = '';
      }
    });

    elements.stateCode1.addEventListener('input', (e) => {
      if (e.target.value.length >= 1) elements.stateCode2.focus();
    });

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          saveCurrentInvoice(true);
          window.print();
        } else if (e.key === 's' || e.key === 'S') {
          e.preventDefault();
          saveCurrentInvoice(false);
        } else if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          resetToNewInvoice(true);
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
