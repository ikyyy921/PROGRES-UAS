import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
    import {
      getAuth,
      signInAnonymously,
      signInWithCustomToken,
      onAuthStateChanged
    } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
    import {
      getFirestore,
      collection,
      addDoc,
      deleteDoc,
      doc,
      onSnapshot,
      serverTimestamp
    } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

    // ==========================================
    // KONFIGURASI 5 MATA KULIAH
    // ==========================================
    const COURSES = [
      {
        id: 'algoritma',
        name: 'Algoritma',
        shortName: 'Algoritma',
        icon: 'fa-code',
        accent: 'from-cyan-500 to-blue-500',
        badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
        barClass: 'from-cyan-500 to-blue-500',
        defaultEvidence: 'text',
        hint: 'Upload flowchart (foto), dokumen pseudocode, link GitHub, atau catatan kode program.'
      },
      {
        id: 'desain-thinking',
        name: 'Desain Thinking',
        shortName: 'Desain Thinking',
        icon: 'fa-lightbulb',
        accent: 'from-amber-400 to-orange-500',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        barClass: 'from-amber-400 to-orange-500',
        defaultEvidence: 'image',
        hint: 'Upload foto empati/ideasi, dokumen hasil wawancara, link Miro/FigJam, atau catatan.'
      },
      {
        id: 'ui-ux',
        name: 'Desain Antar Muka Pengguna (UI/UX)',
        shortName: 'UI/UX',
        icon: 'fa-pen-ruler',
        accent: 'from-indigo-500 to-violet-500',
        badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
        barClass: 'from-indigo-500 to-violet-500',
        defaultEvidence: 'link',
        hint: 'Wajib/prioritas input Link Figma, prototype, atau desain untuk validasi otomatis.'
      },
      {
        id: 'arsitektur-jaringan',
        name: 'Arsitektur Jaringan',
        shortName: 'Arsitektur Jaringan',
        icon: 'fa-network-wired',
        accent: 'from-emerald-400 to-teal-500',
        badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        barClass: 'from-emerald-400 to-teal-500',
        defaultEvidence: 'image',
        hint: 'Upload gambar topologi jaringan, dokumen konfigurasi, link Packet Tracer, atau catatan IP.'
      },
      {
        id: 'pengantar-teknologi-jaringan',
        name: 'Pengantar Teknologi Jaringan',
        shortName: 'PTJ',
        icon: 'fa-video',
        accent: 'from-rose-500 to-pink-500',
        badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
        barClass: 'from-rose-500 to-pink-500',
        defaultEvidence: 'video_link',
        hint: 'Prioritas upload Video progres (preview langsung) atau Link Video (YouTube/Google Drive).'
      }
    ];

    // ==========================================
    // INISIALISASI FIREBASE & STATE
    // ==========================================
    const appId = typeof __app_id !== 'undefined' ? __app_id : 'progres-uas-tracker-default';
    let db = null;
    let auth = null;
    let currentUser = null;
    let allEntries = [];
    let activeFilter = 'all';
    let pendingDeleteId = null;

    // Temporary uploaded data inside modal
    let tempImageDataUrl = '';
    let tempVideoMeta = null;
    let tempVideoObjectUrl = '';
    let tempDocMeta = null;

    // DOM references
    const coursesGrid = document.getElementById('coursesGrid');
    const overallPercentText = document.getElementById('overallPercentText');
    const overallProgressBar = document.getElementById('overallProgressBar');
    const overallSummaryText = document.getElementById('overallSummaryText');
    const syncStatusBadge = document.getElementById('syncStatusBadge');
    const userIdText = document.getElementById('userIdText');
    const filterCourseSelect = document.getElementById('filterCourseSelect');
    const copyLinkBtn = document.getElementById('copyLinkBtn');

    // Modal DOM
    const progressModal = document.getElementById('progressModal');
    const progressForm = document.getElementById('progressForm');
    const formCourseId = document.getElementById('formCourseId');
    const modalCourseBadge = document.getElementById('modalCourseBadge');
    const modalCourseHint = document.getElementById('modalCourseHint');
    const remainingPercentHint = document.getElementById('remainingPercentHint');
    const percentDeltaInput = document.getElementById('percentDeltaInput');
    const memberNameInput = document.getElementById('memberNameInput');
    const partTitleInput = document.getElementById('partTitleInput');
    const descriptionInput = document.getElementById('descriptionInput');
    const evidenceTypeSelect = document.getElementById('evidenceTypeSelect');
    const evidenceUrlInput = document.getElementById('evidenceUrlInput');
    const linkValidationMsg = document.getElementById('linkValidationMsg');
    const evidenceImageInput = document.getElementById('evidenceImageInput');
    const imagePreviewBox = document.getElementById('imagePreviewBox');
    const imagePreviewEl = document.getElementById('imagePreviewEl');
    const evidenceVideoInput = document.getElementById('evidenceVideoInput');
    const videoFilePreviewBox = document.getElementById('videoFilePreviewBox');
    const videoPreviewEl = document.getElementById('videoPreviewEl');
    const videoMetaText = document.getElementById('videoMetaText');
    const evidenceDocInput = document.getElementById('evidenceDocInput');
    const docMetaBox = document.getElementById('docMetaBox');
    const docFileName = document.getElementById('docFileName');
    const docFileSize = document.getElementById('docFileSize');
    const evidenceTextInput = document.getElementById('evidenceTextInput');
    const formErrorBanner = document.getElementById('formErrorBanner');
    const submitProgressBtn = document.getElementById('submitProgressBtn');

    const evidencePreviewModal = document.getElementById('evidencePreviewModal');
    const previewModalTitle = document.getElementById('previewModalTitle');
    const previewModalSubtitle = document.getElementById('previewModalSubtitle');
    const previewModalBody = document.getElementById('previewModalBody');

    const confirmDeleteModal = document.getElementById('confirmDeleteModal');
    const confirmDeleteText = document.getElementById('confirmDeleteText');

    // ==========================================
    // HELPER: TOAST NOTIFICATION
    // ==========================================
    function showToast(message, type = 'success') {
      const container = document.getElementById('toastContainer');
      const toast = document.createElement('div');
      const colors = {
        success: 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200',
        error: 'bg-rose-950/95 border-rose-500/40 text-rose-200',
        info: 'bg-indigo-950/95 border-indigo-500/40 text-indigo-200'
      };
      const icons = {
        success: 'fa-circle-check text-emerald-400',
        error: 'fa-circle-exclamation text-rose-400',
        info: 'fa-circle-info text-indigo-400'
      };
      toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-xl text-xs font-medium animate-fade-in ${colors[type] || colors.info}`;
      toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info} text-sm shrink-0"></i><span>${escapeHtml(message)}</span>`;
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 260);
      }, 3400);
    }

    function escapeHtml(str) {
      if (typeof str !== 'string') return '';
      return str
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
    }

    function formatBytes(bytes) {
      if (!bytes || bytes === 0) return '0 B';
      const k = 1024;
      const sizes = ['B', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    function formatTime(entry) {
      let d = null;
      if (entry.createdAt && typeof entry.createdAt.toDate === 'function') {
        d = entry.createdAt.toDate();
      } else if (entry.clientCreatedAt) {
        d = new Date(entry.clientCreatedAt);
      }
      if (!d || isNaN(d.getTime())) return 'Baru saja';
      return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    }

    function isValidUrl(value) {
      try {
        const u = new URL(value.trim());
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    }

    function getYouTubeEmbedUrl(url) {
      try {
        const u = new URL(url);
        if (u.hostname.includes('youtu.be')) {
          return `https://www.youtube.com/embed/${u.pathname.replace('/', '')}`;
        }
        if (u.hostname.includes('youtube.com')) {
          const v = u.searchParams.get('v');
          if (v) return `https://www.youtube.com/embed/${v}`;
        }
      } catch {
        return null;
      }
      return null;
    }

    // Compress image to safe base64 thumbnail for Firestore (< 1MB doc limit)
    function compressImageToDataUrl(file, maxWidth = 800, quality = 0.68) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', quality));
          };
          img.onerror = reject;
          img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    // ==========================================
    // HITUNG PERSENTASE & RENDER UI
    // ==========================================
    function getCourseEntries(courseId) {
      return allEntries
        .filter((e) => e.courseId === courseId)
        .sort((a, b) => (b.clientCreatedAt || 0) - (a.clientCreatedAt || 0));
    }

    function getCoursePercent(courseId) {
      const sum = getCourseEntries(courseId).reduce((acc, item) => acc + (Number(item.percentDelta) || 0), 0);
      return Math.min(100, Math.max(0, sum));
    }

    function getEvidenceBadgeHtml(entry) {
      const type = entry.evidenceType;
      const map = {
        link: { icon: 'fa-link', label: 'Link', cls: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/25' },
        image: { icon: 'fa-image', label: 'Foto', cls: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/25' },
        video_link: { icon: 'fa-circle-play', label: 'Video Link', cls: 'text-rose-300 bg-rose-500/15 border-rose-500/25' },
        video_file: { icon: 'fa-video', label: 'Video File', cls: 'text-pink-300 bg-pink-500/15 border-pink-500/25' },
        document: { icon: 'fa-file-lines', label: 'Dokumen', cls: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/25' },
        text: { icon: 'fa-code', label: 'Teks/Kode', cls: 'text-amber-300 bg-amber-500/15 border-amber-500/25' }
      };
      const meta = map[type] || map.text;
      return `<span class="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.cls}"><i class="fa-solid ${meta.icon}"></i> ${meta.label}</span>`;
    }

    function renderDashboard() {
      // Overall calculation
      const totalPercentSum = COURSES.reduce((acc, c) => acc + getCoursePercent(c.id), 0);
      const average = Math.round(totalPercentSum / COURSES.length);
      overallPercentText.textContent = `${average}%`;
      overallProgressBar.style.width = `${average}%`;
      overallSummaryText.textContent = `Rata-rata dari ${COURSES.length} mata kuliah • ${allEntries.length} bukti`;

      // Filtered courses
      const visibleCourses = activeFilter === 'all'
        ? COURSES
        : COURSES.filter((c) => c.id === activeFilter);

      coursesGrid.innerHTML = visibleCourses.map((course) => {
        const entries = getCourseEntries(course.id);
        const percent = getCoursePercent(course.id);
        const remaining = 100 - percent;

        const historyHtml = entries.length === 0
          ? `<div class="text-center py-6 px-3 rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/40">
               <i class="fa-regular fa-folder-open text-slate-500 text-xl mb-1.5"></i>
               <p class="text-xs text-slate-400">Belum ada bukti progres.</p>
               <p class="text-[11px] text-slate-500 mt-0.5">Klik tombol di bawah untuk mulai mencicil.</p>
             </div>`
          : entries.map((entry) => `
              <div class="group rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 p-3 transition">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5 mb-1">
                      ${getEvidenceBadgeHtml(entry)}
                      <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/20">
                        +${Number(entry.percentDelta) || 0}%
                      </span>
                    </div>
                    <h4 class="text-xs font-semibold text-white truncate" title="${escapeHtml(entry.partTitle)}">
                      ${escapeHtml(entry.partTitle)}
                    </h4>
                  </div>
                  <button
                    type="button"
                    data-action="delete"
                    data-entry-id="${escapeHtml(entry.id)}"
                    data-entry-title="${escapeHtml(entry.partTitle)}"
                    class="w-7 h-7 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition cursor-pointer shrink-0"
                    title="Hapus entri"
                  >
                    <i class="fa-solid fa-trash-can text-[11px]"></i>
                  </button>
                </div>

                ${entry.description ? `<p class="text-[11px] text-slate-400 mt-1 line-clamp-2">${escapeHtml(entry.description)}</p>` : ''}

                <div class="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-800/80">
                  <span class="text-[10px] text-slate-400 truncate">
                    <i class="fa-solid fa-user text-slate-500 mr-1"></i>${escapeHtml(entry.memberName)} • ${formatTime(entry)}
                  </span>
                  <button
                    type="button"
                    data-action="preview"
                    data-entry-id="${escapeHtml(entry.id)}"
                    class="text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 whitespace-nowrap cursor-pointer"
                  >
                    Lihat Bukti <i class="fa-solid fa-arrow-up-right-from-square text-[9px] ml-0.5"></i>
                  </button>
                </div>
              </div>
            `).join('');

        return `
          <article class="glass-card rounded-3xl p-5 flex flex-col shadow-xl">
            <!-- Card Header -->
            <div class="flex items-start justify-between gap-3 mb-4">
              <div class="flex items-start gap-3 min-w-0">
                <div class="w-11 h-11 rounded-2xl bg-gradient-to-br ${course.accent} flex items-center justify-center text-white shadow-lg shrink-0">
                  <i class="fa-solid ${course.icon} text-base"></i>
                </div>
                <div class="min-w-0">
                  <h2 class="text-base font-bold text-white leading-snug">${escapeHtml(course.name)}</h2>
                  <p class="text-[11px] text-slate-400 mt-0.5">${entries.length} bukti diupload</p>
                </div>
              </div>
              <span class="text-xl font-extrabold text-white shrink-0">${percent}%</span>
            </div>

            <!-- Progress Bar -->
            <div class="mb-4">
              <div class="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div class="h-full rounded-full bg-gradient-to-r ${course.barClass} transition-all duration-500" style="width: ${percent}%"></div>
              </div>
              <div class="flex items-center justify-between text-[11px] text-slate-400 mt-1.5">
                <span>${percent === 100 ? 'Selesai 🎉' : `Sisa target: ${remaining}%`}</span>
                <span>0% — 100%</span>
              </div>
            </div>

            <!-- Add Progress Button -->
            <button
              type="button"
              data-action="add"
              data-course-id="${course.id}"
              ${percent >= 100 ? 'disabled' : ''}
              class="w-full mb-4 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs font-semibold transition cursor-pointer ${
                percent >= 100
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-slate-800/90 hover:bg-indigo-600 text-white border border-slate-700 hover:border-indigo-500 shadow-sm'
              }"
            >
              <i class="fa-solid ${percent >= 100 ? 'fa-check' : 'fa-plus'}"></i>
              <span>${percent >= 100 ? 'Progres Sudah 100%' : 'Tambah Progres / Upload Bukti'}</span>
            </button>

            <!-- History Timeline -->
            <div class="flex items-center justify-between mb-2">
              <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Riwayat &amp; Bukti</span>
            </div>
            <div class="space-y-2.5 max-h-64 overflow-y-auto custom-scrollbar pr-1">
              ${historyHtml}
            </div>
          </article>
        `;
      }).join('');
    }

    // ==========================================
    // MODAL: TAMBAH PROGRES & VALIDASI BUKTI
    // ==========================================
    function resetModalEvidenceInputs() {
      tempImageDataUrl = '';
      tempVideoMeta = null;
      if (tempVideoObjectUrl) {
        URL.revokeObjectURL(tempVideoObjectUrl);
        tempVideoObjectUrl = '';
      }
      tempDocMeta = null;

      evidenceUrlInput.value = '';
      linkValidationMsg.classList.add('hidden');
      evidenceImageInput.value = '';
      imagePreviewBox.classList.add('hidden');
      imagePreviewEl.src = '';
      evidenceVideoInput.value = '';
      videoFilePreviewBox.classList.add('hidden');
      videoPreviewEl.src = '';
      videoMetaText.textContent = '';
      evidenceDocInput.value = '';
      docMetaBox.classList.add('hidden');
      evidenceTextInput.value = '';
      formErrorBanner.classList.add('hidden');
    }

    function updateEvidenceSectionVisibility() {
      const type = evidenceTypeSelect.value;
      document.getElementById('evidenceLinkSection').classList.toggle('hidden', type !== 'link' && type !== 'video_link');
      document.getElementById('evidenceImageSection').classList.toggle('hidden', type !== 'image');
      document.getElementById('evidenceVideoFileSection').classList.toggle('hidden', type !== 'video_file');
      document.getElementById('evidenceDocSection').classList.toggle('hidden', type !== 'document');
      document.getElementById('evidenceTextSection').classList.toggle('hidden', type !== 'text');

      if (type === 'link') {
        evidenceUrlInput.placeholder = 'https://www.figma.com/file/... atau link prototype lainnya';
      } else if (type === 'video_link') {
        evidenceUrlInput.placeholder = 'https://youtu.be/... atau https://drive.google.com/...';
      }
    }

    function openProgressModal(courseId) {
      const course = COURSES.find((c) => c.id === courseId);
      if (!course) return;
      const currentPercent = getCoursePercent(courseId);
      const remaining = Math.max(0, 100 - currentPercent);

      progressForm.reset();
      resetModalEvidenceInputs();

      formCourseId.value = course.id;
      modalCourseBadge.textContent = course.name;
      modalCourseBadge.className = `inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border mb-2 ${course.badgeClass}`;
      modalCourseHint.textContent = course.hint;
      remainingPercentHint.textContent = `Sisa: ${remaining}%`;
      percentDeltaInput.max = remaining;
      percentDeltaInput.value = Math.min(10, remaining);

      evidenceTypeSelect.value = course.defaultEvidence;
      updateEvidenceSectionVisibility();

      progressModal.classList.remove('hidden');
      progressModal.classList.add('flex');
      memberNameInput.focus();
    }

    function closeProgressModal() {
      progressModal.classList.add('hidden');
      progressModal.classList.remove('flex');
      resetModalEvidenceInputs();
    }

    // Event listeners for modal evidence inputs
    evidenceTypeSelect.addEventListener('change', () => {
      updateEvidenceSectionVisibility();
      formErrorBanner.classList.add('hidden');
    });

    evidenceUrlInput.addEventListener('input', () => {
      const val = evidenceUrlInput.value.trim();
      if (!val) {
        linkValidationMsg.classList.add('hidden');
        return;
      }
      linkValidationMsg.classList.remove('hidden');
      if (isValidUrl(val)) {
        linkValidationMsg.className = 'text-[11px] text-emerald-400';
        linkValidationMsg.innerHTML = '<i class="fa-solid fa-circle-check mr-1"></i> Format link valid dan siap disimpan.';
      } else {
        linkValidationMsg.className = 'text-[11px] text-rose-400';
        linkValidationMsg.innerHTML = '<i class="fa-solid fa-circle-exclamation mr-1"></i> Masukkan URL lengkap diawali https:// atau http://';
      }
    });

    evidenceImageInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        tempImageDataUrl = await compressImageToDataUrl(file);
        imagePreviewEl.src = tempImageDataUrl;
        imagePreviewBox.classList.remove('hidden');
      } catch {
        showToast('Gagal memproses gambar. Coba file lain.', 'error');
      }
    });

    evidenceVideoInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (tempVideoObjectUrl) URL.revokeObjectURL(tempVideoObjectUrl);
      tempVideoObjectUrl = URL.createObjectURL(file);
      videoPreviewEl.src = tempVideoObjectUrl;
      videoMetaText.textContent = `${file.name} • ${formatBytes(file.size)}`;
      videoFilePreviewBox.classList.remove('hidden');
      tempVideoMeta = {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || 'video/mp4'
      };
    });

    evidenceDocInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      tempDocMeta = {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || 'application/octet-stream'
      };
      docFileName.textContent = file.name;
      docFileSize.textContent = formatBytes(file.size);
      docMetaBox.classList.remove('hidden');
    });

    function showFormError(msg) {
      formErrorBanner.textContent = msg;
      formErrorBanner.classList.remove('hidden');
    }

    // Submit progress form to Firestore
    progressForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      formErrorBanner.classList.add('hidden');

      if (!currentUser || !db) {
        showFormError('Belum terhubung ke server. Mohon tunggu sebentar.');
        return;
      }

      const courseId = formCourseId.value;
      const memberName = memberNameInput.value.trim();
      const partTitle = partTitleInput.value.trim();
      const description = descriptionInput.value.trim();
      const percentDelta = Number(percentDeltaInput.value);
      const evidenceType = evidenceTypeSelect.value;

      if (!memberName || !partTitle) {
        showFormError('Nama anggota tim dan judul bagian wajib diisi.');
        return;
      }
      const remaining = 100 - getCoursePercent(courseId);
      if (isNaN(percentDelta) || percentDelta < 1 || percentDelta > remaining) {
        showFormError(`Kenaikan persentase harus antara 1% hingga ${remaining}%.`);
        return;
      }

      // Build evidence payload with strict validation
      let evidencePayload = {};
      if (evidenceType === 'link' || evidenceType === 'video_link') {
        const url = evidenceUrlInput.value.trim();
        if (!isValidUrl(url)) {
          showFormError('URL bukti tidak valid! Wajib diawali dengan https:// atau http://');
          return;
        }
        evidencePayload = { url };
      } else if (evidenceType === 'image') {
        if (!tempImageDataUrl) {
          showFormError('Silakan pilih file foto/gambar terlebih dahulu.');
          return;
        }
        evidencePayload = { dataUrl: tempImageDataUrl };
      } else if (evidenceType === 'video_file') {
        if (!tempVideoMeta) {
          showFormError('Silakan pilih file video terlebih dahulu.');
          return;
        }
        evidencePayload = {
          fileName: tempVideoMeta.fileName,
          fileSize: tempVideoMeta.fileSize,
          fileType: tempVideoMeta.fileType
        };
      } else if (evidenceType === 'document') {
        if (!tempDocMeta) {
          showFormError('Silakan pilih file dokumen (PDF/Word/TXT) terlebih dahulu.');
          return;
        }
        evidencePayload = {
          fileName: tempDocMeta.fileName,
          fileSize: tempDocMeta.fileSize,
          fileType: tempDocMeta.fileType
        };
      } else if (evidenceType === 'text') {
        const text = evidenceTextInput.value.trim();
        if (!text) {
          showFormError('Silakan isi teks atau potongan kode sebagai bukti.');
          return;
        }
        evidencePayload = { text };
      }

      submitProgressBtn.disabled = true;
      submitProgressBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Menyimpan...</span>';

      try {
        const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'uas_progress_entries');
        await addDoc(colRef, {
          courseId,
          memberName,
          partTitle,
          description,
          percentDelta,
          evidenceType,
          evidence: evidencePayload,
          createdBy: currentUser.uid,
          clientCreatedAt: Date.now(),
          createdAt: serverTimestamp()
        });
        closeProgressModal();
        showToast(`Progres +${percentDelta}% berhasil disimpan & disinkronkan!`, 'success');
      } catch (err) {
        console.error('Error saving progress:', err);
        showFormError('Gagal menyimpan ke server. Pastikan koneksi internet lancar.');
      } finally {
        submitProgressBtn.disabled = false;
        submitProgressBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i><span>Simpan Progres</span>';
      }
    });

    // ==========================================
    // MODAL: PREVIEW BUKTI
    // ==========================================
    function openPreviewModal(entryId) {
      const entry = allEntries.find((x) => x.id === entryId);
      if (!entry) return;
      const course = COURSES.find((c) => c.id === entry.courseId);

      previewModalTitle.textContent = entry.partTitle;
      previewModalSubtitle.textContent = `${course ? course.name : entry.courseId} • Oleh ${entry.memberName} (+${entry.percentDelta}%) • ${formatTime(entry)}`;

      let contentHtml = '';
      if (entry.description) {
        contentHtml += `<div class="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/70 text-xs text-slate-200 leading-relaxed">${escapeHtml(entry.description)}</div>`;
      }

      const ev = entry.evidence || {};
      if (entry.evidenceType === 'link') {
        contentHtml += `
          <div class="p-4 rounded-2xl bg-slate-950 border border-indigo-500/30 space-y-3">
            <p class="text-xs text-slate-400">Tautan Bukti (Figma / Prototype / Referensi):</p>
            <a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer" class="block text-sm font-semibold text-indigo-400 hover:text-indigo-300 break-all underline">
              ${escapeHtml(ev.url)}
            </a>
            <a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition">
              <i class="fa-solid fa-arrow-up-right-from-square"></i> Buka Link di Tab Baru
            </a>
          </div>
        `;
      } else if (entry.evidenceType === 'video_link') {
        const embed = getYouTubeEmbedUrl(ev.url || '');
        contentHtml += embed
          ? `<div class="rounded-2xl overflow-hidden border border-slate-700 bg-black aspect-video">
               <iframe src="${escapeHtml(embed)}" class="w-full h-full" allowfullscreen></iframe>
             </div>`
          : '';
        contentHtml += `
          <div class="p-4 rounded-2xl bg-slate-950 border border-rose-500/30 space-y-2.5">
            <p class="text-xs text-slate-400">Link Video Progres:</p>
            <a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition">
              <i class="fa-solid fa-circle-play"></i> Putar / Buka Video
            </a>
          </div>
        `;
      } else if (entry.evidenceType === 'image') {
        contentHtml += `
          <div class="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 p-2">
            <img src="${escapeHtml(ev.dataUrl || '')}" alt="Bukti Foto" class="max-h-[60vh] mx-auto rounded-xl object-contain" />
          </div>
        `;
      } else if (entry.evidenceType === 'video_file') {
        contentHtml += `
          <div class="p-4 rounded-2xl bg-slate-950 border border-pink-500/30 flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-pink-500/15 text-pink-400 flex items-center justify-center text-xl shrink-0">
              <i class="fa-solid fa-video"></i>
            </div>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-white truncate">${escapeHtml(ev.fileName || 'video.mp4')}</p>
              <p class="text-xs text-slate-400">${formatBytes(ev.fileSize)} • Metadata video tersimpan real-time</p>
              <p class="text-[11px] text-amber-300 mt-1">Untuk pemutaran lintas perangkat tanpa batas ukuran, tim juga dapat menambahkan Link Video Google Drive / YouTube.</p>
            </div>
          </div>
        `;
      } else if (entry.evidenceType === 'document') {
        contentHtml += `
          <div class="p-4 rounded-2xl bg-slate-950 border border-emerald-500/30 flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center text-xl shrink-0">
              <i class="fa-solid fa-file-lines"></i>
            </div>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-white truncate">${escapeHtml(ev.fileName || 'dokumen.pdf')}</p>
              <p class="text-xs text-slate-400">${formatBytes(ev.fileSize)} • ${escapeHtml(ev.fileType || 'Dokumen')}</p>
            </div>
          </div>
        `;
      } else if (entry.evidenceType === 'text') {
        contentHtml += `
          <pre class="p-4 rounded-2xl bg-slate-950 border border-slate-700 text-xs font-mono text-emerald-300 whitespace-pre-wrap break-words max-h-[55vh] overflow-y-auto custom-scrollbar">${escapeHtml(ev.text || '')}</pre>
        `;
      }

      previewModalBody.innerHTML = contentHtml;
      evidencePreviewModal.classList.remove('hidden');
      evidencePreviewModal.classList.add('flex');
    }

    // ==========================================
    // MODAL: HAPUS ENTRI
    // ==========================================
    function openDeleteModal(entryId, title) {
      pendingDeleteId = entryId;
      confirmDeleteText.textContent = `Entri "${title}" akan dihapus dan persentase mata kuliah otomatis disesuaikan ulang untuk seluruh tim.`;
      confirmDeleteModal.classList.remove('hidden');
      confirmDeleteModal.classList.add('flex');
    }

    function closeDeleteModal() {
      pendingDeleteId = null;
      confirmDeleteModal.classList.add('hidden');
      confirmDeleteModal.classList.remove('flex');
    }

    document.getElementById('confirmDeleteBtn').addEventListener('click', async () => {
      if (!pendingDeleteId || !db || !currentUser) return;
      const targetId = pendingDeleteId;
      closeDeleteModal();
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'uas_progress_entries', targetId));
        showToast('Entri berhasil dihapus & persentase disesuaikan.', 'info');
      } catch (err) {
        console.error('Delete error:', err);
        showToast('Gagal menghapus entri.', 'error');
      }
    });

    // Global click delegation for course cards
    coursesGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'add') openProgressModal(btn.dataset.courseId);
      if (action === 'preview') openPreviewModal(btn.dataset.entryId);
      if (action === 'delete') openDeleteModal(btn.dataset.entryId, btn.dataset.entryTitle);
    });

    // Close modals
    document.getElementById('closeProgressModalBtn').addEventListener('click', closeProgressModal);
    document.getElementById('cancelProgressBtn').addEventListener('click', closeProgressModal);
    document.getElementById('closePreviewModalBtn').addEventListener('click', () => {
      evidencePreviewModal.classList.add('hidden');
      evidencePreviewModal.classList.remove('flex');
    });
    document.getElementById('cancelDeleteBtn').addEventListener('click', closeDeleteModal);

    filterCourseSelect.addEventListener('change', (e) => {
      activeFilter = e.target.value;
      renderDashboard();
    });

    // Copy Link Tim (uses execCommand for iframe compatibility)
    copyLinkBtn.addEventListener('click', () => {
      const tempInput = document.createElement('input');
      tempInput.value = window.location.href;
      document.body.appendChild(tempInput);
      tempInput.select();
      try {
        document.execCommand('copy');
        showToast('Link tim berhasil disalin! Bagikan ke anggota kelompok.', 'success');
      } catch {
        showToast('Gagal menyalin link otomatis.', 'error');
      }
      document.body.removeChild(tempInput);
    });

    // ==========================================
    // BOOTSTRAP FIREBASE AUTH + REALTIME LISTENER
    // ==========================================
    async function initApp() {
      renderDashboard(); // initial skeleton render
      try {
        const firebaseConfig = JSON.parse(__firebase_config);
        const app = initializeApp(firebaseConfig);
        db = getFirestore(app);
        auth = getAuth(app);

        // Rule 3: Auth first before any Firestore operations
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }

        onAuthStateChanged(auth, (user) => {
          currentUser = user;
          if (!user) return;
          userIdText.textContent = user.uid;

          syncStatusBadge.className = 'inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20';
          syncStatusBadge.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-400"></span> Terhubung Real-Time';

          // Rule 1 & Rule 2: Strict path, simple collection query without compound filters
          const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'uas_progress_entries');
          onSnapshot(
            colRef,
            (snapshot) => {
              allEntries = snapshot.docs.map((d) => ({
                id: d.id,
                ...d.data()
              }));
              renderDashboard();
            },
            (err) => {
              console.error('Firestore listener error:', err);
              syncStatusBadge.className = 'inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/20';
              syncStatusBadge.innerHTML = '<span class="w-2 h-2 rounded-full bg-rose-400"></span> Koneksi terputus';
              showToast('Gagal menyinkronkan data real-time.', 'error');
            }
          );
        });
      } catch (err) {
        console.error('Firebase init failed:', err);
        syncStatusBadge.className = 'inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/20';
        syncStatusBadge.innerHTML = '<span class="w-2 h-2 rounded-full bg-rose-400"></span> Gagal terhubung';
      }
    }

    initApp();
