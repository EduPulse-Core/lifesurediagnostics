/* LifeSure Partner PDF Studio
 * Adds a controlled intake workflow to admin.html.
 * Signed partner source is preserved unchanged. Digital-signature PDFs are never merged.
 */
(function () {
  'use strict';
  if (window.__lifeSurePartnerStudioLoaded) return;
  window.__lifeSurePartnerStudioLoaded = true;

  const $ = (s, root) => (root || document).querySelector(s);
  const MAX_BYTES = 10 * 1024 * 1024;
  const BRAND = {
    navy: PDFLib.rgb(0.035, 0.20, 0.34),
    blue: PDFLib.rgb(0.03, 0.43, 0.64),
    green: PDFLib.rgb(0.15, 0.61, 0.29),
    pale: PDFLib.rgb(0.94, 0.97, 0.98),
    muted: PDFLib.rgb(0.32, 0.40, 0.47),
    line: PDFLib.rgb(0.82, 0.88, 0.91),
    white: PDFLib.rgb(1, 1, 1)
  };

  function notify(message) {
    if (typeof window.showToast === 'function') window.showToast(message);
    else alert(message);
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]);
    });
  }
  function fmtDate(value) {
    if (!value) return 'Not provided';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString('en-IN');
  }
  function addStyles() {
    if ($('#lsPartnerStudioStyles')) return;
    const style = document.createElement('style');
    style.id = 'lsPartnerStudioStyles';
    style.textContent = [
      '.lsps-modal{position:fixed;inset:0;background:rgba(3,18,31,.72);z-index:99999;display:none;align-items:center;justify-content:center;padding:16px}',
      '.lsps-modal.open{display:flex}.lsps-card{width:min(760px,100%);max-height:92vh;overflow:auto;background:#fff;border-radius:18px;box-shadow:0 24px 80px #001b2d66}',
      '.lsps-head{padding:22px 24px;background:linear-gradient(115deg,#062f55,#0877a8);color:#fff;display:flex;justify-content:space-between;gap:16px;border-radius:18px 18px 0 0}',
      '.lsps-head h2{margin:4px 0;font:800 22px Inter,Arial}.lsps-head p{margin:5px 0 0;color:#d8edf5;font:13px Inter,Arial}',
      '.lsps-close{border:0;background:#ffffff22;color:#fff;border-radius:10px;width:38px;height:38px;font-size:23px;cursor:pointer}',
      '.lsps-body{padding:22px 24px;display:grid;grid-template-columns:1fr 1fr;gap:15px;font-family:Inter,Arial}',
      '.lsps-field{display:flex;flex-direction:column;gap:7px}.lsps-field.full{grid-column:1/-1}.lsps-field label{font-size:12px;font-weight:800;color:#183d5b}',
      '.lsps-field input,.lsps-field select{border:1px solid #cfdae2;border-radius:10px;padding:12px;font:14px Inter,Arial;color:#183044;background:#fff;min-width:0}',
      '.lsps-note{background:#eff7f3;border:1px solid #cce6d7;border-radius:12px;padding:12px;color:#254b3b;font-size:12px;line-height:1.55;grid-column:1/-1}',
      '.lsps-checks{display:grid;gap:10px;grid-column:1/-1}.lsps-check{display:flex;gap:10px;align-items:flex-start;font-size:12px;line-height:1.45;color:#334b5b}.lsps-check input{margin-top:2px}',
      '.lsps-actions{display:flex;justify-content:flex-end;gap:10px;padding:0 24px 22px}.lsps-btn{border:0;border-radius:10px;padding:12px 17px;font-weight:800;cursor:pointer}.lsps-btn.primary{background:#0877a8;color:#fff}.lsps-btn.secondary{background:#edf2f5;color:#25445a}.lsps-btn:disabled{opacity:.55;cursor:wait}',
      '.lsps-status{grid-column:1/-1;display:none;padding:12px;border-radius:10px;background:#f1f6fa;color:#173e5c;font-size:12px}.lsps-status.show{display:block}',
      '.lsps-result{display:none;grid-column:1/-1;border:1px solid #b8ddc8;background:#f1faf4;padding:14px;border-radius:12px;font-size:13px;line-height:1.6}.lsps-result.show{display:block}',
      '@media(max-width:620px){.lsps-body{grid-template-columns:1fr;padding:16px}.lsps-head{padding:18px}.lsps-actions{padding:0 16px 18px;flex-wrap:wrap}.lsps-field.full,.lsps-note,.lsps-checks,.lsps-status,.lsps-result{grid-column:1}}'
    ].join('');
    document.head.appendChild(style);
  }

  function mountModal() {
    if ($('#lsPartnerStudioModal')) return;
    const modal = document.createElement('div');
    modal.id = 'lsPartnerStudioModal';
    modal.className = 'lsps-modal';
    modal.innerHTML = [
      '<div class="lsps-card" role="dialog" aria-modal="true" aria-labelledby="lspsTitle">',
      '<div class="lsps-head"><div><div style="font-size:10px;letter-spacing:1.5px;font-weight:900;color:#9ee6c1">LIFESURE • PARTNER MODE</div><h2 id="lspsTitle">Partner PDF Report Generator</h2><p>Preserve the signed partner report and create a LifeSure patient packet.</p></div><button class="lsps-close" type="button" id="lspsClose" aria-label="Close">×</button></div>',
      '<div class="lsps-body">',
      '<div class="lsps-field full"><label for="lspsBooking">Linked patient booking *</label><select id="lspsBooking"><option value="">Choose an eligible booking</option></select></div>',
      '<div class="lsps-field"><label for="lspsPartner">Performing laboratory name *</label><input id="lspsPartner" maxlength="160" placeholder="Partner laboratory name"></div>',
      '<div class="lsps-field"><label for="lspsPartnerRef">Partner report number</label><input id="lspsPartnerRef" maxlength="100" placeholder="As printed on source report"></div>',
      '<div class="lsps-field"><label for="lspsReportDate">Partner report date</label><input id="lspsReportDate" type="date"></div>',
      '<div class="lsps-field"><label for="lspsSignatureType">Signature type *</label><select id="lspsSignatureType"><option value="scanned">Handwritten / scanned signature</option><option value="digital">Digital certificate signature</option><option value="unknown">Not sure</option></select></div>',
      '<div class="lsps-field full"><label for="lspsSourcePdf">Original signed partner PDF *</label><input id="lspsSourcePdf" type="file" accept="application/pdf,.pdf"><small style="color:#63798a">PDF only • maximum 10 MB • original source is retained byte-for-byte in private storage.</small></div>',
      '<div class="lsps-note"><b>Document integrity:</b> LifeSure creates a branded cover page with the unique verification QR. The partner PDF is stored unchanged. If the partner uses a digital certificate or the signature type is unknown, the original PDF is delivered separately and is not merged, protecting its cryptographic signature.</div>',
      '<div class="lsps-checks">',
      '<label class="lsps-check"><input id="lspsPermission" type="checkbox"><span>I confirm that written partner permission for the agreed LifeSure co-branding / patient-packet workflow is on file.</span></label>',
      '<label class="lsps-check"><input id="lspsIdentity" type="checkbox"><span>I checked that the patient, sample identifier, test and report belong to the selected booking.</span></label>',
      '<label class="lsps-check"><input id="lspsSigned" type="checkbox"><span>I confirmed the source report contains the partner laboratory identity and its authorized sign-off.</span></label>',
      '</div>',
      '<div class="lsps-status" id="lspsStatus"></div>',
      '<div class="lsps-result" id="lspsResult"></div>',
      '</div>',
      '<div class="lsps-actions"><button class="lsps-btn secondary" type="button" id="lspsCancel">Cancel</button><button class="lsps-btn primary" type="button" id="lspsGenerate">Generate secure patient PDF</button></div>',
      '</div>'
    ].join('');
    document.body.appendChild(modal);
    $('#lspsClose').addEventListener('click', closeModal);
    $('#lspsCancel').addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    $('#lspsGenerate').addEventListener('click', generatePartnerPacket);
  }

  function closeModal() {
    const m = $('#lsPartnerStudioModal');
    if (m) m.classList.remove('open');
  }

  function eligibleBookings() {
    const active = new Set((window.state && state.reports || [])
      .filter(function (r) { return String(r.status || '').toLowerCase() !== 'replaced'; })
      .map(function (r) { return String(r.booking_id); }));
    return (window.state && state.bookings || []).filter(function (b) {
      return b.booking_id && !active.has(String(b.booking_id));
    });
  }

  function openModal() {
    const role = window.state && state.profile && state.profile.role;
    if (!['super_admin','management','lab_staff'].includes(role)) {
      notify('Partner report generation is restricted to authorized report roles.');
      return;
    }
    const bookings = eligibleBookings();
    const select = $('#lspsBooking');
    select.innerHTML = '<option value="">Choose an eligible booking</option>' + bookings.map(function (b) {
      const label = [b.booking_code || b.booking_id, b.patient_name || 'Patient', b.test_name || b.package_name || 'Diagnostic test'].join(' • ');
      return '<option value="' + esc(b.booking_id) + '">' + esc(label) + '</option>';
    }).join('');
    $('#lspsReportDate').value = new Date().toISOString().slice(0,10);
    $('#lspsStatus').classList.remove('show');
    $('#lspsResult').classList.remove('show');
    $('#lspsSourcePdf').value = '';
    $('#lspsPartner').value = '';
    $('#lspsPartnerRef').value = '';
    $('#lspsPermission').checked = false;
    $('#lspsIdentity').checked = false;
    $('#lspsSigned').checked = false;
    $('#lspsBooking').value = '';
    $('#lsPartnerStudioModal').classList.add('open');
  }

  function status(message) {
    const el = $('#lspsStatus');
    el.textContent = message;
    el.classList.add('show');
  }
  function dataUrlBytes(dataUrl) {
    const b64 = dataUrl.split(',')[1];
    const raw = atob(b64);
    const out = new Uint8Array(raw.length);
    for (let i=0;i<raw.length;i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  async function loadLogo(pdf) {
    const response = await fetch('logo.png', { cache: 'no-store' });
    if (!response.ok) throw new Error('LifeSure original logo asset (logo.png) could not be loaded.');
    const bytes = new Uint8Array(await response.arrayBuffer());
    try { return await pdf.embedPng(bytes); }
    catch (_) { return await pdf.embedJpg(bytes); }
  }
  function drawFit(page, text, x, y, maxW, size, font, color) {
    let s = size;
    const v = String(text || '');
    while (s > 5 && font.widthOfTextAtSize(v, s) > maxW) s -= 0.25;
    page.drawText(v, { x:x, y:y, size:s, font:font, color:color });
  }

  async function buildCoverPdf(booking, report, partner, partnerRef, reportDate, qrPng) {
    const pdf = await PDFLib.PDFDocument.create();
    const page = pdf.addPage([595.28, 841.89]);
    const W = 595.28, H = 841.89, m = 30;
    const regular = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
    const bold = await pdf.embedFont(PDFLib.StandardFonts.HelveticaBold);
    const logo = await loadLogo(pdf);
    const pale = BRAND.pale;
    page.drawRectangle({x:0,y:H-7,width:W,height:7,color:BRAND.navy});
    page.drawRectangle({x:W*.70,y:H-7,width:W*.30,height:3,color:BRAND.green});
    page.drawImage(logo,{x:m,y:H-119,width:88,height:88});
    page.drawLine({start:{x:130,y:H-115},end:{x:130,y:H-28},thickness:1,color:BRAND.line});
    page.drawText('LifeSure Diagnostics',{x:146,y:H-55,size:25,font:bold,color:BRAND.navy});
    page.drawText('Precision in Every Test. Care in Every Result.',{x:147,y:H-72,size:9,font:regular,color:BRAND.muted});
    page.drawText('CARE  •  PRECISION  •  TRUST',{x:147,y:H-88,size:8,font:bold,color:BRAND.green});
    page.drawText('COLLECTION & PATIENT SERVICE CENTRE',{x:147,y:H-104,size:7.5,font:bold,color:BRAND.navy});
    page.drawLine({start:{x:365,y:H-112},end:{x:365,y:H-28},thickness:.7,color:BRAND.line});
    drawFit(page,'Geeta Nagar, Navy Nagar, Colaba',377,H-43,188,7,regular,BRAND.navy);
    drawFit(page,'Mumbai - 400005, Maharashtra, India',377,H-55,188,6.5,regular,BRAND.navy);
    drawFit(page,'+91 72669 25657',377,H-72,188,7,regular,BRAND.navy);
    drawFit(page,'lifesurediagnostic@gmail.com',377,H-85,188,6.4,regular,BRAND.navy);
    drawFit(page,'www.lifesurediagnostic.in',377,H-98,188,6.7,regular,BRAND.navy);
    page.drawLine({start:{x:m,y:H-130},end:{x:W-m,y:H-130},thickness:2,color:BRAND.blue});
    page.drawRectangle({x:m,y:H-165,width:W-2*m,height:25,color:BRAND.navy});
    page.drawText('PARTNER LABORATORY REPORT',{x:m+15,y:H-157,size:13,font:bold,color:BRAND.white});
    page.drawText('PATIENT COPY',{x:W-139,y:H-157,size:8,font:bold,color:BRAND.white});

    page.drawRectangle({x:m,y:H-260,width:W-2*m,height:78,color:pale,borderColor:BRAND.line,borderWidth:.8});
    page.drawText('PATIENT & SAMPLE DETAILS',{x:m+13,y:H-199,size:10,font:bold,color:BRAND.navy});
    page.drawLine({start:{x:m+13,y:H-207},end:{x:W-m-13,y:H-207},thickness:1,color:BRAND.green});
    const patient = booking.patient_name || booking.name || 'Patient';
    const patientId = booking.patient_code || booking.patient_id || '—';
    const test = booking.test_name || booking.package_name || 'Diagnostic test';
    const doctor = booking.referring_doctor || booking.doctor_name || 'As per booking';
    const left = [
      'Patient: ' + patient,
      'Age / Gender: ' + (booking.age || '—') + ' / ' + (booking.gender || '—'),
      'Referring doctor: ' + doctor
    ];
    const right = [
      'LifeSure reference: ' + report.report_code,
      'Patient ID: ' + patientId,
      'Test / package: ' + test
    ];
    left.forEach(function (t,i) { drawFit(page,t,m+13,H-224-i*14,240,7.7,regular,BRAND.navy); });
    right.forEach(function (t,i) { drawFit(page,t,315,H-224-i*14,245,7.7,regular,BRAND.navy); });
    page.drawText('PERFORMING LABORATORY',{x:m+2,y:H-291,size:8,font:bold,color:BRAND.green});
    drawFit(page,partner,m+2,H-307,W-2*m-4,11,bold,BRAND.navy);
    if (partnerRef) drawFit(page,'Partner report number: ' + partnerRef,m+2,H-323,W-2*m-4,7.5,regular,BRAND.muted);
    if (reportDate) drawFit(page,'Partner report date: ' + reportDate,m+2,H-337,W-2*m-4,7.5,regular,BRAND.muted);

    page.drawRectangle({x:m,y:145,width:W-2*m,height:220,color:BRAND.white,borderColor:BRAND.line,borderWidth:.8});
    page.drawText('YOUR ORIGINAL PARTNER LABORATORY REPORT FOLLOWS',{x:m+16,y:338,size:11,font:bold,color:BRAND.navy});
    page.drawText('The attached clinical report is supplied by the performing laboratory.',{x:m+16,y:314,size:8.2,font:regular,color:BRAND.muted});
    page.drawText('Its results, reference intervals, interpretation and authorization remain attributable to that laboratory.',{x:m+16,y:299,size:7.5,font:regular,color:BRAND.muted});
    page.drawText('LifeSure Diagnostics acts as the collection and patient service centre.',{x:m+16,y:282,size:8,font:bold,color:BRAND.green});
    page.drawText('This cover sheet does not independently validate or re-authorize clinical results.',{x:m+16,y:265,size:7.2,font:regular,color:BRAND.muted});
    page.drawImage(qrPng,{x:m+17,y:166,width:74,height:74});
    page.drawText('SCAN TO VERIFY THIS REPORT',{x:m+105,y:226,size:10,font:bold,color:BRAND.navy});
    page.drawText('Check authenticity and current publication status.',{x:m+105,y:209,size:7.4,font:regular,color:BRAND.muted});
    drawFit(page,'www.lifesurediagnostic.in/report-verify.html',m+105,194,330,7.2,bold,BRAND.green);
    drawFit(page,'Report reference: ' + report.report_code,m+105,179,330,7,regular,BRAND.muted);

    page.drawLine({start:{x:m,y:105},end:{x:W-m,y:105},thickness:.8,color:BRAND.line});
    page.drawText('CONFIDENTIAL MEDICAL DOCUMENT',{x:m,y:88,size:7,font:bold,color:BRAND.navy});
    page.drawText('Testing and clinical reporting performed by the identified partner laboratory.',{x:m,y:73,size:6.4,font:regular,color:BRAND.muted});
    page.drawText('LifeSure Diagnostics • Collection & Patient Service Centre',{x:m,y:59,size:6.4,font:bold,color:BRAND.green});
    page.drawText('Cover sheet • Original partner PDF follows',{x:W-220,y:88,size:6.3,font:regular,color:BRAND.muted});
    return await pdf.save();
  }

  async function makePatientPacket(coverBytes, sourceBytes) {
    const merged = await PDFLib.PDFDocument.load(coverBytes);
    const source = await PDFLib.PDFDocument.load(sourceBytes, { ignoreEncryption: false });
    const copied = await merged.copyPages(source, source.getPageIndices());
    copied.forEach(function (p) { merged.addPage(p); });
    return await merged.save();
  }

  async function generatePartnerPacket() {
    const button = $('#lspsGenerate');
    const bookingId = $('#lspsBooking').value;
    const partner = $('#lspsPartner').value.trim();
    const partnerRef = $('#lspsPartnerRef').value.trim();
    const reportDate = $('#lspsReportDate').value;
    const signatureType = $('#lspsSignatureType').value;
    const file = $('#lspsSourcePdf').files && $('#lspsSourcePdf').files[0];
    if (!bookingId || !partner || !file) return notify('Select a booking, enter the performing laboratory and upload its original PDF.');
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) return notify('Only PDF partner reports are accepted.');
    if (file.size > MAX_BYTES) return notify('The source PDF exceeds the 10 MB private-storage limit.');
    if (!$('#lspsPermission').checked || !$('#lspsIdentity').checked || !$('#lspsSigned').checked) {
      return notify('Confirm written permission, patient/sample matching and partner authorization before generating.');
    }
    if (!window.PDFLib || !window.QRCode || !window.supabaseClient) return notify('Required PDF, QR or secure session service is unavailable. Reload the command centre.');
    const booking = (window.state.bookings || []).find(function (b) { return String(b.booking_id) === String(bookingId); });
    if (!booking) return notify('The selected booking could not be resolved. Refresh the command centre.');
    button.disabled = true;
    $('#lspsResult').classList.remove('show');
    status('Creating a unique report reference and verification token…');
    let created = null;
    const uploaded = [];
    try {
      created = await window.secureRpc('create_report_securely', {
        p_booking_id: bookingId,
        p_report_code: null
      });
      const report = {
        report_code: created.report_code,
        verification_token: created.verification_token,
        id: created.report_id
      };
      const verifyUrl = new URL('report-verify.html', window.location.href);
      verifyUrl.searchParams.set('report', report.report_code);
      verifyUrl.searchParams.set('token', report.verification_token);
      status('Generating the report-specific verification QR and branded cover…');
      const qrData = await QRCode.toDataURL(verifyUrl.toString(), {
        width: 320, margin: 1, errorCorrectionLevel: 'Q', color: { dark: '#073b67', light: '#ffffff' }
      });
      const qrPng = await PDFLib.PDFDocument.create();
      const qrDoc = await PDFLib.PDFDocument.create();
      const coverPdf = await PDFLib.PDFDocument.create();
      const qrImage = await coverPdf.embedPng(dataUrlBytes(qrData));
      const coverBytes = await buildCoverPdf(booking, report, partner, partnerRef, reportDate, qrImage);
      let finalBytes = coverBytes;
      let finalName = 'LifeSure-Cover-' + report.report_code + '.pdf';
      let deliveryNote = 'A separate LifeSure cover PDF and the untouched partner original are available.';
      if (signatureType === 'scanned') {
        status('Combining the LifeSure cover with the scanned-signature source PDF…');
        finalBytes = await makePatientPacket(coverBytes, new Uint8Array(await file.arrayBuffer()));
        finalName = 'LifeSure-Patient-Packet-' + report.report_code + '.pdf';
        deliveryNote = 'Combined patient packet generated. The original source PDF is also retained separately.';
      } else {
        deliveryNote = 'To protect a digital or uncertain PDF signature, the original partner PDF remains a separate unchanged file. Deliver both files together.';
      }
      if (finalBytes.byteLength > MAX_BYTES) throw new Error('The generated patient PDF exceeds the 10 MB storage limit. Reduce the source PDF size or use separate cover + original delivery.');
      const patientId = created.patient_id;
      const reportId = created.report_id;
      const stamp = Date.now();
      const sourcePath = patientId + '/' + reportId + '/v1/partner-original-' + stamp + '.pdf';
      const finalPath = patientId + '/' + reportId + '/v1/lifesure-patient-packet-' + stamp + '.pdf';
      status('Uploading original and patient-ready PDF to private storage…');
      const sourceBlob = new Blob([await file.arrayBuffer()], {type:'application/pdf'});
      let up = await supabaseClient.storage.from('reports-private').upload(sourcePath, sourceBlob, {contentType:'application/pdf',upsert:false});
      if (up.error) throw up.error;
      uploaded.push(sourcePath);
      up = await supabaseClient.storage.from('reports-private').upload(finalPath, new Blob([finalBytes], {type:'application/pdf'}), {contentType:'application/pdf',upsert:false});
      if (up.error) throw up.error;
      uploaded.push(finalPath);
      status('Linking both files to the secure report record…');
      await secureRpc('attach_report_files_securely', {
        p_report_id: reportId,
        p_original_path: sourcePath,
        p_letterhead_path: finalPath
      });
      let instanceMessage = '';
      try {
        await secureRpc('create_report_instance_securely', {p_report_id:reportId,p_template_id:null});
        instanceMessage = ' Review workspace created.';
      } catch (instanceError) {
        console.warn('Partner report instance creation:', instanceError);
        instanceMessage = ' File record saved; report review workspace creation needs administrator follow-up.';
      }
      const result = $('#lspsResult');
      result.innerHTML = '<b>Patient PDF generated and stored privately.</b><br>Report reference: <b>' + esc(report.report_code) + '</b><br>' +
        esc(deliveryNote) + esc(instanceMessage) +
        '<br><button type="button" class="lsps-btn secondary" id="lspsDownloadSource">Download original partner PDF</button> ' +
        '<button type="button" class="lsps-btn primary" id="lspsDownloadFinal">Download LifeSure PDF</button>';
      result.classList.add('show');
      $('#lspsDownloadSource').addEventListener('click', function () { downloadBlob(sourceBlob, 'Partner-Original-' + report.report_code + '.pdf'); });
      $('#lspsDownloadFinal').addEventListener('click', function () { downloadBlob(new Blob([finalBytes],{type:'application/pdf'}), finalName); });
      status('Files saved. Complete the existing review and publication checks before patient delivery.');
      if (typeof window.refreshAll === 'function') await window.refreshAll();
      if (typeof window.openReportOps === 'function') {
        setTimeout(function () { closeModal(); window.openReportOps(reportId); }, 900);
      }
    } catch (error) {
      console.error('LIFESURE PARTNER PDF GENERATION ERROR', error);
      if (uploaded.length) {
        try { await supabaseClient.storage.from('reports-private').remove(uploaded); } catch (cleanupError) { console.warn('Private file cleanup failed', cleanupError); }
      }
      status('Generation failed: ' + (error.message || 'Unknown error') + '. No patient delivery has been made.');
      notify(error.message || 'Partner report generation failed.');
    } finally {
      button.disabled = false;
    }
  }

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  }

  function installButton() {
    const toolbar = $('.report-v18-toolbar');
    if (!toolbar || $('#lsPartnerStudioLaunch')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'lsPartnerStudioLaunch';
    btn.className = 'btn btn-dark';
    btn.textContent = 'Partner PDF Generator';
    btn.addEventListener('click', openModal);
    toolbar.appendChild(btn);
  }

  function boot() {
    addStyles();
    mountModal();
    installButton();
    const observer = new MutationObserver(installButton);
    observer.observe(document.body, {childList:true,subtree:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();