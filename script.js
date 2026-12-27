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
      setDoc,
      deleteDoc,
      doc,
      onSnapshot,
      serverTimestamp
    } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

    // ==========================================
    // KONFIGURASI 5 MATA KULIAH PROJECT UAS
    // ==========================================
    const COURSES = [
      {
        id: 'algoritma',
        name: 'Algoritma',
        icon: 'code-2',
        accent: 'from-cyan-500 to-blue-500',
        badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
        barClass: 'from-cyan-500 to-blue-500',
        ruleLabel: 'Foto / Dokumen / Link / Teks',
        allowedEvidence: ['image', 'document', 'link', 'text'],
        defaultEvidence: 'text',
        hint: 'Upload foto flowchart, dokumen pseudocode, link GitHub, atau kode program.',
        rubric: 'Standar UAS Algoritma: analisis masalah & input/output, flowchart/pseudocode yang logis, implementasi kode program berjalan baik, pengujian (test case), penanganan edge case, dan dokumentasi.'
      },
      {
        id: 'desain-thinking',
        name: 'Desain Thinking',
        icon: 'lightbulb',
        accent: 'from-amber-400 to-orange-500',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        barClass: 'from-amber-400 to-orange-500',
        ruleLabel: 'Foto / Dokumen / Link / Teks',
        allowedEvidence: ['image', 'document', 'link', 'text'],
        defaultEvidence: 'image',
        hint: 'Upload foto riset/wawancara, dokumen POV, link Miro/FigJam, atau catatan feedback.',
        rubric: 'Standar UAS Desain Thinking: Empathize (riset/wawancara/empati pengguna), Define (rumusan masalah/POV/HMW), Ideate (brainstorming/alternatif solusi), Prototype (sketsa/konsep awal), dan Test (uji coba & feedback pengguna).'
      },
      {
        id: 'ui-ux',
        name: 'Desain Antarmuka Pengguna (UI/UX)',
        icon: 'pen-tool',
        accent: 'from-indigo-500 to-violet-500',
        badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
        barClass: 'from-indigo-500 to-violet-500',
        ruleLabel: 'Wajib Link (Figma / Canva / Prototype)',
        allowedEvidence: ['link'],
        defaultEvidence: 'link',
        hint: 'Wajib lampirkan URL valid (Figma/Canva/prototype) beserta catatan progres layar apa saja yang sudah jadi.',
        rubric: 'Standar UAS UI/UX: user flow & sitemap, low-fidelity wireframe, design system/komponen (warna, tipografi, konsistensi), high-fidelity UI untuk semua halaman utama, serta interactive prototype yang bisa diklik dan usability testing.'
      },
      {
        id: 'arsitektur-jaringan',
        name: 'Arsitektur Jaringan',
        icon: 'network',
        accent: 'from-emerald-400 to-teal-500',
        badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        barClass: 'from-emerald-400 to-teal-500',
        ruleLabel: 'Foto / Dokumen / Link / Teks',
        allowedEvidence: ['image', 'document', 'link', 'text'],
        defaultEvidence: 'image',
        hint: 'Upload gambar topologi, dokumen subnetting, link Packet Tracer, atau catatan konfigurasi.',
        rubric: 'Standar UAS Arsitektur Jaringan: desain topologi jaringan lengkap, skema IP addressing & subnetting/VLSM, simulasi (Packet Tracer/GNS3), konfigurasi perangkat (router/switch/VLAN), dan pengujian konektivitas (ping/traceroute).'
      },
      {
        id: 'pengantar-teknologi-jaringan',
        name: 'Pengantar Teknologi Jaringan',
        icon: 'video',
        accent: 'from-rose-500 to-pink-500',
        badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
        barClass: 'from-rose-500 to-pink-500',
        ruleLabel: 'Wajib Video Lokal / Link Video',
        allowedEvidence: ['video_link', 'video_file'],
        defaultEvidence: 'video_link',
        hint: 'Wajib unggah Video lokal atau Link Video (YouTube/Google Drive) + catatan isi video agar AI bisa menilai cakupan progresnya.',
        rubric: 'Standar UAS Pengantar Teknologi Jaringan: video pengenalan perangkat/alat, instalasi atau pengkabelan/koneksi, demo konfigurasi jaringan, pengujian akhir yang berfungsi, serta penjelasan/presentasi yang jelas dalam video.'
      }
    ];

    const EVIDENCE_OPTIONS = {
      link: 'Link (Figma / Canva / GitHub / Prototype)',
      image: 'Foto / Gambar / Screenshot',
      video_link: 'Link Video (YouTube / Google Drive)',
      video_file: 'Upload Video Lokal (Preview di Browser)',
      document: 'Dokumen (PDF / Word / TXT)',
      text: 'Teks / Catatan Kode'
    };

    // ==========================================
    // STATE & STORAGE (CLOUD + LOCAL FALLBACK)
    // ==========================================
    const ENTRIES_STORAGE_KEY = 'progres_uas_ai_entries_v3';
    const EVALS_STORAGE_KEY = 'progres_uas_ai_evals_v3';
    const appId = typeof __app_id !== 'undefined' ? __app_id : 'progres-uas-ai-tracker';

    let db = null;
    let auth = null;
    let currentUser = null;
    let isCloudConnected = false;

    let allEntries = [];
    // aiEvaluations[courseId] = { score, reason, strengths, missing, updatedAt, history: [...] }
    let aiEvaluations = {};
    const evaluatingCourses = new Set();

    let activeFilter = 'all';
    let pendingDeleteId = null;
    const localVideoUrlMap = new Map();

    // Temp upload state inside modal
    let tempImageDataUrl = '';
    let tempVideoMeta = null;
    let tempVideoObjectUrl = '';
    let tempDocMeta = null;

    // DOM References
    const coursesGrid = document.getElementById('coursesGrid');
    const overallPercentText = document.getElementById('overallPercentText');
    const overallProgressBar = document.getElementById('overallProgressBar');
    const overallSummaryText = document.getElementById('overallSummaryText');
    const syncStatusBadge = document.getElementById('syncStatusBadge');
    const teamCountText = document.getElementById('teamCountText');
    const userIdText = document.getElementById('userIdText');
    const filterCourseSelect = document.getElementById('filterCourseSelect');
    const copyLinkBtn = document.getElementById('copyLinkBtn');

    // Modal DOM
    const progressModal = document.getElementById('progressModal');
    const progressForm = document.getElementById('progressForm');
    const formCourseId = document.getElementById('formCourseId');
    const modalCourseBadge = document.getElementById('modalCourseBadge');
    const modalCourseHint = document.getElementById('modalCourseHint');
    const memberNameInput = document.getElementById('memberNameInput');
    const titleInput = document.getElementById('titleInput');
    const evidenceRuleBadge = document.getElementById('evidenceRuleBadge');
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
    const descriptionInput = document.getElementById('descriptionInput');
    const formErrorBanner = document.getElementById('formErrorBanner');
    const submitProgressBtn = document.getElementById('submitProgressBtn');

    const evidencePreviewModal = document.getElementById('evidencePreviewModal');
    const previewModalTitle = document.getElementById('previewModalTitle');
    const previewModalSubtitle = document.getElementById('previewModalSubtitle');
    const previewModalBody = document.getElementById('previewModalBody');

    const aiHistoryModal = document.getElementById('aiHistoryModal');
    const aiHistoryTitle = document.getElementById('aiHistoryTitle');
    const aiHistorySubtitle = document.getElementById('aiHistorySubtitle');
    const aiHistoryBody = document.getElementById('aiHistoryBody');

    const confirmDeleteModal = document.getElementById('confirmDeleteModal');
    const confirmDeleteText = document.getElementById('confirmDeleteText');

    // ==========================================
    // HELPERS
    // ==========================================
    function refreshIcons() {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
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

    function showToast(message, type = 'success') {
      const container = document.getElementById('toastContainer');
      const toast = document.createElement('div');
      const styles = {
        success: 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200',
        error: 'bg-rose-950/95 border-rose-500/40 text-rose-200',
        info: 'bg-indigo-950/95 border-indigo-500/40 text-indigo-200'
      };
      const icons = {
        success: 'check-circle-2',
        error: 'alert-circle',
        info: 'info'
      };
      toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-xl text-xs font-medium animate-fade-in ${styles[type] || styles.info}`;
      toast.innerHTML = `<i data-lucide="${icons[type] || 'info'}" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;
      container.appendChild(toast);
      refreshIcons();
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 260);
      }, 3600);
    }

    function formatBytes(bytes) {
      if (!bytes || bytes === 0) return '0 B';
      const k = 1024;
      const sizes = ['B', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    function formatTime(tsOrEntry) {
      let d = null;
      if (typeof tsOrEntry === 'number') {
        d = new Date(tsOrEntry);
      } else if (tsOrEntry?.createdAt && typeof tsOrEntry.createdAt.toDate === 'function') {
        d = tsOrEntry.createdAt.toDate();
      } else if (tsOrEntry?.clientCreatedAt) {
        d = new Date(tsOrEntry.clientCreatedAt);
      } else if (tsOrEntry?.updatedAt) {
        d = new Date(tsOrEntry.updatedAt);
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

    // LocalStorage Helpers
    function loadLocalData() {
      try {
        const rawEntries = localStorage.getItem(ENTRIES_STORAGE_KEY);
        const rawEvals = localStorage.getItem(EVALS_STORAGE_KEY);
        allEntries = rawEntries ? JSON.parse(rawEntries) : [];
        aiEvaluations = rawEvals ? JSON.parse(rawEvals) : {};
      } catch {
        allEntries = [];
        aiEvaluations = {};
      }
    }

    function saveLocalEntries() {
      try {
        localStorage.setItem(ENTRIES_STORAGE_KEY, JSON.stringify(allEntries));
      } catch (err) {
        console.warn('LocalStorage quota reached:', err);
      }
    }

    function saveLocalEvals() {
      try {
        localStorage.setItem(EVALS_STORAGE_KEY, JSON.stringify(aiEvaluations));
      } catch (err) {
        console.warn('LocalStorage evals save failed:', err);
      }
    }

    function setLocalModeUI(reason = 'Mode Lokal (Preview)') {
      isCloudConnected = false;
      syncStatusBadge.className = 'inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/25';
      syncStatusBadge.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400"></span> ${escapeHtml(reason)}`;
      userIdText.textContent = 'local-preview';
    }

    function setCloudModeUI(uid) {
      isCloudConnected = true;
      syncStatusBadge.className = 'inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25';
      syncStatusBadge.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-400"></span> Real-Time Cloud Aktif';
      userIdText.textContent = uid;
    }

    function getEvidenceBadge(type) {
      const map = {
        link: { icon: 'link', label: 'Link', cls: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/25' },
        image: { icon: 'image', label: 'Foto', cls: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/25' },
        video_link: { icon: 'play-circle', label: 'Video Link', cls: 'text-rose-300 bg-rose-500/15 border-rose-500/25' },
        video_file: { icon: 'video', label: 'Video Lokal', cls: 'text-pink-300 bg-pink-500/15 border-pink-500/25' },
        document: { icon: 'file-text', label: 'Dokumen', cls: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/25' },
        text: { icon: 'code-2', label: 'Teks/Kode', cls: 'text-amber-300 bg-amber-500/15 border-amber-500/25' }
      };
      const meta = map[type] || map.text;
      return `<span class="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.cls}"><i data-lucide="${meta.icon}" class="w-3 h-3"></i> ${meta.label}</span>`;
    }

    // ==========================================
    // GEMINI AI EVALUATOR ENGINE
    // ==========================================
    function getCourseEntries(courseId) {
      return allEntries
        .filter((e) => e.courseId === courseId)
        .sort((a, b) => (b.clientCreatedAt || 0) - (a.clientCreatedAt || 0));
    }

    function getCourseScore(courseId) {
      const entries = getCourseEntries(courseId);
      if (entries.length === 0) return 0;
      const ev = aiEvaluations[courseId];
      if (!ev || typeof ev.score !== 'number') return 0;
      return Math.max(0, Math.min(100, Math.round(ev.score)));
    }

    async function persistEvaluation(courseId, evalObj) {
      const prev = aiEvaluations[courseId];
      const prevHistory = Array.isArray(prev?.history) ? prev.history : [];
      const historyEntry = {
        score: evalObj.score,
        reason: evalObj.reason,
        strengths: evalObj.strengths,
        missing: evalObj.missing,
        source: evalObj.source || 'gemini',
        updatedAt: evalObj.updatedAt
      };
      const updatedRecord = {
        ...evalObj,
        history: [historyEntry, ...prevHistory].slice(0, 12)
      };

      aiEvaluations[courseId] = updatedRecord;
      saveLocalEvals();

      if (isCloudConnected && db && currentUser) {
        try {
          const evalDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'uas_ai_evaluations_v3', courseId);
          await setDoc(evalDocRef, updatedRecord);
        } catch (err) {
          console.error('Failed saving AI eval to Firestore:', err);
        }
      }
    }

    async function fetchGeminiWithBackoff(url, payload, maxRetries = 3) {
      let delay = 1000;
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (response.ok) return response;
          if (response.status !== 429 && response.status < 500) {
            throw new Error(`HTTP ${response.status}`);
          }
        } catch (err) {
          if (attempt === maxRetries - 1) throw err;
        }
        await new Promise((r) => setTimeout(r, delay));
        delay *= 2;
      }
      throw new Error('Max retries reached');
    }

    // Evaluasi heuristik lokal jika API sedang offline/gagal
    function computeSmartFallbackEvaluation(course, entries) {
      if (entries.length === 0) {
        return {
          score: 0,
          reason: 'Belum ada bukti progres yang diunggah untuk mata kuliah ini.',
          strengths: 'Belum ada.',
          missing: 'Mulai dengan mengunggah bukti pertama beserta deskripsi singkat progres.',
          source: 'local-fallback',
          updatedAt: Date.now()
        };
      }
      const totalChars = entries.reduce((sum, e) => {
        const desc = (e.description || '').length;
        const txt = (e.evidence?.text || '').length;
        return sum + desc + txt;
      }, 0);
      const uniqueTypes = new Set(entries.map((e) => e.evidenceType)).size;
      // Hitung angka non-kelipatan yang realistis
      const raw = Math.min(92, 13 + entries.length * 14 + uniqueTypes * 7 + Math.floor(totalChars / 45));
      return {
        score: raw,
        reason: `Berdasarkan ${entries.length} bukti progres yang sudah masuk (${uniqueTypes} jenis bukti), progres awal dinilai sudah berjalan namun AI cloud sedang tidak terjangkau.`,
        strengths: `Sudah terdapat ${entries.length} bukti yang terdokumentasi dengan deskripsi.`,
        missing: 'Klik "Tanya / Nilai Ulang AI" saat koneksi stabil untuk mendapatkan analisis mendalam dari Gemini AI.',
        source: 'local-fallback',
        updatedAt: Date.now()
      };
    }

    async function evaluateCourseWithAI(courseId, silentIfEmpty = false) {
      const course = COURSES.find((c) => c.id === courseId);
      if (!course) return;
      const entries = getCourseEntries(courseId);

      if (entries.length === 0) {
        await persistEvaluation(courseId, {
          score: 0,
          reason: 'Belum ada bukti progres yang diunggah.',
          strengths: '-',
          missing: 'Unggah bukti progres pertama kamu untuk mulai dinilai oleh AI.',
          source: 'system',
          updatedAt: Date.now()
        });
        renderDashboard();
        if (!silentIfEmpty) showToast('Belum ada bukti untuk dinilai.', 'info');
        return;
      }

      evaluatingCourses.add(courseId);
      renderDashboard();

      // Susun konteks bukti untuk dikirim ke Gemini API
      const evidenceSummary = entries.map((e, idx) => {
        const ev = e.evidence || {};
        let detail = '';
        if (e.evidenceType === 'link' || e.evidenceType === 'video_link') {
          detail = `URL: ${ev.url || '-'}`;
        } else if (e.evidenceType === 'text') {
          detail = `Isi Teks/Kode: ${(ev.text || '').slice(0, 600)}`;
        } else if (e.evidenceType === 'document') {
          detail = `Dokumen: ${ev.fileName || '-'} (${formatBytes(ev.fileSize)})`;
        } else if (e.evidenceType === 'video_file') {
          detail = `Video Lokal: ${ev.fileName || '-'} (${formatBytes(ev.fileSize)})`;
        } else if (e.evidenceType === 'image') {
          detail = 'Foto/Gambar (terlampir)';
        }
        return `${idx + 1}. [${e.evidenceType.toUpperCase()}] Judul: "${e.title || '-'}" oleh ${e.memberName}\n   Deskripsi: ${e.description || '-'}\n   Detail: ${detail}`;
      }).join('\n\n');

      const promptText = `Kamu adalah dosen & evaluator proyek UAS yang objektif, teliti, dan konstruktif.
Nilai persentase progres mata kuliah "${course.name}" berdasarkan SEMUA bukti progres yang sudah diunggah tim berikut ini.

Rubrik / Standar Proyek UAS:
${course.rubric}

Daftar Bukti Progres Saat Ini (${entries.length} item):
${evidenceSummary}

ATURAN PENILAIAN WAJIB:
- Berikan nilai "score" berupa bilangan bulat 0 sampai 100 yang SPESIFIK dan REALISTIS sesuai kualitas & kelengkapan bukti.
- JANGAN selalu memberi angka kelipatan 10, 20, atau 25 (gunakan penilaian halus seperti 14, 27, 38, 53, 68, 76, 84, dst.).
- Jelaskan alasan singkat (1-2 kalimat) di "reason".
- Sebutkan apa yang sudah bagus di "strengths" (1 kalimat singkat).
- Sebutkan apa yang masih kurang untuk mencapai 100% di "missing" (1-2 kalimat singkat).
- Gunakan Bahasa Indonesia yang ramah dan jelas.`;

      // Sertakan maksimal 2 gambar terbaru sebagai inlineData jika ada
      const parts = [{ text: promptText }];
      const imageEntries = entries.filter((e) => e.evidenceType === 'image' && e.evidence?.dataUrl).slice(0, 2);
      for (const imgEntry of imageEntries) {
        const match = imgEntry.evidence.dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
        if (match) {
          parts.push({
            inlineData: {
              mimeType: match[1],
              data: match[2]
            }
          });
        }
      }

      const apiKey = "";
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

      const payload = {
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              score: { type: 'INTEGER' },
              reason: { type: 'STRING' },
              strengths: { type: 'STRING' },
              missing: { type: 'STRING' }
            },
            required: ['score', 'reason', 'strengths', 'missing']
          }
        }
      };

      try {
        const response = await fetchGeminiWithBackoff(apiUrl, payload, 2);
        const result = await response.json();
        const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) throw new Error('Empty AI response');

        const parsed = JSON.parse(rawText);
        const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));

        await persistEvaluation(courseId, {
          score,
          reason: String(parsed.reason || 'Penilaian selesai.'),
          strengths: String(parsed.strengths || '-'),
          missing: String(parsed.missing || '-'),
          source: 'gemini-3-flash',
          updatedAt: Date.now()
        });

        showToast(`AI menilai ${course.name}: ${score}%`, 'success');
      } catch (err) {
        console.warn('Gemini API fallback used:', err);
        const fallback = computeSmartFallbackEvaluation(course, entries);
        await persistEvaluation(courseId, fallback);
        showToast(`Mode evaluasi offline aktif untuk ${course.name}: ${fallback.score}%`, 'info');
      } finally {
        evaluatingCourses.delete(courseId);
        renderDashboard();
      }
    }

    // ==========================================
    // RENDER DASHBOARD
    // ==========================================
    function renderDashboard() {
      const scores = COURSES.map((c) => getCourseScore(c.id));
      const average = Math.round(scores.reduce((a, b) => a + b, 0) / COURSES.length);

      overallPercentText.textContent = `${average}%`;
      overallProgressBar.style.width = `${average}%`;

      const uniqueMembers = new Set(
        allEntries.map((e) => (e.memberName || '').trim().toLowerCase()).filter(Boolean)
      );
      teamCountText.textContent = `${uniqueMembers.size} anggota berkontribusi`;
      overallSummaryText.textContent = `Rata-rata 5 matkul • ${allEntries.length} bukti diupload`;

      const visibleCourses = activeFilter === 'all'
        ? COURSES
        : COURSES.filter((c) => c.id === activeFilter);

      coursesGrid.innerHTML = visibleCourses.map((course) => {
        const entries = getCourseEntries(course.id);
        const evalData = aiEvaluations[course.id] || null;
        const isEvaluating = evaluatingCourses.has(course.id);
        const score = getCourseScore(course.id);
        const historyCount = Array.isArray(evalData?.history) ? evalData.history.length : 0;

        const aiBoxHtml = isEvaluating
          ? `
            <div class="mb-4 p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/40 ai-evaluating flex items-center gap-3">
              <div class="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                <i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i>
              </div>
              <div class="min-w-0">
                <p class="text-xs font-semibold text-indigo-200">AI sedang menilai progres...</p>
                <p class="text-[11px] text-indigo-300/80">Menganalisis kelengkapan ${entries.length} bukti yang masuk.</p>
              </div>
            </div>
          `
          : evalData && entries.length > 0
            ? `
              <div class="mb-4 p-3.5 rounded-2xl bg-slate-900/75 border border-indigo-500/25 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-300">
                    <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Penilaian AI
                  </span>
                  <span class="text-[10px] text-slate-500">${formatTime(evalData.updatedAt)}</span>
                </div>
                <p class="text-xs text-slate-200 leading-relaxed">${escapeHtml(evalData.reason || '')}</p>
                ${evalData.missing && evalData.missing !== '-' ? `
                  <div class="pt-1.5 border-t border-slate-800 text-[11px] text-amber-200/90 leading-snug">
                    <strong class="text-amber-300">Kurang:</strong> ${escapeHtml(evalData.missing)}
                  </div>
                ` : ''}
                ${historyCount > 0 ? `
                  <div class="pt-1 flex justify-end">
                    <button
                      type="button"
                      data-action="history"
                      data-course-id="${course.id}"
                      class="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                    >
                      <i data-lucide="history" class="w-3 h-3"></i> Riwayat AI (${historyCount})
                    </button>
                  </div>
                ` : ''}
              </div>
            `
            : `
              <div class="mb-4 p-3 rounded-2xl bg-slate-900/50 border border-dashed border-slate-700/80 text-[11px] text-slate-400 leading-relaxed">
                Belum ada penilaian AI. Unggah bukti progres pertama agar Gemini AI langsung menganalisis &amp; memberi persentase.
              </div>
            `;

        const entriesListHtml = entries.length === 0
          ? `<div class="text-center py-5 text-xs text-slate-500">Belum ada bukti yang diupload.</div>`
          : entries.map((entry) => `
              <div class="rounded-2xl p-3 bg-slate-900/65 border border-slate-800/90 hover:border-slate-700 transition">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5 mb-1">
                      ${getEvidenceBadge(entry.evidenceType)}
                      <span class="text-[10px] text-slate-400">${escapeHtml(entry.memberName)} • ${formatTime(entry)}</span>
                    </div>
                    <p class="text-xs font-semibold text-white truncate">${escapeHtml(entry.title || 'Bukti Progres')}</p>
                    ${entry.description ? `<p class="text-[11px] text-slate-400 line-clamp-2 mt-0.5 leading-snug">${escapeHtml(entry.description)}</p>` : ''}
                  </div>
                  <button
                    type="button"
                    data-action="delete"
                    data-entry-id="${escapeHtml(entry.id)}"
                    data-entry-title="${escapeHtml(entry.title || 'Bukti Progres')}"
                    class="w-7 h-7 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition cursor-pointer shrink-0"
                    title="Hapus bukti &amp; nilai ulang AI"
                  >
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
                <div class="mt-2 pt-2 border-t border-slate-800/80 flex justify-end">
                  <button
                    type="button"
                    data-action="preview"
                    data-entry-id="${escapeHtml(entry.id)}"
                    class="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                  >
                    Lihat Bukti <i data-lucide="external-link" class="w-3 h-3"></i>
                  </button>
                </div>
              </div>
            `).join('');

        return `
          <article class="glass-card rounded-3xl p-5 flex flex-col shadow-xl">
            <!-- Header -->
            <div class="flex items-start justify-between gap-3 mb-3.5">
              <div class="flex items-start gap-3 min-w-0">
                <div class="w-11 h-11 rounded-2xl bg-gradient-to-br ${course.accent} flex items-center justify-center text-white shadow-lg shrink-0">
                  <i data-lucide="${course.icon}" class="w-5 h-5"></i>
                </div>
                <div class="min-w-0">
                  <h2 class="text-base font-bold text-white leading-snug">${escapeHtml(course.name)}</h2>
                  <p class="text-[11px] text-slate-400 mt-0.5">${entries.length} bukti masuk</p>
                </div>
              </div>
              <div class="text-right shrink-0">
                <span class="text-2xl font-extrabold ${isEvaluating ? 'text-indigo-300 animate-pulse' : 'text-white'}">${score}%</span>
                <p class="text-[9px] font-semibold uppercase tracking-wider text-violet-400">Skor AI</p>
              </div>
            </div>

            <!-- Rule Badge -->
            <div class="mb-3">
              <span class="inline-flex items-center gap-1.5 text-[10px] font-medium px-2.5 py-1 rounded-full bg-slate-800/80 text-slate-300 border border-slate-700/80">
                <i data-lucide="paperclip" class="w-3 h-3 text-indigo-400"></i>
                Bukti: ${escapeHtml(course.ruleLabel)}
              </span>
            </div>

            <!-- Progress Bar -->
            <div class="mb-4">
              <div class="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div class="h-full rounded-full bg-gradient-to-r ${course.barClass} transition-all duration-700" style="width: ${score}%"></div>
              </div>
            </div>

            <!-- AI Evaluation Card -->
            ${aiBoxHtml}

            <!-- Buttons: Upload Bukti + Tanya/Nilai Ulang AI -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                data-action="add"
                data-course-id="${course.id}"
                class="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition cursor-pointer shadow-sm"
              >
                <i data-lucide="upload-cloud" class="w-3.5 h-3.5"></i>
                <span>Upload Bukti</span>
              </button>
              <button
                type="button"
                data-action="re-evaluate"
                data-course-id="${course.id}"
                ${isEvaluating || entries.length === 0 ? 'disabled' : ''}
                class="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-violet-300 border border-violet-500/30 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <i data-lucide="${isEvaluating ? 'loader-2' : 'sparkles'}" class="w-3.5 h-3.5 ${isEvaluating ? 'animate-spin' : ''}"></i>
                <span>Tanya / Nilai AI</span>
              </button>
            </div>

            <!-- Daftar Bukti -->
            <div class="flex items-center justify-between mb-2">
              <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Bukti Terunggah</span>
            </div>
            <div class="space-y-2.5 max-h-[260px] overflow-y-auto custom-scrollbar pr-1">
              ${entriesListHtml}
            </div>
          </article>
        `;
      }).join('');

      refreshIcons();
    }

    // ==========================================
    // MODAL: UPLOAD BUKTI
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
        evidenceUrlInput.placeholder = 'https://www.figma.com/file/... atau https://canva.com/...';
      } else if (type === 'video_link') {
        evidenceUrlInput.placeholder = 'https://youtu.be/... atau https://drive.google.com/...';
      }
    }

    function openProgressModal(courseId) {
      const course = COURSES.find((c) => c.id === courseId);
      if (!course) return;

      progressForm.reset();
      resetModalEvidenceInputs();

      formCourseId.value = course.id;
      modalCourseBadge.textContent = course.name;
      modalCourseBadge.className = `inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border mb-2 ${course.badgeClass}`;
      modalCourseHint.textContent = course.hint;
      evidenceRuleBadge.textContent = course.ruleLabel;

      evidenceTypeSelect.innerHTML = course.allowedEvidence
        .map((type) => `<option value="${type}">${escapeHtml(EVIDENCE_OPTIONS[type])}</option>`)
        .join('');
      evidenceTypeSelect.value = course.defaultEvidence;
      updateEvidenceSectionVisibility();

      progressModal.classList.remove('hidden');
      progressModal.classList.add('flex');
      memberNameInput.focus();
      refreshIcons();
    }

    function closeProgressModal() {
      progressModal.classList.add('hidden');
      progressModal.classList.remove('flex');
      resetModalEvidenceInputs();
    }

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
        linkValidationMsg.textContent = '✓ Format URL valid (http/https).';
      } else {
        linkValidationMsg.className = 'text-[11px] text-rose-400';
        linkValidationMsg.textContent = '✕ URL harus diawali https:// atau http://';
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
      const warn = file.size > 10 * 1024 * 1024 ? ' (Ukuran besar — disarankan Link Video)' : '';
      videoMetaText.textContent = `${file.name} • ${formatBytes(file.size)}${warn}`;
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

    // Submit Evidence -> Auto trigger Gemini AI Evaluation
    progressForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      formErrorBanner.classList.add('hidden');

      const courseId = formCourseId.value;
      const course = COURSES.find((c) => c.id === courseId);
      if (!course) return;

      const memberName = memberNameInput.value.trim();
      const title = titleInput.value.trim();
      const description = descriptionInput.value.trim();
      const evidenceType = evidenceTypeSelect.value;

      if (!memberName || !title || !description) {
        showFormError('Nama anggota, judul bagian, dan deskripsi progres wajib diisi.');
        return;
      }

      let evidencePayload = {};
      if (evidenceType === 'link' || evidenceType === 'video_link') {
        const url = evidenceUrlInput.value.trim();
        if (!isValidUrl(url)) {
          showFormError('URL bukti tidak valid! Wajib diawali https:// atau http://');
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
          showFormError('Silakan pilih file video lokal terlebih dahulu.');
          return;
        }
        evidencePayload = {
          fileName: tempVideoMeta.fileName,
          fileSize: tempVideoMeta.fileSize,
          fileType: tempVideoMeta.fileType
        };
      } else if (evidenceType === 'document') {
        if (!tempDocMeta) {
          showFormError('Silakan pilih file dokumen terlebih dahulu.');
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
      submitProgressBtn.innerHTML = '<span>Menyimpan...</span>';

      const newEntryData = {
        courseId,
        memberName,
        title,
        description,
        evidenceType,
        evidence: evidencePayload,
        createdBy: currentUser ? currentUser.uid : 'local-preview',
        clientCreatedAt: Date.now()
      };

      try {
        if (isCloudConnected && db && currentUser) {
          const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'uas_progress_entries_v3');
          const docRef = await addDoc(colRef, {
            ...newEntryData,
            createdAt: serverTimestamp()
          });
          if (evidenceType === 'video_file' && tempVideoObjectUrl) {
            localVideoUrlMap.set(docRef.id, tempVideoObjectUrl);
            tempVideoObjectUrl = '';
          }
          // Ensure local array reflects immediately before snapshot arrives for AI evaluation
          if (!allEntries.some((x) => x.id === docRef.id)) {
            allEntries.push({ id: docRef.id, ...newEntryData });
          }
        } else {
          const localId = 'local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
          const entryWithId = { id: localId, ...newEntryData };
          if (evidenceType === 'video_file' && tempVideoObjectUrl) {
            localVideoUrlMap.set(localId, tempVideoObjectUrl);
            tempVideoObjectUrl = '';
          }
          allEntries.push(entryWithId);
          saveLocalEntries();
        }

        closeProgressModal();
        showToast('Bukti tersimpan! Meminta AI menilai ulang progres...', 'info');
        evaluateCourseWithAI(courseId);
      } catch (err) {
        console.error('Save error:', err);
        showFormError('Gagal menyimpan bukti. Periksa koneksi Anda.');
      } finally {
        submitProgressBtn.disabled = false;
        submitProgressBtn.innerHTML = '<i data-lucide="sparkles" class="w-4 h-4"></i><span>Simpan &amp; Nilai dengan AI</span>';
        refreshIcons();
      }
    });

    // ==========================================
    // MODAL: PREVIEW BUKTI
    // ==========================================
    function openPreviewModal(entryId) {
      const entry = allEntries.find((x) => x.id === entryId);
      if (!entry) return;
      const course = COURSES.find((c) => c.id === entry.courseId);

      previewModalTitle.textContent = entry.title || 'Bukti Progres';
      previewModalSubtitle.textContent = `${course ? course.name : entry.courseId} • Oleh ${entry.memberName} • ${formatTime(entry)}`;

      let contentHtml = '';
      if (entry.description) {
        contentHtml += `<div class="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/70 text-xs text-slate-200 leading-relaxed">${escapeHtml(entry.description)}</div>`;
      }

      const ev = entry.evidence || {};
      if (entry.evidenceType === 'link') {
        contentHtml += `
          <div class="p-4 rounded-2xl bg-slate-950 border border-indigo-500/30 space-y-3">
            <p class="text-xs text-slate-400">Link Bukti:</p>
            <a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer" class="block text-sm font-semibold text-indigo-400 hover:text-indigo-300 break-all underline">
              ${escapeHtml(ev.url)}
            </a>
            <a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition">
              <i data-lucide="external-link" class="w-3.5 h-3.5"></i> Buka Link di Tab Baru
            </a>
          </div>
        `;
      } else if (entry.evidenceType === 'video_link') {
        const embed = getYouTubeEmbedUrl(ev.url || '');
        if (embed) {
          contentHtml += `
            <div class="rounded-2xl overflow-hidden border border-slate-700 bg-black aspect-video">
              <iframe src="${escapeHtml(embed)}" class="w-full h-full" allowfullscreen></iframe>
            </div>
          `;
        }
        contentHtml += `
          <div class="p-4 rounded-2xl bg-slate-950 border border-rose-500/30 space-y-2.5">
            <p class="text-xs text-slate-400">Tautan Video Progres:</p>
            <a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition">
              <i data-lucide="play-circle" class="w-4 h-4"></i> Putar / Buka Video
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
        const localUrl = localVideoUrlMap.get(entry.id);
        contentHtml += localUrl
          ? `<div class="rounded-2xl overflow-hidden border border-slate-700 bg-black p-2">
               <video src="${localUrl}" controls class="w-full max-h-[55vh] rounded-xl bg-black"></video>
               <p class="text-[11px] text-slate-400 mt-2 px-1">${escapeHtml(ev.fileName || 'video.mp4')} • ${formatBytes(ev.fileSize)}</p>
             </div>`
          : `<div class="p-4 rounded-2xl bg-slate-950 border border-pink-500/30 flex items-center gap-3.5">
               <div class="w-12 h-12 rounded-2xl bg-pink-500/15 text-pink-400 flex items-center justify-center shrink-0">
                 <i data-lucide="video" class="w-5 h-5"></i>
               </div>
               <div class="min-w-0">
                 <p class="text-sm font-semibold text-white truncate">${escapeHtml(ev.fileName || 'video.mp4')}</p>
                 <p class="text-xs text-slate-400">${formatBytes(ev.fileSize)} • Metadata video tersimpan</p>
                 <p class="text-[11px] text-amber-300 mt-1">Video lokal hanya dapat diputar di browser pengunggah. Gunakan Link Video (YouTube/Drive) agar seluruh tim bisa menontonnya.</p>
               </div>
             </div>`;
      } else if (entry.evidenceType === 'document') {
        contentHtml += `
          <div class="p-4 rounded-2xl bg-slate-950 border border-emerald-500/30 flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <i data-lucide="file-text" class="w-5 h-5"></i>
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
      refreshIcons();
    }

    // ==========================================
    // MODAL: RIWAYAT PENILAIAN AI
    // ==========================================
    function openAiHistoryModal(courseId) {
      const course = COURSES.find((c) => c.id === courseId);
      const evalData = aiEvaluations[courseId];
      if (!course || !evalData) return;

      const history = Array.isArray(evalData.history) ? evalData.history : [evalData];
      aiHistoryTitle.textContent = `Riwayat Nilai AI — ${course.name}`;
      aiHistorySubtitle.textContent = `${history.length} kali evaluasi tercatat`;

      aiHistoryBody.innerHTML = history.map((item, idx) => `
        <div class="p-4 rounded-2xl bg-slate-950/80 border ${idx === 0 ? 'border-indigo-500/40' : 'border-slate-800'} space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-lg font-extrabold text-emerald-400">${item.score}%</span>
              ${idx === 0 ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">Terbaru</span>' : ''}
            </div>
            <span class="text-[11px] text-slate-400">${formatTime(item.updatedAt)}</span>
          </div>
          <p class="text-xs text-slate-200 leading-relaxed">${escapeHtml(item.reason || '')}</p>
          ${item.strengths && item.strengths !== '-' ? `<p class="text-[11px] text-emerald-300/90"><strong>Bagus:</strong> ${escapeHtml(item.strengths)}</p>` : ''}
          ${item.missing && item.missing !== '-' ? `<p class="text-[11px] text-amber-300/90"><strong>Kurang:</strong> ${escapeHtml(item.missing)}</p>` : ''}
        </div>
      `).join('');

      aiHistoryModal.classList.remove('hidden');
      aiHistoryModal.classList.add('flex');
      refreshIcons();
    }

    // ==========================================
    // MODAL: HAPUS BUKTI & NILAI ULANG AI
    // ==========================================
    function openDeleteModal(entryId, entryTitle) {
      pendingDeleteId = entryId;
      confirmDeleteText.textContent = `Bukti "${entryTitle}" akan dihapus. Setelah itu, Gemini AI akan otomatis menilai ulang persentase mata kuliah ini.`;
      confirmDeleteModal.classList.remove('hidden');
      confirmDeleteModal.classList.add('flex');
      refreshIcons();
    }

    function closeDeleteModal() {
      pendingDeleteId = null;
      confirmDeleteModal.classList.add('hidden');
      confirmDeleteModal.classList.remove('flex');
    }

    document.getElementById('confirmDeleteBtn').addEventListener('click', async () => {
      if (!pendingDeleteId) return;
      const targetId = pendingDeleteId;
      const targetEntry = allEntries.find((e) => e.id === targetId);
      const affectedCourseId = targetEntry?.courseId;
      closeDeleteModal();

      try {
        if (isCloudConnected && db && currentUser) {
          await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'uas_progress_entries_v3', targetId));
        }
        allEntries = allEntries.filter((e) => e.id !== targetId);
        saveLocalEntries();

        if (localVideoUrlMap.has(targetId)) {
          URL.revokeObjectURL(localVideoUrlMap.get(targetId));
          localVideoUrlMap.delete(targetId);
        }

        renderDashboard();
        showToast('Bukti dihapus. Memperbarui penilaian AI...', 'info');
        if (affectedCourseId) {
          evaluateCourseWithAI(affectedCourseId, true);
        }
      } catch (err) {
        console.error('Delete error:', err);
        showToast('Gagal menghapus bukti.', 'error');
      }
    });

    // Event delegation on grid
    coursesGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'add') openProgressModal(btn.dataset.courseId);
      if (action === 're-evaluate') evaluateCourseWithAI(btn.dataset.courseId);
      if (action === 'history') openAiHistoryModal(btn.dataset.courseId);
      if (action === 'preview') openPreviewModal(btn.dataset.entryId);
      if (action === 'delete') openDeleteModal(btn.dataset.entryId, btn.dataset.entryTitle);
    });

    // Close modals & controls
    document.getElementById('closeProgressModalBtn').addEventListener('click', closeProgressModal);
    document.getElementById('cancelProgressBtn').addEventListener('click', closeProgressModal);
    document.getElementById('closePreviewModalBtn').addEventListener('click', () => {
      evidencePreviewModal.classList.add('hidden');
      evidencePreviewModal.classList.remove('flex');
    });
    document.getElementById('closeAiHistoryBtn').addEventListener('click', () => {
      aiHistoryModal.classList.add('hidden');
      aiHistoryModal.classList.remove('flex');
    });
    document.getElementById('cancelDeleteBtn').addEventListener('click', closeDeleteModal);

    filterCourseSelect.addEventListener('change', (e) => {
      activeFilter = e.target.value;
      renderDashboard();
    });

    copyLinkBtn.addEventListener('click', () => {
      const tempInput = document.createElement('input');
      tempInput.value = window.location.href;
      document.body.appendChild(tempInput);
      tempInput.select();
      try {
        document.execCommand('copy');
        showToast('Link tim berhasil disalin!', 'success');
      } catch {
        showToast('Gagal menyalin link otomatis.', 'error');
      }
      document.body.removeChild(tempInput);
    });

    // ==========================================
    // BOOTSTRAP: INSTANT RENDER + FIREBASE SYNC
    // ==========================================
    async function initApp() {
      // 1. Render instan dengan data lokal agar 5 kartu tidak pernah stuck
      loadLocalData();
      renderDashboard();
      setLocalModeUI('Mode Lokal (Preview)');

      // 2. Hubungkan ke Firebase Firestore jika konfigurasi tersedia
      try {
        if (typeof __firebase_config === 'undefined' || !__firebase_config) {
          return;
        }

        const firebaseConfig = JSON.parse(__firebase_config);
        const app = initializeApp(firebaseConfig);
        db = getFirestore(app);
        auth = getAuth(app);

        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }

        onAuthStateChanged(auth, (user) => {
          currentUser = user;
          if (!user) return;
          setCloudModeUI(user.uid);

          // Listen to Progress Entries
          const entriesRef = collection(db, 'artifacts', appId, 'public', 'data', 'uas_progress_entries_v3');
          onSnapshot(
            entriesRef,
            (snapshot) => {
              allEntries = snapshot.docs.map((d) => ({
                id: d.id,
                ...d.data()
              }));
              renderDashboard();
            },
            (err) => {
              console.error('Firestore entries error:', err);
              setLocalModeUI('Mode Lokal (Offline)');
            }
          );

          // Listen to AI Evaluations
          const evalsRef = collection(db, 'artifacts', appId, 'public', 'data', 'uas_ai_evaluations_v3');
          onSnapshot(
            evalsRef,
            (snapshot) => {
              snapshot.docs.forEach((d) => {
                aiEvaluations[d.id] = d.data();
              });
              renderDashboard();
            },
            (err) => {
              console.error('Firestore evals error:', err);
            }
          );
        });
      } catch (err) {
        console.warn('Firebase unavailable, using local fallback:', err);
        setLocalModeUI('Mode Lokal (Preview)');
      }
    }

    initApp();
